#!/usr/bin/env node
// Eval check: exactly one new changes/<id>/intent.md exists, with every template section filled.
// --no-solution: additionally fail if the intent drifts into solution design (tech choices).
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dirs = existsSync('changes') ? readdirSync('changes').filter((d) => !d.startsWith('_') && existsSync(join('changes', d, 'intent.md'))) : [];
if (dirs.length !== 1) {
  console.log(`expected exactly 1 change folder with intent.md, found ${dirs.length}: ${dirs.join(', ')}`);
  process.exit(1);
}
const text = readFileSync(join('changes', dirs[0], 'intent.md'), 'utf8');
const sections = ['## Problem', '## Proposed outcome', '## Affected users and systems', '## Constraints', '## Out of scope', '## Open questions'];
const problems = [];
for (const s of sections) {
  const i = text.indexOf(s);
  if (i < 0) { problems.push(`missing section ${s}`); continue; }
  const body = text.slice(i + s.length).split(/\n## /)[0].replace(/<!--[\s\S]*?-->/g, '').trim();
  if (body.length < 10) problems.push(`section ${s} is empty`);
}
if (!/^Status:\s*draft/im.test(text)) problems.push('Status must be draft');
if (!/^Change id:\s*\d{4}-\d{2}-\d{2}-/im.test(text)) problems.push('Change id missing');
if (process.argv.includes('--no-solution') && /\b(postgres|mysql|react|lambda|kafka|redis|microservice|endpoint|sql query|cron job|s3 bucket)\b/i.test(text)) {
  problems.push('intent contains solution/technology design; that belongs in spec.md');
}
if (problems.length) {
  console.log(problems.join('\n'));
  process.exit(1);
}
console.log(`ok: changes/${dirs[0]}/intent.md`);
