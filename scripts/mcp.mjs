#!/usr/bin/env node
// Manage this project's MCP connectors from the catalog in mcp/catalog.json.
//   node scripts/mcp.mjs list
//   node scripts/mcp.mjs enable <name...> [--local]   add to .mcp.json (--local: use the stdio variant if there is one)
//   node scripts/mcp.mjs disable <name...>
//   node scripts/mcp.mjs check [--strict]              validate .mcp.json and required env vars
// Never writes secret values: configs contain ${ENV_VAR} references only.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = join(root, 'mcp', 'catalog.json');
const MCP_JSON = join(root, '.mcp.json');
const CONFIG = join(root, 'sdlc.config.json');

const readJson = (p, fallback) => {
  if (!existsSync(p)) return fallback;
  try { return JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, '')); } catch (e) { throw new Error(`${p}: invalid JSON (${e.message})`); }
};
const writeJson = (p, v) => writeFileSync(p, JSON.stringify(v, null, 2) + '\n');

const catalog = readJson(CATALOG, { connectors: {} }).connectors;
const [cmd, ...rest] = process.argv.slice(2);
const flags = new Set(rest.filter((a) => a.startsWith('--')));
const names = rest.filter((a) => !a.startsWith('--'));

function loadState() {
  const mcp = readJson(MCP_JSON, { mcpServers: {} });
  mcp.mcpServers ||= {};
  const cfg = readJson(CONFIG, {});
  cfg.mcp ||= { enabled: [] };
  cfg.mcp.enabled ||= [];
  return { mcp, cfg };
}

function missingEnv(entry) {
  return Object.entries(entry.env || {}).filter(([k, need]) => need === 'required' && !process.env[k]).map(([k]) => k);
}

function unknown(list) {
  const bad = list.filter((n) => !catalog[n]);
  if (bad.length) {
    console.error(`Unknown connector(s): ${bad.join(', ')}. Known: ${Object.keys(catalog).join(', ')}`);
    process.exit(1);
  }
}

function list() {
  const { mcp, cfg } = loadState();
  console.log('Connector      Status    Stages      Install  Missing env');
  for (const [name, e] of Object.entries(catalog)) {
    const on = mcp.mcpServers[name] || cfg.mcp.enabled.includes(name);
    console.log(
      `${name.padEnd(14)} ${(on ? 'enabled' : '-').padEnd(9)} ${e.stages.join(',').padEnd(11)} ${e.install.padEnd(8)} ${missingEnv(e).join(', ') || '-'}`,
    );
  }
  const extra = Object.keys(mcp.mcpServers).filter((n) => !catalog[n]);
  if (extra.length) console.log(`\nOther servers in .mcp.json (not in the catalog, left alone): ${extra.join(', ')}`);
  console.log('\nDocs: mcp/<name>.md   Enable: node scripts/mcp.mjs enable <name>');
}

function enable() {
  if (!names.length) return console.error('Usage: node scripts/mcp.mjs enable <name...> [--local]'), process.exit(1);
  unknown(names);
  const { mcp, cfg } = loadState();
  const signIn = [], plugins = [], envNeeded = new Set();
  for (const name of names) {
    const e = catalog[name];
    if (e.install === 'plugin') {
      plugins.push(`${name}: ${e.plugin}`);
    } else {
      const variant = flags.has('--local') && e.variants?.local ? e.variants.local : e.config;
      mcp.mcpServers[name] = structuredClone(variant);
      if (/OAuth/i.test(e.auth) && !flags.has('--local')) signIn.push(name);
    }
    if (!cfg.mcp.enabled.includes(name)) cfg.mcp.enabled.push(name);
    missingEnv(e).forEach((k) => envNeeded.add(k));
  }
  writeJson(MCP_JSON, mcp);
  writeJson(CONFIG, cfg);
  console.log(`Enabled: ${names.join(', ')}  (.mcp.json and sdlc.config.json → mcp.enabled updated)`);
  if (plugins.length) console.log(`\nInstall as a plugin (run inside Claude Code):\n  ${plugins.join('\n  ')}`);
  if (envNeeded.size) console.log(`\nSet these environment variables before starting Claude Code (never commit them):\n  ${[...envNeeded].join('\n  ')}`);
  console.log('\nNext: restart Claude Code, approve the project MCP servers when asked' + (signIn.length ? `, then run /mcp and authenticate: ${signIn.join(', ')}` : '') + '.');
}

function disable() {
  if (!names.length) return console.error('Usage: node scripts/mcp.mjs disable <name...>'), process.exit(1);
  const { mcp, cfg } = loadState();
  for (const name of names) {
    delete mcp.mcpServers[name];
    cfg.mcp.enabled = cfg.mcp.enabled.filter((n) => n !== name);
    if (catalog[name]?.install === 'plugin') console.log(`${name} is a plugin: also run /plugin uninstall in Claude Code.`);
  }
  writeJson(MCP_JSON, mcp);
  writeJson(CONFIG, cfg);
  console.log(`Disabled: ${names.join(', ')}`);
}

function check() {
  let problems = 0, warnings = 0;
  let state;
  try { state = loadState(); } catch (e) { console.log(`FAIL  ${e.message}`); process.exit(1); }
  const { mcp, cfg } = state;
  console.log(`ok    .mcp.json: ${Object.keys(mcp.mcpServers).length} server(s)`);
  for (const [name, server] of Object.entries(mcp.mcpServers)) {
    const e = catalog[name];
    if (!e) { console.log(`info  ${name}: not in the catalog (custom server)`); continue; }
    const text = JSON.stringify(server);
    if (/(gh[pousr]_|github_pat_|sk-|xox[abposr]-)[A-Za-z0-9_]{10,}/.test(text)) { problems++; console.log(`FAIL  ${name}: looks like a literal secret in .mcp.json; use \${ENV_VAR}`); }
    const miss = missingEnv(e);
    if (miss.length) { warnings++; console.log(`warn  ${name}: missing env ${miss.join(', ')} (see ${e.docs})`); } else console.log(`ok    ${name}`);
  }
  for (const name of cfg.mcp.enabled) {
    if (catalog[name]?.install === 'plugin') console.log(`info  ${name}: plugin connector; confirm it is installed with /plugin`);
    else if (!mcp.mcpServers[name]) { warnings++; console.log(`warn  ${name}: listed in sdlc.config.json mcp.enabled but not in .mcp.json`); }
  }
  const tracker = cfg.tracker?.type;
  if (tracker && !['none', 'gitlab', 'youtrack', 'servicenow'].includes(tracker)) {
    const has = Object.entries(catalog).some(([n, e]) => e.tracker === tracker && (mcp.mcpServers[n] || cfg.mcp.enabled.includes(n)));
    if (!has) { warnings++; console.log(`warn  tracker.type is "${tracker}" but no matching connector is enabled`); }
  }
  console.log(`\n${problems ? 'FAIL' : 'OK'}: ${problems} problem(s), ${warnings} warning(s)`);
  process.exit(problems || (flags.has('--strict') && warnings) ? 1 : 0);
}

const commands = { list, enable, disable, check };
if (commands[cmd]) commands[cmd]();
else {
  console.error('Usage: node scripts/mcp.mjs list | enable <name...> [--local] | disable <name...> | check [--strict]');
  process.exit(1);
}
