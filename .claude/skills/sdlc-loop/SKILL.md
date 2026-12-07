---
name: sdlc-loop
description: Reference for this repo's AI-native SDLC loop. Load whenever working with changes/<id>/ (intent.md, spec.md, plan.md), REVIEW.md, lessons.md, evals, ops/bands.yaml, release requests or sdlc.config.json, or when asked how the loop, its artifacts, gates or roles work.
---

# The loop in this repo

`Plan → Design → Build → Test → Deploy → Maintain → (back to Plan)`. The agent acts up to the production gate and
does not pass it. Each stage ends with a committed artifact; the next starts by reading it.

| Stage | Command | Artifact | Gate (human) |
|---|---|---|---|
| 1 Plan | `/intent` | `changes/<id>/intent.md` | Product owner merges (accept) or closes (reject) |
| 2 Design | `/spec <id>` | `changes/<id>/spec.md` | Product owner accepts; every concern resolved with its policy owner |
| 3 Build | `/plan <id>` (plan mode), `/build <id>` | `plan.md`, code, PR | Engineer accepts the plan |
| 4 Test | `/verify`, `/fix-bug`, `/eval-add` | evidence, `evals/cases/*.json` | CI + evals green |
| 5 Deploy | `/review`, `/sweep-pr`, `/release` | review tally, `release/requests/*.md` | Code owner approves PR; release manager authorizes prod |
| 6 Maintain | `/incident`, `/lessons` | incident `intent.md`, `lessons.md` | Service owner triages |

## Rules that always apply
1. Change ids are `YYYY-MM-DD-slug` (incidents `YYYY-MM-DD-inc-slug`). Create folders with `node scripts/new-change.mjs`.
2. Artifact headers carry `Status:`; valid values: intent `draft|accepted|rejected|superseded`, spec
   `draft|accepted|rejected`, plan `draft|accepted|implemented`, incident `draft|accepted|scheduled|dismissed`.
3. Never start a stage whose input artifact isn't accepted. Say what's missing instead.
4. Commit messages start with `[<change-id>]`. Branches: `intent/<id>`, `spec/<id>`, `change/<id>`, `fix/<slug>`, `incident/<id>`.
5. Departures from `plan.md` are recorded in it in the same commit as the code.
6. Proof is literal tool output. Requirements are cited by R-number, concerns by C-number.
7. The agent never pushes to main, force-pushes, approves, merges, or deploys to production (hooks enforce this).
8. Templates live in `templates/`; config in `sdlc.config.json`; owners in `sdlc.config.json → owners`.
9. Tracker: follow the `tracker-sync` skill (connector per `tracker.type`, see `docs/mcp.md`) and obey `tracker.sourceOfTruth` — `repo` (markdown wins), `tracker` (ticket wins, write back via MCP),
   `linked` (ticket id in artifact header, commit SHA posted to the ticket).

Full docs: `docs/00-overview.md` and one page per stage in `docs/`.
