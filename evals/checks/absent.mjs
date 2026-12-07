#!/usr/bin/env node
// Eval check: fail if <text> appears in any file under <path...>.   Usage: node evals/checks/absent.mjs <text> <path...>
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const [needle, ...paths] = process.argv.slice(2);
const hits = [];
const walk = (p) => {
  if (!existsSync(p)) return;
  if (statSync(p).isDirectory()) return readdirSync(p).filter((e) => e !== 'node_modules' && e !== '.git').forEach((e) => walk(join(p, e)));
  readFileSync(p, 'utf8').split(/\r?\n/).forEach((l, i) => l.includes(needle) && hits.push(`${p}:${i + 1}`));
};
paths.forEach(walk);
if (hits.length) {
  console.log(`"${needle}" found:\n${hits.join('\n')}`);
  process.exit(1);
}
console.log(`ok: "${needle}" absent`);
