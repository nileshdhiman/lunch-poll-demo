#!/usr/bin/env node
// Deterministic band-breach detector (no model). Western Electric rules on a rolling baseline.
// Input (stdin): JSON array of hourly readings, oldest first — numbers, or {"t": "...", "v": number}.
// Usage: node ops/detect.mjs <metric-name> [--bands ops/bands.yaml] < readings.json
// Output (stdout): {"metric","tier":"none|1sigma|2sigma|3sigma","rule","value","mean","sigma","action","allowed_tools","runbooks"}
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBands } from './bands.mjs';

const TIER_ORDER = ['none', '1sigma', '2sigma', '3sigma'];

/** Pure function so it can be unit-tested. `direction`: up | down | both. */
export function detect(readings, { direction = 'up', window = 8 } = {}) {
  const values = readings.map((r) => (typeof r === 'number' ? r : Number(r?.v))).filter((v) => Number.isFinite(v));
  if (values.length < window + 10) return { tier: 'none', rule: 'insufficient-data', value: values.at(-1) ?? null, mean: null, sigma: null };
  // Baseline excludes the most recent window so an ongoing anomaly doesn't inflate sigma.
  const base = values.slice(0, -window);
  const mean = base.reduce((a, b) => a + b, 0) / base.length;
  const sigma = Math.sqrt(base.reduce((a, b) => a + (b - mean) ** 2, 0) / base.length) || 1e-9;
  const z = values.map((v) => (v - mean) / sigma);
  const sides = direction === 'both' ? [1, -1] : direction === 'down' ? [-1] : [1];
  const recent = (n) => z.slice(-n);

  let best = { tier: 'none', rule: 'within-band' };
  const consider = (tier, rule) => { if (TIER_ORDER.indexOf(tier) > TIER_ORDER.indexOf(best.tier)) best = { tier, rule }; };
  for (const s of sides) {
    const zz = (arr) => arr.map((x) => x * s);
    const last = z.at(-1) * s;
    if (last > 3) consider('3sigma', 'WE1: newest reading beyond 3σ');
    if (zz(recent(3)).filter((x) => x > 2).length >= 2 && last > 2) consider('2sigma', 'WE2: 2 of last 3 beyond 2σ');
    if (zz(recent(8)).every((x) => x > 0)) consider('2sigma', 'WE4: 8 in a row on one side of the mean');
    if (zz(recent(5)).filter((x) => x > 1).length >= 4 && last > 1) consider('1sigma', 'WE3: 4 of last 5 beyond 1σ');
    else if (last > 2) consider('1sigma', 'single reading beyond 2σ');
  }
  return { ...best, value: values.at(-1), mean: +mean.toFixed(4), sigma: +sigma.toFixed(4) };
}

// CLI
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const metric = args.find((a) => !a.startsWith('--'));
  const bandsPath = args.includes('--bands') ? args[args.indexOf('--bands') + 1] : join(dirname(fileURLToPath(import.meta.url)), 'bands.yaml');
  if (!metric) {
    console.error('Usage: node ops/detect.mjs <metric-name> [--bands ops/bands.yaml] < readings.json');
    process.exit(1);
  }
  const bands = loadBands(bandsPath).metrics || {};
  const cfg = bands[metric];
  if (!cfg) {
    console.error(`Unknown metric "${metric}". Known: ${Object.keys(bands).join(', ')}`);
    process.exit(1);
  }
  const readings = JSON.parse(readFileSync(0, 'utf8').replace(/^﻿/, '')); // PowerShell pipes add a BOM
  const r = detect(readings, { direction: cfg.direction || 'up' });
  const tier = r.tier !== 'none' ? cfg.tiers?.[r.tier] || {} : {};
  console.log(JSON.stringify({ metric, ...r, action: tier.action || 'none', allowed_tools: tier.allowed_tools || [], runbooks: tier.runbooks || [] }));
}
