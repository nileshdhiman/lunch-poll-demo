#!/usr/bin/env node
// Git-derived loop metrics (see docs/metrics.md).   Usage: node scripts/metrics.mjs [--since YYYY-MM-DD] [--json]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(readFileSync(join(root, 'sdlc.config.json'), 'utf8'));
const args = process.argv.slice(2);
const since = args.includes('--since') ? args[args.indexOf('--since') + 1] : null;
const changesRel = cfg.paths?.changes || 'changes';
const changesDir = join(root, changesRel);

const git = (cmd) => {
  try { return execSync(`git ${cmd}`, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; }
};
// Commit times (unix seconds, oldest first) touching a file.
const commitTimes = (rel) => git(`log --follow --format=%ct -- "${rel}"`).split('\n').filter(Boolean).map(Number).reverse();
const hours = (a, b) => (a && b ? (b - a) / 3600 : null);
const median = (xs) => { const v = xs.filter((x) => x != null).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
const fmt = (h) => (h == null ? 'n/a' : h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(1)} d`);

if (!git('rev-parse --is-inside-work-tree')) {
  console.log('Not a git repository (or no commits yet): metrics need git history.');
  process.exit(0);
}

const per = [];
if (existsSync(changesDir)) {
  for (const id of readdirSync(changesDir, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('_')).map((d) => d.name)) {
    if (since && id.slice(0, 10) < since) continue;
    const t = Object.fromEntries(['intent', 'spec', 'plan'].map((k) => [k, commitTimes(`${changesRel}/${id}/${k}.md`)]));
    const status = (f) => {
      const p = join(changesDir, id, f);
      return existsSync(p) ? ((readFileSync(p, 'utf8').match(/^Status:\s*([\w-]+)/im) || [])[1] || '').toLowerCase() : '';
    };
    // merge time: first commit on the default branch mentioning the change id, after the plan
    const mergeT = Number(git(`log --first-parent --format=%ct --grep="\\[${id}\\]" -1`)) || null;
    per.push({
      id,
      incident: id.includes('-inc-'),
      intentStatus: status('intent.md'),
      intentToSpec: hours(t.intent[0], t.spec[0]),
      specToPlan: hours(t.spec[0], t.plan[0]),
      planToMerge: hours(t.plan[0], mergeT),
      specReworkAfterPlan: t.plan[0] ? t.spec.filter((x) => x > t.plan[0]).length : null,
      intentEditsAfterSpec: t.spec[0] ? t.intent.filter((x) => x > t.spec[0]).length : null,
    });
  }
}

const decided = per.filter((c) => !c.incident && ['accepted', 'rejected'].includes(c.intentStatus));
const evalCount = existsSync(join(root, 'evals', 'cases')) ? readdirSync(join(root, 'evals', 'cases')).filter((f) => f.endsWith('.json')).length : 0;
const summary = {
  window: since ? `since ${since}` : 'all history',
  changes: per.filter((c) => !c.incident).length,
  incidents: per.filter((c) => c.incident).length,
  intentSurvivalRate: decided.length ? decided.filter((c) => c.intentStatus === 'accepted').length / decided.length : null,
  medianIntentToSpec: median(per.map((c) => c.intentToSpec)),
  medianSpecToPlan: median(per.map((c) => c.specToPlan)),
  medianPlanToMerge: median(per.map((c) => c.planToMerge)),
  changesWithSpecReworkAfterPlan: per.filter((c) => c.specReworkAfterPlan > 0).length,
  changesWithIntentEditsAfterSpec: per.filter((c) => c.intentEditsAfterSpec > 0).length,
  evalCases: evalCount,
  lessons: (readFileSync(join(root, cfg.paths?.lessons || 'lessons.md'), 'utf8').match(/^## \d{4}-\d{2}-\d{2}/gm) || []).length,
};

if (args.includes('--json')) {
  console.log(JSON.stringify({ summary, perChange: per }, null, 2));
} else {
  console.log(`AI-native SDLC metrics (${summary.window})\n`);
  console.log(`Changes: ${summary.changes}   Incidents: ${summary.incidents}   Eval cases: ${summary.evalCases}   Lessons: ${summary.lessons}`);
  console.log(`Stage 1  intent survival rate ............ ${summary.intentSurvivalRate == null ? 'n/a' : (summary.intentSurvivalRate * 100).toFixed(0) + '%'}`);
  console.log(`Stage 1  intents edited after spec ....... ${summary.changesWithIntentEditsAfterSpec}`);
  console.log(`Stage 2  median intent → spec ............ ${fmt(summary.medianIntentToSpec)}`);
  console.log(`Stage 2  specs reworked after plan ....... ${summary.changesWithSpecReworkAfterPlan}`);
  console.log(`Stage 3  median spec → plan .............. ${fmt(summary.medianSpecToPlan)}`);
  console.log(`Stage 3  median plan → merge ............. ${fmt(summary.medianPlanToMerge)}`);
  console.log('\nPR/CI metrics (time to first review, first-pass CI success, DORA) need gh / CI data: see /metrics.');
}
