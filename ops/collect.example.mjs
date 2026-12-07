#!/usr/bin/env node
// Example collector: hourly CI failure rate on the default branch for the last 30 days, via the GitHub CLI.
// Prints a JSON array of {t, v} oldest first, ready for: node ops/detect.mjs ci_test_failure_rate
//   --fake <none|2sigma|3sigma>  print synthetic data instead (for trying the pipeline without GitHub)
import { execSync } from 'node:child_process';

const args = process.argv.slice(2);
if (args.includes('--fake')) {
  const kind = args[args.indexOf('--fake') + 1] || 'none';
  const data = Array.from({ length: 720 }, (_, i) => ({ t: new Date(Date.now() - (720 - i) * 3600e3).toISOString(), v: +(0.05 + Math.sin(i * 1.7) * 0.02).toFixed(4) }));
  if (kind === '3sigma') data.push({ t: new Date().toISOString(), v: 0.4 });
  if (kind === '2sigma') data.push(...Array(8).fill(0).map((_, i) => ({ t: new Date(Date.now() + i).toISOString(), v: 0.07 })));
  console.log(JSON.stringify(data));
  process.exit(0);
}

const branch = args[0] || 'main';
const since = new Date(Date.now() - 30 * 24 * 3600e3).toISOString().slice(0, 10);
const runs = JSON.parse(
  execSync(`gh run list --branch ${branch} --created ">=${since}" --limit 5000 --json conclusion,createdAt`, { stdio: ['ignore', 'pipe', 'inherit'] }).toString(),
);
const buckets = new Map();
for (const r of runs) {
  if (!['success', 'failure'].includes(r.conclusion)) continue;
  const h = r.createdAt.slice(0, 13);
  const b = buckets.get(h) || { n: 0, f: 0 };
  b.n++; if (r.conclusion === 'failure') b.f++;
  buckets.set(h, b);
}
const out = [...buckets.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([h, b]) => ({ t: `${h}:00:00Z`, v: +(b.f / b.n).toFixed(4) }));
console.log(JSON.stringify(out));
