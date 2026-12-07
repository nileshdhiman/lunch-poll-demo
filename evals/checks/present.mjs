#!/usr/bin/env node
// Eval check: pass only if regex <pattern> matches the content of <file>.   Usage: node evals/checks/present.mjs <pattern> <file>
import { existsSync, readFileSync } from 'node:fs';

const [pattern, file] = process.argv.slice(2);
if (!existsSync(file)) {
  console.log(`${file} does not exist`);
  process.exit(1);
}
if (!new RegExp(pattern).test(readFileSync(file, 'utf8'))) {
  console.log(`/${pattern}/ not found in ${file}`);
  process.exit(1);
}
console.log(`ok: /${pattern}/ in ${file}`);
