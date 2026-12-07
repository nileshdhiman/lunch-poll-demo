# CI workflows

All in `.github/workflows/`. They use `anthropics/claude-code-action` or the `claude` CLI in headless mode
(`claude -p`). Agent writes always arrive as PRs; jobs get the narrowest `permissions:` and `--allowedTools`.

| Workflow | Trigger | What it does | Stage |
|---|---|---|---|
| `ci.yml` | push, PR | Build/test/lint (replace placeholders), `check-policy.mjs`, hook tests, ops tests. On failure: `claude -p` triages the log and comments a 3-line summary on the PR | 4, 5 |
| `agent-evals.yml` | every PR + nightly 02:00 UTC | Validates eval cases; runs them when agent configuration changed (no `paths:` filter, so it can be a required check) | 4 |
| `claude-review.yml` | PR opened / synchronized | AI review against `REVIEW.md`, `spec.md`, `plan.md`; posts findings and the tally. Never approves | 5 |
| `claude.yml` | `@claude` in PR/issue comments | Claude addresses the comment and pushes a fix to the PR branch | 5 |
| `spec-on-intent.yml` | push to main touching `changes/**/intent.md` | Runs `/spec <id>` headlessly for newly accepted intents and opens the spec PR | 2 |
| `maintain-bands.yml` | hourly + manual | Collect metric → `ops/detect.mjs` → at 2σ/3σ run `/incident` with the tier's tools → incident intent PR | 6 |

## Secrets and settings
- `ANTHROPIC_API_KEY` (or configure Bedrock / Vertex AI / Foundry auth in the action instead).
- Install the Claude GitHub App (in Claude Code: `/install-github-app`), or use managed Code Review and delete
  `claude-review.yml`.
- Branch protection on `main`: required checks `ci` and `agent-evals`, required code-owner review, dismiss stale
  approvals, no bypass.
- Environments `staging` and `production` (production: required reviewer = release manager).

## Notes
- Never pass `--bare` to `claude -p` in these jobs: it skips CLAUDE.md, skills and hooks.
- Workflows are protected paths: Claude proposes changes to them, the platform engineer applies them.
- Pin action versions to a SHA in regulated repos.
