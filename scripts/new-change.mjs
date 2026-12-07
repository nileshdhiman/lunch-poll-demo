#!/usr/bin/env node
// Create changes/<YYYY-MM-DD-slug>/intent.md from the template.
// Usage: node scripts/new-change.mjs "Short title" [--incident] [--author @handle] [--source "ticket ABC-1"]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const title = args.find((a, i) => !a.startsWith('--') && !['--author', '--source'].includes(args[i - 1]));
if (!title) {
  console.error('Usage: node scripts/new-change.mjs "Short title" [--incident] [--author @handle] [--source "..."]');
  process.exit(1);
}

const cfg = JSON.parse(readFileSync(join(root, 'sdlc.config.json'), 'utf8'));
const incident = flag('--incident');
const now = new Date();
const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10); // local date
const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'change';
let id = `${today}-${incident ? 'inc-' : ''}${slug}`;
const changesDir = join(root, cfg.paths?.changes || 'changes');
for (let n = 2; existsSync(join(changesDir, id)); n++) id = `${today}-${incident ? 'inc-' : ''}${slug}-${n}`;

let author = opt('--author');
if (!author) {
  try { author = execSync('git config user.name', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* ignore */ }
}
author ||= incident ? 'claude (via /incident)' : '<name>';

const tpl = readFileSync(join(root, cfg.paths?.templates || 'templates', incident ? 'incident-intent.md' : 'intent.md'), 'utf8');
const body = tpl
  .replace(/^# Intent( \(incident\))?: .*$/m, `# Intent${incident ? ' (incident)' : ''}: ${title}`)
  .replace(/^Author: .*$/m, `Author: ${author}`)
  .replace(/^Date: .*$/m, `Date: ${incident ? new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : today}`)
  .replace(/^Change id: .*$/m, `Change id: ${id}`)
  .replace(/^Source: .*$/m, (line) => (opt('--source') ? `Source: ${opt('--source')}` : line));

const dir = join(changesDir, id);
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'intent.md'), body);
console.log(id);
console.error(`Created ${join(cfg.paths?.changes || 'changes', id, 'intent.md')}`);
