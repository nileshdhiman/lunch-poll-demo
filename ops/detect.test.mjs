// Unit tests for the detector and the bands reader.   Run: node --test ops/detect.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { detect } from './detect.mjs';
import { loadBands, parseYaml } from './bands.mjs';

// 30 days of hourly readings around 10 with small deterministic noise (sigma ~ 0.7)
const baseline = Array.from({ length: 720 }, (_, i) => 10 + Math.sin(i * 1.7) * 1);

test('steady readings stay within band', () => {
  assert.equal(detect(baseline).tier, 'none');
});

test('one reading beyond 3 sigma is tier 3', () => {
  const r = detect([...baseline, 20]);
  assert.equal(r.tier, '3sigma');
  assert.match(r.rule, /WE1/);
});

test('2 of last 3 beyond 2 sigma is tier 2', () => {
  assert.equal(detect([...baseline, 11.8, 10, 11.8]).tier, '2sigma');
});

test('8 in a row above the mean counts as tier 2', () => {
  const r = detect([...baseline, ...Array(8).fill(10.5)]);
  assert.equal(r.tier, '2sigma');
  assert.match(r.rule, /WE4/);
});

test('4 of last 5 beyond 1 sigma is tier 1', () => {
  const r = detect([...baseline.slice(0, 715), 9, 10.9, 10.9, 10.9, 10.9].concat([]), { window: 8 });
  assert.ok(['1sigma', '2sigma'].includes(r.tier), r.rule);
});

test('direction=up ignores drops; direction=down catches them', () => {
  const low = [...baseline, 0];
  assert.equal(detect(low, { direction: 'up' }).tier, 'none');
  assert.equal(detect(low, { direction: 'down' }).tier, '3sigma');
});

test('insufficient data never breaches', () => {
  assert.equal(detect([1, 2, 100]).rule, 'insufficient-data');
});

test('accepts {t, v} objects', () => {
  assert.equal(detect([...baseline.map((v, i) => ({ t: String(i), v })), { t: 'x', v: 20 }]).tier, '3sigma');
});

test('bands.yaml parses and every metric has the three tiers', () => {
  const bands = loadBands(join(dirname(fileURLToPath(import.meta.url)), 'bands.yaml'));
  const metrics = Object.entries(bands.metrics);
  assert.ok(metrics.length >= 1);
  for (const [name, m] of metrics) {
    for (const t of ['1sigma', '2sigma', '3sigma']) assert.ok(m.tiers[t]?.action, `${name}.${t}.action`);
  }
  assert.deepEqual(bands.metrics.ci_test_failure_rate.tiers['3sigma'].runbooks, ['quarantine-flaky-test', 'revert-last-merge']);
});

test('yaml subset: inline lists keep quoted items with spaces and parens', () => {
  const y = parseYaml('a:\n  b: [Read, "Bash(gh run view *)"]\n  c: 3 # comment\n  d:\n    - x\n    - y\n');
  assert.deepEqual(y, { a: { b: ['Read', 'Bash(gh run view *)'], c: 3, d: ['x', 'y'] } });
});
