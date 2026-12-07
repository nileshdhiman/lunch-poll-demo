#!/usr/bin/env node
// Run a project command from sdlc.config.json (so CI and hooks stay stack-agnostic).
// Usage: node scripts/run-command.mjs <install|build|test|integrationTest|lint|run> [--log out/build.log] [--required]
// An unset command prints a notice and exits 0, unless --required is given.
import { readFileSync, mkdirSync, appendFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const name = args[0];
const log = args.includes('--log') ? join(root, args[args.indexOf('--log') + 1]) : null;
const cfg = JSON.parse(readFileSync(join(root, 'sdlc.config.json'), 'utf8'));
const cmd = cfg.commands?.[name];

if (!cmd) {
  const msg = `sdlc: commands.${name} is not set in sdlc.config.json (run /sdlc-setup).`;
  console.log(args.includes('--required') ? `ERROR ${msg}` : `::notice::${msg} Skipping.`);
  process.exit(args.includes('--required') ? 1 : 0);
}
if (log) { mkdirSync(dirname(log), { recursive: true }); appendFileSync(log, `\n$ ${cmd}\n`); }
console.log(`$ ${cmd}`);
const child = spawn(cmd, { cwd: root, shell: true, stdio: ['inherit', 'pipe', 'pipe'] });
for (const s of [child.stdout, child.stderr]) {
  s.on('data', (d) => {
    (s === child.stdout ? process.stdout : process.stderr).write(d);
    if (log) appendFileSync(log, d);
  });
}
child.on('close', (code) => {
  const healthy = cfg.commands?.healthyOutput?.[name];
  if (code === 0 && healthy) console.log(`(expected healthy output: "${healthy}")`);
  process.exit(code ?? 1);
});
