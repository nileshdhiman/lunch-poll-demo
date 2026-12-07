// PreToolUse (Edit|Write|MultiEdit|NotebookEdit|Bash): the failing-test-first lock for bug fixes.
// /fix-bug creates .claude/state/test-lock.json after the failing test is committed; while it exists, Claude
// may not change test files — it has to fix the code. Remove the lock with:  node scripts/test-lock.mjs off
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readInput, loadConfig, projectDir, relPath, matchesAny, targetPaths, decide, pass } from './lib.mjs';

const lockFile = join(projectDir, '.claude', 'state', 'test-lock.json');
if (!existsSync(lockFile)) pass();

let lock = {};
try { lock = JSON.parse(readFileSync(lockFile, 'utf8')); } catch { /* treat as lock on all tests */ }

const input = readInput();
const cfg = loadConfig();
const testGlobs = lock.files?.length ? lock.files : cfg.paths?.testGlobs || ['**/*.test.*', '**/tests/**'];
const why = `Test files are locked while fixing "${lock.bug || 'a bug'}" (failing test committed at ${lock.commit || 'HEAD'}). ` +
  'Make the test pass by changing the code, not the test. If the test itself is wrong, stop and tell the engineer.';

for (const p of targetPaths(input)) {
  const rel = relPath(p);
  if (rel && matchesAny(rel, testGlobs)) decide('test-lock', 'deny', `${rel}: ${why}`, input);
}

// Shell commands that write to test files (sed -i, redirection, git checkout of tests, rm)
if (input.tool_name === 'Bash' && typeof input.tool_input?.command === 'string') {
  const cmd = input.tool_input.command;
  const writes = /(\bsed\s+-i|\bperl\s+-pi|>\s*\S|\btee\b|\brm\b|\bdel\b|Remove-Item|Set-Content|Out-File|\bgit\s+(checkout|restore|rm|mv)\b|\bmv\b|\bmove\b)/i;
  if (writes.test(cmd)) {
    const tokens = cmd.split(/[\s"'=]+/).filter(Boolean).map((t) => t.split('\\').join('/'));
    const hit = tokens.find((t) => matchesAny(t.replace(/^\.\//, ''), testGlobs));
    if (hit) decide('test-lock', 'deny', `${hit}: ${why}`, input);
  }
}
pass();
