#!/usr/bin/env node
// Copy the SDLC starter into an existing repo without overwriting anything.
// Usage: node scripts/install.mjs <target-repo-dir> [--dry-run] [--force]
//   --force  overwrite files that already exist (CLAUDE.md, settings.json, workflows…) — review the diff afterwards
import { existsSync, mkdirSync, readdirSync, statSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const target = args.find((a) => !a.startsWith('--'));
const dryRun = args.includes('--dry-run');
const force = args.includes('--force');
if (!target) {
  console.error('Usage: node scripts/install.mjs <target-repo-dir> [--dry-run] [--force]');
  process.exit(1);
}
const dest = resolve(target);
if (!existsSync(dest)) {
  console.error(`Target ${dest} does not exist.`);
  process.exit(1);
}

// What makes up the starter (everything else in this repo is the starter's own housekeeping).
const INCLUDE = [
  'CLAUDE.md', 'REVIEW.md', 'lessons.md', 'sdlc.config.json',
  '.claude/settings.json', '.claude/commands', '.claude/skills', '.claude/agents', '.claude/hooks',
  'templates', 'docs', 'changes', 'evals', 'ops', 'scripts', 'managed-settings', 'release', 'mcp', '.mcp.json',
  '.github/workflows', '.github/CODEOWNERS', '.github/pull_request_template.md', '.github/ISSUE_TEMPLATE',
];
const SKIP = [/(^|\/)node_modules\//, /(^|\/)\.claude\/(logs|state)\//, /settings\.local\.json$/];

const created = [], skipped = [], overwritten = [];
function walk(rel) {
  const src = join(root, rel);
  if (!existsSync(src)) return;
  if (statSync(src).isDirectory()) {
    for (const e of readdirSync(src)) walk(rel ? `${rel}/${e}` : e);
    return;
  }
  if (SKIP.some((re) => re.test(rel))) return;
  const out = join(dest, rel);
  if (existsSync(out)) {
    if (!force) { skipped.push(rel); return; }
    overwritten.push(rel);
  } else created.push(rel);
  if (!dryRun) {
    mkdirSync(dirname(out), { recursive: true });
    copyFileSync(src, out);
  }
}
INCLUDE.forEach(walk);

// .gitignore lines the hooks rely on
const ignoreLines = ['.claude/logs/', '.claude/state/', '.claude/settings.local.json', 'evals/.runs/'];
const gi = join(dest, '.gitignore');
const current = existsSync(gi) ? readFileSync(gi, 'utf8') : '';
const missing = ignoreLines.filter((l) => !current.split(/\r?\n/).includes(l));
if (missing.length && !dryRun) writeFileSync(gi, current + (current && !current.endsWith('\n') ? '\n' : '') + '\n# AI-native SDLC\n' + missing.join('\n') + '\n');

console.log(`${dryRun ? '[dry run] ' : ''}Installing AI-native SDLC starter into ${dest}`);
console.log(`  created:     ${created.length}`);
if (overwritten.length) console.log(`  overwritten: ${overwritten.length}\n    ${overwritten.join('\n    ')}`);
if (skipped.length) console.log(`  skipped (already exist, kept yours): ${skipped.length}\n    ${skipped.join('\n    ')}`);
if (missing.length) console.log(`  .gitignore: ${dryRun ? 'would add' : 'added'} ${missing.join(', ')}`);
console.log('\nNext: open Claude Code in that repo and run /sdlc-setup.');
if (skipped.some((s) => ['CLAUDE.md', '.claude/settings.json'].includes(s))) {
  console.log('Note: your existing CLAUDE.md / .claude/settings.json were kept. Merge in the "How we work" section and the hooks block by hand (see docs/hooks.md).');
}
if (skipped.includes('.mcp.json')) {
  console.log('Note: your existing .mcp.json was kept. Add starter connectors with: node scripts/mcp.mjs enable <name> (it merges, keeping your servers).');
}
