---
description: Compute and explain the SDLC loop's leading and lagging indicators from git, PRs and CI
argument-hint: "[--since YYYY-MM-DD]"
---

Run `node scripts/metrics.mjs $ARGUMENTS` (git-derived: intent→spec, spec→plan, plan→merge times, spec rework
after plan, intent survival, eval case count).

If `gh` is available, add PR-derived metrics for the same window: time to first review, first-pass CI success
(PRs whose first check run was green), review rounds, share of review comments resolved by Claude commits.

Present them in the shape of `docs/metrics.md` (play | leading | lagging), mark which ones you could not compute
and what data would be needed, and give 2–3 observations about trends. Metrics describe the loop, not people —
do not rank individuals.
