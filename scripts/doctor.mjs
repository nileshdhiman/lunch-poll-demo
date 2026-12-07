#!/usr/bin/env node
// Health check for the SDLC setup in this repo.   Usage: node scripts/doctor.mjs
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync, spawnSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0, warns = 0;
const ok = (m) => console.log(`  ok    ${m}`);
const warn = (m) => { warns++; console.log(`  warn  ${m}`); };
const fail = (m) => { fails++; console.log(`  FAIL  ${m}`); };
const has = (cmd) => { try { execSync(cmd, { stdio: 'ignore' }); return true; } catch { return false; } };

console.log('AI-native SDLC doctor\n');

// Tools
const [major] = process.versions.node.split('.').map(Number);
major >= 18 ? ok(`node ${process.versions.node}`) : fail(`node ${process.versions.node} (need >= 18)`);
has('git --version') ? ok('git') : fail('git not found');
has('gh --version') ? ok('gh (GitHub CLI)') : warn('gh not found: /sweep-pr, /review <pr>, /release need it (winget install GitHub.cli)');
has('claude --version') ? ok('claude CLI on PATH') : warn('claude CLI not on PATH: needed for local eval runs (CI installs its own)');

// Files
for (const f of ['CLAUDE.md', 'REVIEW.md', 'lessons.md', 'sdlc.config.json', '.claude/settings.json', 'templates/intent.md', 'templates/spec.md', 'templates/plan.md', 'evals/run.mjs', 'ops/bands.yaml', '.github/CODEOWNERS']) {
  existsSync(join(root, f)) ? ok(f) : fail(`${f} missing`);
}

// Config
let cfg = {};
try { cfg = JSON.parse(readFileSync(join(root, 'sdlc.config.json'), 'utf8')); ok('sdlc.config.json parses'); } catch (e) { fail(`sdlc.config.json: ${e.message}`); }
const missingCmds = ['build', 'test', 'lint'].filter((k) => !cfg.commands?.[k]);
missingCmds.length ? warn(`commands not set: ${missingCmds.join(', ')} (run /sdlc-setup)`) : ok('build/test/lint commands set');
const placeholderOwners = Object.entries(cfg.owners || {}).filter(([, v]) => typeof v === 'string' && v.includes('CHANGE-ME')).map(([k]) => k);
placeholderOwners.length ? warn(`owners still @CHANGE-ME: ${placeholderOwners.join(', ')}`) : ok('owners filled');
cfg.project?.name === 'CHANGE-ME' ? warn('project.name not set') : ok(`project: ${cfg.project?.name}`);
if (existsSync(join(root, 'CLAUDE.md'))) {
  const c = readFileSync(join(root, 'CLAUDE.md'), 'utf8');
  c.includes('CHANGE-ME') ? warn('CLAUDE.md still has CHANGE-ME placeholders') : ok('CLAUDE.md filled');
  c.split('\n').length > 80 ? warn(`CLAUDE.md is ${c.split('\n').length} lines: keep it under a page`) : ok('CLAUDE.md under a page');
}
if (existsSync(join(root, '.github/CODEOWNERS')) && readFileSync(join(root, '.github/CODEOWNERS'), 'utf8').includes('CHANGE-ME')) warn('.github/CODEOWNERS has placeholders');

// Hooks: settings parse and every referenced script exists and runs
try {
  const s = JSON.parse(readFileSync(join(root, '.claude/settings.json'), 'utf8'));
  const scripts = new Set(JSON.stringify(s.hooks || {}).match(/\.claude\/hooks\/[\w-]+\.mjs/g) || []);
  for (const sc of scripts) {
    if (!existsSync(join(root, sc))) { fail(`hook script missing: ${sc}`); continue; }
    const r = spawnSync(process.execPath, [join(root, sc)], { input: '{"tool_name":"Read","tool_input":{"file_path":"README.md"}}', env: { ...process.env, CLAUDE_PROJECT_DIR: root }, encoding: 'utf8', timeout: 15000 });
    r.status === 0 ? ok(`hook runs: ${sc}`) : fail(`hook ${sc} exited ${r.status}: ${(r.stderr || '').slice(0, 200)}`);
  }
} catch (e) { fail(`.claude/settings.json: ${e.message}`); }

// Evals
const cases = existsSync(join(root, 'evals/cases')) ? readdirSync(join(root, 'evals/cases')).filter((f) => f.endsWith('.json')) : [];
const v = spawnSync(process.execPath, [join(root, 'evals/run.mjs'), '--validate'], { cwd: root, encoding: 'utf8' });
v.status === 0 ? ok(`${cases.length} eval case(s) valid`) : fail(`eval validation: ${(v.stdout + v.stderr).trim().slice(0, 300)}`);
if (cases.length < 5) warn(`only ${cases.length} eval case(s): aim for >= 5 real ones (/eval-add)`);

// MCP connectors
if (existsSync(join(root, 'mcp/catalog.json'))) {
  const r = spawnSync(process.execPath, [join(root, 'scripts/mcp.mjs'), 'check'], { cwd: root, encoding: 'utf8' });
  const out = (r.stdout || '').split('\n');
  if (r.status !== 0) fail(`mcp: ${out.filter((l) => l.startsWith('FAIL')).join('; ') || (r.stderr || '').trim()}`);
  else ok(`mcp: ${out[0].replace(/^ok\s+/, '')}`);
  out.filter((l) => l.startsWith('warn')).forEach((l) => warn(`mcp: ${l.replace(/^warn\s+/, '')}`));
} else warn('mcp/catalog.json missing: no connector catalog');

// Git
if (has('git rev-parse --is-inside-work-tree')) {
  ok('git repository');
  const gi = existsSync(join(root, '.gitignore')) ? readFileSync(join(root, '.gitignore'), 'utf8') : '';
  ['.claude/logs/', '.claude/state/'].forEach((l) => (gi.includes(l) ? ok(`.gitignore has ${l}`) : warn(`.gitignore should contain ${l}`)));
} else warn('not a git repository yet (git init)');

console.log(`\n${fails ? 'FAIL' : 'OK'}: ${fails} failure(s), ${warns} warning(s)`);
process.exit(fails ? 1 : 0);
