# CLAUDE.md

## Project
Lunch Poll: a small web app where a team votes on where to eat lunch. Plain Node.js with no third-party dependencies. Code is planned under `src/` (server in `src/server.mjs`) with tests beside it as `*.test.js`. The SDLC loop config lives in `.claude/`, `changes/`, `evals/` and `ops/`.

## Commands
Exact commands live in `sdlc.config.json` → `commands`. Summary:
- Install: none (no dependencies)
- Build: `node --check src/server.mjs` — no output, exit 0
- Test: `node --test src/*.test.js` — all green, summary shows `# fail 0` (not `node --test src/`, which fails on Node 22+; bare `node --test` also picks up `scripts/test-lock.mjs`, which is not a test)
- Lint: `node --check src/poll.mjs` — no output, exit 0 (syntax check only; no linter without dependencies)
- Run: `node src/server.mjs`

## Verifying your work
Run build, test and lint before you report a task done, and paste their literal output.
Never skip, delete or weaken a failing test; if a test fails, fix the code, not the test.
For UI changes: screenshot, compare with the mock or spec, adjust (two or three rounds is normal).
Before saying "done", run the `verifier` subagent and include its report.

## How we work (the SDLC loop)
- Every change lives in `changes/<id>/`: `intent.md` → `spec.md` → `plan.md`. Read all three before touching code.
- Start non-trivial work in **plan mode**. Do not edit files until the plan is accepted and committed as `plan.md`.
- If the implementation departs from `plan.md`, update `plan.md` in the same commit.
- Bug fixes: failing test first, commit it, then fix the code without editing the test (`/fix-bug`).
- Agent work reaches `main` only through a PR. Never push to `main`, never approve a PR, never deploy to production.
- Commit messages reference the change id, e.g. `[2026-12-05-export-csv] add CSV writer`.

## Conventions
- Node.js (current LTS), ES modules (`import`), built-in modules only; tests use `node:test` and `node:assert`.
- No new dependencies without a spec that justifies it.
- Validate all request input at the boundary; return JSON errors with a status code, never stack traces.
- Do not log vote contents tied to a person (see the `security-policy` and `compliance-policy` skills).
- New code goes in `src/`; tests sit beside the code as `*.test.js`.

## Architecture
- `src/server.mjs`: HTTP server (`node:http`) exposing the poll API and serving the static page.
- Poll state is in memory unless a spec adds persistence.
- No external services. Jira + Confluence (via the `atlassian` connector) is the tracker; `sourceOfTruth` is `linked`.

## Things Claude gets wrong
- (none yet)
