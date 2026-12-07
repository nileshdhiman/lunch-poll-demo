#!/usr/bin/env node
// Where is every change in the loop, and whose gate is next?   Usage: node scripts/status.mjs [change-id] [--all]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(readFileSync(join(root, 'sdlc.config.json'), 'utf8'));
const owners = cfg.owners || {};
const args = process.argv.slice(2);
const only = args.find((a) => !a.startsWith('--'));
const showAll = args.includes('--all');
const changesDir = join(root, cfg.paths?.changes || 'changes');

const read = (dir, f) => {
  const p = join(dir, f);
  if (!existsSync(p)) return null;
  const text = readFileSync(p, 'utf8');
  return {
    status: ((text.match(/^Status:\s*([\w-]+)/im) || [])[1] || 'unknown').toLowerCase(),
    title: (text.match(/^#\s+[^:]+:\s*(.+)$/m) || [])[1] || '',
    concerns: (text.match(/^\|\s*C\d+\s*\|.*\|\s*open\s*\|\s*$/gim) || []).length,
  };
};

function nextStep(id, i, s, p) {
  if (!i) return ['—', 'no intent.md', '—'];
  const incident = id.includes('-inc-');
  if (['rejected', 'dismissed', 'superseded'].includes(i.status)) return ['closed', `intent ${i.status}`, '—'];
  if (i.status === 'draft') return ['1 Plan', incident ? 'triage incident (fix now / schedule / dismiss)' : 'accept or reject intent', incident ? owners.serviceOwner : owners.productOwner];
  if (!s) return ['2 Design', `run /spec ${id}`, 'engineer / CI'];
  if (s.status === 'draft') return ['2 Design', s.concerns ? `resolve ${s.concerns} open concern(s), accept spec` : 'accept or reject spec', owners.productOwner];
  if (s.status === 'rejected') return ['closed', 'spec rejected', '—'];
  if (!p) return ['3 Build', `run /plan ${id} in plan mode`, 'engineer'];
  if (p.status === 'draft') return ['3 Build', 'accept plan', 'engineer'];
  if (p.status === 'accepted') return ['3 Build', `run /build ${id}`, 'engineer'];
  if (p.status === 'implemented') return ['5 Deploy', 'PR review → code-owner approval → release', 'code owner / release manager'];
  return ['?', 'unknown state', '—'];
}

if (!existsSync(changesDir)) {
  console.log('No changes/ folder yet. Start one with /intent.');
  process.exit(0);
}
const ids = readdirSync(changesDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith('_') && (!only || d.name === only))
  .map((d) => d.name)
  .sort();

const rows = [];
for (const id of ids) {
  const dir = join(changesDir, id);
  const [i, s, p] = ['intent.md', 'spec.md', 'plan.md'].map((f) => read(dir, f));
  const [stage, next, owner] = nextStep(id, i, s, p);
  if (!showAll && stage === 'closed') continue;
  rows.push({ id, stage, intent: i?.status || '-', spec: s?.status || '-', plan: p?.status || '-', next, owner: owner || '@CHANGE-ME' });
}

if (!rows.length) {
  console.log(only ? `No change "${only}".` : 'No open changes. Start one with /intent.');
  process.exit(0);
}
const cols = ['id', 'stage', 'intent', 'spec', 'plan', 'next', 'owner'];
const width = Object.fromEntries(cols.map((c) => [c, Math.max(c.length, ...rows.map((r) => String(r[c]).length))]));
const line = (r) => '| ' + cols.map((c) => String(r[c]).padEnd(width[c])).join(' | ') + ' |';
console.log(line(Object.fromEntries(cols.map((c) => [c, c]))));
console.log('|' + cols.map((c) => '-'.repeat(width[c] + 2)).join('|') + '|');
rows.forEach((r) => console.log(line(r)));

const waiting = {};
rows.forEach((r) => (waiting[r.owner] ||= []).push(`${r.id}: ${r.next}`));
console.log('\nWaiting on:');
for (const [o, items] of Object.entries(waiting)) console.log(`  ${o}\n    - ${items.join('\n    - ')}`);
