# Adoption roadmap — the 12 plays in dependency order

Turn the loop on one play at a time. Each play lists its prerequisites and what "done" looks like.
Tick them off in this file as your team adopts them.

| # | Play | Stage | Needs | Done when |
|---|---|---|---|---|
| 1 | [ ] CLAUDE.md | 3 | — | `/sdlc-setup` run; under a page; Commands + Verifying sections filled |
| 2 | [ ] Feedback loop | 4 | 1 | Every PR from Claude pastes build/test/lint output; `verifier` used before "done" |
| 3 | [ ] Plan mode | 3 | 1 | Non-trivial changes start in plan mode; `plan.md` committed per change |
| 4 | [ ] Capture intent | 1 | — | Non-engineers can run `/intent` (or claude.ai + GitHub connector); PO reviews intents |
| 5 | [ ] Requirements & design | 2 | 4, policy skills | `/spec` run by hand → consistent; then `spec-on-intent.yml` on |
| 6 | [ ] Skills | 3 | policy owners named | Policy skills filled in with real rules + check scripts; owners sign off changes |
| 7 | [ ] Hooks as guardrails | 3 | 1 | `.claude/settings.json` hooks active; protected paths and secrets blocked |
| 8 | [ ] Subagents & parallel sessions | 3 | 2, 3 | Worktrees per task; review quality held as concurrency rises |
| 9 | [ ] AI in the PR review loop | 5 | `REVIEW.md` | Code Review / `claude-review.yml` on every PR; `@claude` fix loop works; monthly tuning |
| 10 | [ ] Continuous evals | 4 | 1, 7 | ≥ 5 eval cases; `agent-evals.yml` a required check; incident → eval habit |
| 11 | [ ] Hooks as approval gates + CI/CD | 5 | 7, 9 | Release gate active (managed settings if regulated); CI triage on failures; deploys via MCP |
| 12 | [ ] Closing the loop on metrics | 6 | 10, 11 | One metric banded; breaches produce incident intents; fixes ship with evals |

**Then:** auto mode for well-guarded repos; recurring security scans; Claude in the on-call channel.

## Human checklist (one-off, outside the repo)
- [ ] GitHub branch protection on `main`: require PR, require **code-owner** review, dismiss stale approvals,
      require status checks (`ci`, `agent-evals`), disallow bypass.
- [ ] Fill `.github/CODEOWNERS` so every path has an owner.
- [ ] Repo secret `ANTHROPIC_API_KEY` (or cloud provider credentials) for workflows.
- [ ] Install the Claude GitHub App (`/install-github-app` in Claude Code) or enable managed Code Review.
- [ ] GitHub *Environments*: `staging` and `production`, production with required reviewer = release manager.
- [ ] (Regulated) Admin deploys managed settings; release gate moved there.
- [ ] (Optional) OpenTelemetry export for hook decisions and session logs.
