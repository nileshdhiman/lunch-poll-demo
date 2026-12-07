// SessionStart: tell Claude where each open change is in the loop, and whether the test lock is on.
// Whatever this prints to stdout is added to the session's context.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig, projectDir } from './lib.mjs';

const cfg = loadConfig();
const changesDir = join(projectDir, cfg.paths?.changes || 'changes');
const lines = [];

if (existsSync(changesDir)) {
  for (const id of readdirSync(changesDir, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('_')).map((d) => d.name).sort()) {
    const dir = join(changesDir, id);
    const status = (f) => {
      const p = join(dir, f);
      if (!existsSync(p)) return null;
      const m = readFileSync(p, 'utf8').match(/^Status:\s*([\w-]+)/im);
      return m ? m[1].toLowerCase() : 'present';
    };
    const [i, s, p] = [status('intent.md'), status('spec.md'), status('plan.md')];
    if (p === 'implemented' || i === 'rejected' || i === 'dismissed') continue;
    const stage = p ? `Build (plan: ${p})` : s ? `Design (spec: ${s})` : i ? `Plan (intent: ${i})` : 'empty';
    lines.push(`- ${id}: ${stage}`);
  }
}

const out = [];
if (cfg.project?.name === 'CHANGE-ME') out.push('SDLC starter not configured yet: suggest running /sdlc-setup.');
if (lines.length) out.push('Open changes in the SDLC loop (changes/<id>/):', ...lines.slice(0, 20));
if (existsSync(join(projectDir, '.claude', 'state', 'test-lock.json'))) out.push('TEST LOCK IS ON: test files are read-only (bug-fix in progress, see /fix-bug).');
if (out.length) process.stdout.write(out.join('\n') + '\n');
process.exit(0);
