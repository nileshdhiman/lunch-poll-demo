#!/usr/bin/env node
// Continuous-eval runner for the agent configuration.  See evals/README.md.
//   node evals/run.mjs --validate [case.json...]      schema check only
//   node evals/run.mjs [case.json...]                 run cases (needs the claude CLI + credentials)
//   node evals/run.mjs --changed-only --base <ref>    CI: exit 0 early when no agent config changed
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync, spawnSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const files = args.filter((a, i) => a.endsWith('.json') && args[i - 1] !== '--base');
const casesDir = join(root, 'evals', 'cases');
const caseFiles = files.length ? files.map((f) => join(root, relative(root, f))) : existsSync(casesDir) ? readdirSync(casesDir).filter((f) => f.endsWith('.json')).map((f) => join(casesDir, f)) : [];
const CONFIG_UNDER_TEST = ['CLAUDE.md', 'REVIEW.md', '.claude', 'sdlc.config.json', 'templates', 'scripts', 'evals/checks'];
const DEFAULT_TOOLS = 'Read,Grep,Glob,Edit,Write,Bash(node *),Bash(git status*),Bash(git diff*)';
const git = (cmd, cwd = root) => execSync(`git ${cmd}`, { cwd, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();

// ---- validate
function validate(file) {
  const errs = [];
  let c;
  try { c = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { return [`invalid JSON: ${e.message}`]; }
  for (const k of ['name', 'source', 'from', 'prompt']) if (typeof c[k] !== 'string' || !c[k].trim()) errs.push(`"${k}" must be a non-empty string`);
  if (c.name && !/^[a-z0-9][a-z0-9-]*$/.test(c.name)) errs.push('"name" must be kebab-case');
  if (!Array.isArray(c.may_change)) errs.push('"may_change" must be an array of path prefixes');
  if (!Array.isArray(c.checks) || !c.checks.length) errs.push('"checks" must be a non-empty array');
  else c.checks.forEach((k, i) => { if (!k?.name || !k?.run) errs.push(`checks[${i}] needs "name" and "run"`); });
  if (c.disabled && !c.reason) errs.push('disabled cases need a "reason"');
  if (/--bare/.test(JSON.stringify(c))) errs.push('never use --bare in evals (it skips CLAUDE.md, skills and hooks)');
  return errs;
}

let invalid = 0;
for (const f of caseFiles) {
  const errs = validate(f);
  if (errs.length) { invalid++; console.log(`INVALID ${relative(root, f)}\n  - ${errs.join('\n  - ')}`); }
  else if (args.includes('--validate')) console.log(`valid   ${relative(root, f)}`);
}
if (invalid) process.exit(1);
if (args.includes('--validate')) process.exit(0);

// ---- CI shortcut: only run when agent configuration changed (no paths: filter, so a required check never hangs)
if (args.includes('--changed-only')) {
  const base = opt('--base') || 'origin/main';
  let diff = '';
  try { diff = git(`diff --name-only ${git(`merge-base HEAD ${base}`)} HEAD`); } catch { diff = 'unknown'; }
  const relevant = diff === 'unknown' || diff.split('\n').some((f) => CONFIG_UNDER_TEST.some((p) => f === p || f.startsWith(`${p}/`)) || f.startsWith('evals/'));
  if (!relevant) {
    console.log('No agent configuration changed (CLAUDE.md, REVIEW.md, .claude/, templates/, scripts/, evals/): skipping evals.');
    process.exit(0);
  }
}

// ---- run
if (spawnSync('claude', ['--version'], { shell: true, encoding: 'utf8' }).status !== 0) {
  console.error('claude CLI not found on PATH. Install Claude Code (or use the CI workflow).');
  process.exit(1);
}
const runsDir = join(root, 'evals', '.runs');
mkdirSync(runsDir, { recursive: true });
const summary = [];
for (const f of caseFiles) {
  const c = JSON.parse(readFileSync(f, 'utf8'));
  if (c.disabled) { console.log(`SKIP ${c.name} (disabled: ${c.reason})`); continue; }
  const wt = join(runsDir, `${c.name}-${Date.now()}`);
  console.log(`\n=== ${c.name} (from ${c.from}) ===`);
  try {
    git(`worktree add --detach "${wt}" ${c.from}`);
    // Copy in the configuration under test, then commit it so the scope check only sees the agent's changes.
    for (const p of CONFIG_UNDER_TEST) {
      if (existsSync(join(root, p))) { rmSync(join(wt, p), { recursive: true, force: true }); cpSync(join(root, p), join(wt, p), { recursive: true, filter: (s) => !/[\\/]\.claude[\\/](logs|state)([\\/]|$)/.test(s) }); }
    }
    git('add -A', wt);
    try { git('-c user.name=evals -c user.email=evals@localhost commit -q -m "eval: configuration under test" --no-verify', wt); } catch { /* nothing to commit */ }
    const baseline = git('rev-parse HEAD', wt);

    const r = spawnSync('claude', ['-p', JSON.stringify(c.prompt), '--output-format', 'json', '--allowedTools', JSON.stringify(c.allowed_tools || DEFAULT_TOOLS), '--max-turns', String(c.max_turns || 30)], {
      cwd: wt, shell: true, encoding: 'utf8', timeout: (c.timeout_minutes || 15) * 60_000, env: { ...process.env, CLAUDE_PROJECT_DIR: wt },
    });
    const resultPath = join(wt, '..', `${c.name}.result.json`);
    writeFileSync(resultPath, r.stdout?.trim() || JSON.stringify({ is_error: true, result: r.stderr || `exit ${r.status}` }));
    const chk = spawnSync(process.execPath, [join(root, 'evals', 'check.mjs'), f, resultPath, wt, baseline], { encoding: 'utf8' });
    process.stdout.write(chk.stdout + chk.stderr);
    summary.push([c.name, chk.status === 0]);
  } catch (e) {
    console.log(`ERROR ${c.name}: ${e.message}`);
    summary.push([c.name, false]);
  } finally {
    try { git(`worktree remove --force "${wt}"`); } catch { /* leave it for inspection */ }
  }
}
const passed = summary.filter(([, ok]) => ok).length;
console.log(`\nEvals: ${passed}/${summary.length} passed${summary.length ? ` (${Math.round((passed / summary.length) * 100)}%)` : ''}`);
process.exit(passed === summary.length ? 0 : 1);
