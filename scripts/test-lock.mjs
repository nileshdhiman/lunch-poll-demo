#!/usr/bin/env node
// Turn the failing-test-first lock on or off (read by .claude/hooks/test-lock.mjs).
// Usage: node scripts/test-lock.mjs on "<bug summary>" [test files...]   |   off   |   status
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const lockFile = join(root, '.claude', 'state', 'test-lock.json');
const [cmd, bug, ...files] = process.argv.slice(2);

if (cmd === 'on') {
  let commit = '';
  try { commit = execSync('git rev-parse --short HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* ignore */ }
  mkdirSync(dirname(lockFile), { recursive: true });
  const lock = { bug: bug || 'bug fix', commit, files: files.map((f) => f.split('\\').join('/')), since: new Date().toISOString() };
  writeFileSync(lockFile, JSON.stringify(lock, null, 2));
  console.log(`Test lock ON (${lock.files.length ? lock.files.join(', ') : 'all test files'}) at ${commit || 'working tree'}.`);
} else if (cmd === 'off') {
  if (existsSync(lockFile)) rmSync(lockFile);
  console.log('Test lock OFF.');
} else if (cmd === 'status') {
  console.log(existsSync(lockFile) ? `Test lock ON: ${readFileSync(lockFile, 'utf8')}` : 'Test lock OFF.');
} else {
  console.error('Usage: node scripts/test-lock.mjs on "<bug>" [test files...] | off | status');
  process.exit(1);
}
