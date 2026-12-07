# Governance

## Human gates (non-negotiable by default)
| Gate | Who | Enforced by |
|---|---|---|
| Intent accepted | Product owner | PR merge on `changes/**/intent.md` (CODEOWNERS) |
| Spec accepted | Product owner (+ policy owners for concerns) | PR merge on `changes/**/spec.md` (CODEOWNERS) |
| Plan accepted | Engineer | Plan mode (Claude can't edit until accepted) |
| PR approved | Code owner | Branch protection: required code-owner review |
| Production release | Release manager | `release-gate` hook + `release/approvals/<ticket>.md` + CI environment protection |

Leadership, compliance and change management own this list; extend it, don't shrink it silently.

## Evidence (the audit trail)
- Committed artifacts: `intent.md → spec.md → plan.md → PR → release request`, all linked by change id.
- Literal tool output in PRs (test logs, build logs, screenshot diffs), PR check runs, the review tally line.
- Hook decisions appended to `.claude/logs/hook-decisions.jsonl` (local) and, in production setups, the
  OpenTelemetry permission-decision events (`CLAUDE_CODE_ENABLE_TELEMETRY=1`, `OTEL_LOGS_EXPORTER=otlp`).

## Separation of duties
- The authoring agent cannot approve its own code. Approval = a human code owner via branch protection.
- A bot's approval can count toward "required approvals", so: require **code-owner** review, give every path an
  owner, dismiss stale approvals on new commits, disallow bypass for admins, and keep code-owner credentials
  (and `GITHUB_TOKEN`s with approve rights) away from agents.
- Agent writes reach protected branches only as PRs.

## Advisory vs enforced controls
| Control | Type | Example in this repo |
|---|---|---|
| Skill | Advisory — Claude *should* follow it | `.claude/skills/security-policy` |
| Hook | Enforced on every tool call, in-session | `.claude/hooks/protect-paths.mjs` |
| CI check | Enforced at PR, catches what hooks can't see | `scripts/check-policy.mjs` in `ci.yml` |
| Managed settings | Enforced org-wide, non-overridable | `managed-settings/managed-settings.example.json` |

Pair every must-hold skill rule with a hook or CI check. A `Bash`-matched hook doesn't catch a shell command that
rewrites a file — the CI check is the backstop.

## Per-environment autonomy
dev = free, staging = ask, production = gated (`sdlc.config.json → gates.environments`).

## Configuration as code
`CLAUDE.md`, `REVIEW.md`, `.claude/**`, `evals/**`, `ops/**` and `sdlc.config.json` are reviewed like code.
Protected ones (hooks, settings, workflows, CODEOWNERS) are owned by the platform engineer in CODEOWNERS and
blocked from agent edits by the `protect-paths` hook. Any change to them runs the eval suite.

## Managed settings (regulated organisations)
Admins deploy org policy via MDM or the Claude admin console; users and repos can't override it.
See [managed-settings/README.md](../managed-settings/README.md) for the example and its gotchas:
`allowManagedHooksOnly` (then the release gate must live in managed settings), `disableBypassPermissionsMode`,
`disableAutoMode`, sandbox + network allowlist, credential denies, `allowManagedMcpServersOnly`, version floor.
Project hooks can be switched off locally with `disableAllHooks` unless managed settings forbid it.

## Source of truth
For each artifact pick one system of record (`sdlc.config.json → tracker.sourceOfTruth`):
- **repo** — markdown in git is authoritative; the tracker (if any) just links to it.
- **tracker** — Jira/ServiceNow/etc. is authoritative; Claude reads it and writes back through its MCP connector.
- **linked** — the minimum: the tracker id is in the artifact header, and the commit SHA is posted to the tracker.
