# Metrics

Each play has a **leading** indicator (moves within days, tells you the play is working) and a **lagging** one
(moves over weeks, tells you it mattered). `/metrics` and `node scripts/metrics.mjs` compute the git-derivable ones.

| Stage / play | Leading | Lagging | Source |
|---|---|---|---|
| 1 Capture intent | First conversation → committed `intent.md` | Survival rate (accepted into Design); intent edits after spec | git, PR state |
| 2 Requirements & design | `intent.md` commit → `spec.md` commit | `spec.md` commits after first `plan.md` commit | git |
| 3 Plan mode | First-pass merge rate; plan → PR time | Rework cycles; merged diff matches `plan.md` | git, PRs |
| 3 CLAUDE.md | Repeated mistakes it should have caught | New joiner's time to first merged PR | review notes, PRs |
| 3 Skills | Policy change → skill merged | PR findings citing that policy (→ 0) | git, review tally |
| 3 Parallel sessions | Concurrent sessions/engineer with review quality held | Merged changes/engineer/week vs rework | PRs |
| 4 Feedback loop | First-pass CI success (agent changes) | Review time per PR; change failure rate | CI, PRs |
| 4 Continuous evals | Eval pass rate over time; incident → eval time | Regressions caught in CI vs production | eval CI, incidents |
| 5 PR review | Time to first review; comments resolved without human touching the branch | Defects caught pre-merge vs escaped | PRs, incidents |
| 5 Approval gates | Wait time per gate | Gate violations reaching production | OpenTelemetry, hook log |
| 5 CI/CD | Pipeline failures triaged without paging a human | DORA (deploy frequency, lead time, change failure rate, MTTR) | CI, deploys |
| 6 Closing the loop | Band breach → `intent.md` in triage queue | Findings → merged fixes; repeat incidents of same class | bands, changes/ |
| 6 Codebase scans | Share of repos scanned on schedule | Scan-found vs externally reported vulns | Security tool |

## Reading them
- Look at trends, not single values; a leading metric improving while its lagging partner worsens means the play
  is being gamed or mis-applied.
- Metrics are for the loop, not for ranking people.
- The same Western Electric bands in `ops/` can watch these metrics (e.g. PR cycle time drift → report).
