# Stage 4 — Test: a feedback loop and continuous evals

**Owner:** engineer (feedback loop); platform engineer (eval suite).
**Output:** literal evidence (test log, build log, screenshot diffs) in the PR; eval results in CI.
**Gate:** CI green and eval pass-rate as a required merge check. During bug fixes the `test-lock` hook
blocks edits to test files.
**Commands:** `/verify`, `/fix-bug <description>`, `/eval-add <source>`

## Play: give Claude a way to check its own work
- `CLAUDE.md → Verifying your work` tells every session to run build, test and lint and paste the output.
  Quantified targets: build ends with the healthy line, all tests green, zero lint warnings.
- **Bug fixes, failing test first:** reproduce the bug as a test, run it, confirm it fails *for the expected
  reason*, commit it. `/fix-bug` then turns on the test-file lock and fixes the code without touching the test.
- **UI:** implement → screenshot (browser MCP / screenshot tool) → compare to the mock → adjust; 2–3 rounds is normal.
- **Fresh-context check:** the `verifier` subagent starts the app, exercises the changed behaviour and its two
  nearest neighbouring flows, reports exactly what it ran and saw, flags mismatches with `plan.md`, fixes nothing.

## Play: continuous evals in CI
The agent configuration (CLAUDE.md, skills, hooks, agents, commands) is code — it can regress.
- One eval per file in `evals/cases/*.json`: `name`, `source` (PR or incident), `from` (commit),
  `prompt`, `may_change` (allowed paths), `checks` (`{name, run}`).
- `evals/run.mjs` checks out each case's `from` commit in a scratch worktree, copies in the configuration under
  test, runs `claude -p` with `--output-format json` and a scoped `--allowedTools`, then `evals/check.mjs` fails
  the case if the run errored, touched paths outside `may_change`, or any check fails.
- `.github/workflows/agent-evals.yml` runs on every PR (skips itself cleanly when no config changed — no
  `paths:` filter, so the required check never hangs as "pending") and nightly at 02:00.
- **Never use `--bare` for evals** — it skips CLAUDE.md, skills and hooks, which is exactly what you're testing.
- Sources of new evals: every production incident the team owned, every fixed bug, every
  "Things Claude gets wrong" line, and real recent tasks.

## Metrics
- Feedback loop — leading: first-pass CI success of agent-written changes; lagging: review time per PR, change failure rate.
- Evals — leading: pass rate over time, incident → eval time; lagging: regressions caught in CI vs in production.
