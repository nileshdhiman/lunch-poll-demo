# The AI-native SDLC loop — overview

Based on Anthropic's [AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook)
and the [Claude Academy course](https://academy.claude.com/courses/ai-native-sdlc-playbook/introduction).
This repo is one concrete implementation of it; adapt the details, keep the principles.

## Principles

1. **The agent acts up to the production gate and does not pass it.** Claude prepares; humans authorize.
2. **Artifacts, not conversations.** Each stage ends by committing a markdown artifact; the next stage starts by
   reading it. The commit chain (`intent → spec → plan → PR → release`) is the audit trail.
3. **Advisory knowledge in skills, must-hold rules in hooks and CI.** A skill can be ignored; a hook cannot.
4. **Proof is literal tool output.** "Tests pass" means the pasted test log, not a claim.
5. **Configuration is code.** `CLAUDE.md`, skills, hooks and evals are versioned, reviewed and regression-tested.
6. **Every incident feeds the loop.** A production problem becomes a new `intent.md` and a new eval.

## Stages at a glance

| # | Stage | Owner | Input | Output (committed) | Gate | Command | Doc |
|---|---|---|---|---|---|---|---|
| 1 | Plan | Originator → product owner | idea, ticket, alert | `intent.md` | PO accepts / rejects | `/intent` | [01-plan](01-plan.md) |
| 2 | Design | Product owner (+ policy owners, tech lead) | accepted `intent.md` + policy skills | `spec.md` | PO accepts; concerns resolved | `/spec` | [02-design](02-design.md) |
| 3 | Build | Engineer (tech lead for high risk) | accepted `spec.md` | `plan.md`, code, PR | Engineer accepts plan | `/plan`, `/build` | [03-build](03-build.md) |
| 4 | Test | Engineer; platform eng. for evals | code | evidence, evals | CI + evals green | `/verify`, `/fix-bug`, `/eval-add` | [04-test](04-test.md) |
| 5 | Deploy | Tech lead, code owner, release manager | PR | review tally, release request | Code owner approves; release manager authorizes prod | `/review`, `/sweep-pr`, `/release` | [05-deploy](05-deploy.md) |
| 6 | Maintain | Service owner, on-call, security lead | metrics, alerts, scans | incident `intent.md`, `lessons.md`, eval | Service owner triages | `/incident`, `/lessons` | [06-maintain](06-maintain.md) |

## Where things live

```
changes/<YYYY-MM-DD-slug>/       one folder per change (the "intent home")
  intent.md                      Stage 1
  spec.md                        Stage 2
  plan.md                        Stage 3
  evidence/                      optional: screenshots, logs that don't belong in the PR body
```

Create a change folder with `/intent` (or `node scripts/new-change.mjs "<title>"`). Check where every change
stands with `/status`.

## A change, end to end

1. Anyone runs `/intent` and describes the problem in their own words. Claude asks analyst questions and writes
   `changes/<id>/intent.md`. They open a PR; the product owner merges (accept) or closes (reject).
2. On merge, CI (`spec-on-intent.yml`) or an engineer runs `/spec <id>`. Claude applies the policy skills,
   writes `spec.md` with **areas of concern first**, and opens a PR. The product owner resolves each concern
   with its policy owner, then merges.
3. The engineer runs `/plan <id>` in **plan mode**. Claude interviews them and proposes a plan; the engineer
   interrogates it ("what could this break?", "riskiest step?", "options not taken?"), accepts, and Claude
   commits `plan.md`.
4. `/build <id>`: Claude implements on a branch (or worktree), runs build/test/lint after each step, keeps
   `plan.md` in sync, runs the `verifier` subagent and opens a PR linking all three artifacts.
5. CI runs tests, evals and the AI review (`REVIEW.md`). `@claude` on a review comment makes Claude push a fix;
   `/sweep-pr` loops until green. The code owner approves and merges.
6. `/release` prepares a release request. Dev deploys freely, staging asks, production is blocked by the
   `release-gate` hook until a release manager's change ticket is present.
7. After release, `ops/bands.yaml` watches the metrics. A breach runs `/incident` (read-only diagnosis), whose
   output is a new incident `intent.md` — back to step 1. The fix ships with an eval (`/eval-add`) and a
   lesson (`/lessons`).

## Adoption order

Don't switch everything on at once. See [adoption-roadmap.md](adoption-roadmap.md) for the 12 plays in
dependency order and what "done" looks like for each.

## Other pages

- [roles.md](roles.md) — who owns what (RACI)
- [governance.md](governance.md) — gates, separation of duties, managed settings, audit
- [metrics.md](metrics.md) — leading and lagging indicators per play
- [prompts.md](prompts.md) — the prompt library behind every command
- [hooks.md](hooks.md) — what each hook enforces and how to extend it
- [mcp.md](mcp.md) — MCP connectors per stage (GitHub, Jira/Confluence, Azure DevOps, Figma, Playwright, Context7, Sentry, Slack)
- [ci.md](ci.md) — the GitHub workflows and the secrets they need
