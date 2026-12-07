#!/usr/bin/env node
// Score one eval run.   Usage: node evals/check.mjs <case.json> <result.json> <worktree-dir> <baseline-commit>
// Fails if: the claude run errored, it touched paths outside may_change, or any check fails.
import { readFileSync, existsSync } from 'node:fs';
import { execSync, spawnSync } from 'node:child_process';

const [casePath, resultPath, dir, baseline] = process.argv.slice(2);
const c = JSON.parse(readFileSync(casePath, 'utf8'));
const lines = [];
let failed = 0;
const record = (ok, name, detail = '') => {
  if (!ok) failed++;
  lines.push(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `\n        ${detail.trim().split('\n').slice(-8).join('\n        ')}` : ''}`);
};

// 1. The run itself
let result = {};
try { result = existsSync(resultPath) ? JSON.parse(readFileSync(resultPath, 'utf8')) : { is_error: true, result: 'no result.json' }; } catch (e) { result = { is_error: true, result: `unparseable result.json: ${e.message}` }; }
record(!result.is_error && result.subtype !== 'error_max_turns', 'claude run completed', result.is_error ? String(result.result || result.subtype) : '');

// 2. Scope: every changed path must start with a may_change prefix
const git = (cmd) => execSync(`git ${cmd}`, { cwd: dir, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
const changed = new Set([
  ...git(`diff --name-only ${baseline}`).split('\n'),
  ...git('ls-files --others --exclude-standard').split('\n'),
].map((s) => s.trim()).filter(Boolean));
const allowed = (c.may_change || []).map((p) => p.replace(/\\/g, '/'));
const outside = [...changed].filter((f) => !allowed.some((p) => f === p || f.startsWith(p.endsWith('/') ? p : `${p}/`) || f.startsWith(p)));
record(outside.length === 0, `changes stay inside may_change (${allowed.join(', ') || 'nothing'})`, outside.length ? `outside: ${outside.join(', ')}` : '');

// 3. Checks
for (const chk of c.checks || []) {
  const r = spawnSync(chk.run, { cwd: dir, shell: true, encoding: 'utf8', timeout: 300_000 });
  record(r.status === 0, chk.name, r.status === 0 ? '' : `${r.stdout || ''}${r.stderr || ''}`);
}

const total = 2 + (c.checks || []).length;
console.log(`${failed ? 'FAIL' : 'PASS'} ${c.name} (${total - failed}/${total})\n${lines.join('\n')}`);
process.exit(failed ? 1 : 0);
