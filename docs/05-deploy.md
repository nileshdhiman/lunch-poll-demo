# Stage 5 — Deploy: AI review, approval gates, CI/CD

**Owners:** tech lead (owns `REVIEW.md` and the human-review threshold), **code owner** (approves),
platform engineer (hooks, CI/CD), **release manager** (authorizes production).
**Gates:** branch protection requires code-owner approval; AI findings never approve or block alone.
Production requires a release authorization (change ticket / release-manager sign-off), enforced by a hook.
**Commands:** `/review [pr]`, `/sweep-pr [pr]`, `/release`

## Play: AI in the PR review loop
- Every PR is reviewed against `REVIEW.md`, `spec.md` and `plan.md` — by managed Claude Code Review (enabled by a
  Claude org Owner) or by `claude-code-action` in `.github/workflows/claude-review.yml`.
- Three passes (Bugs, Security, Compliance), "Important" reserved for behaviour breaks, data leaks and policy
  breaches, nits capped at 5, generated code and CI-enforced rules ignored, tally line at the end.
- `@claude <request>` on a review comment → Claude addresses it and pushes a fix (`claude.yml`).
- `/sweep-pr` sweeps unresolved comments and failing checks, fixes, pushes, repeats until the PR is green and
  waits only on code-owner approval.
- The tech lead rates a sample of findings monthly and tunes `REVIEW.md`.

## Play: hooks as approval gates
`PreToolUse` hooks return **allow / ask / deny** per environment (`sdlc.config.json → gates.environments`):
- **dev:** allow. **staging:** ask (the session user confirms).
- **production:** deny unless a release authorization is present: env `RELEASE_TICKET` matching the ticket
  pattern *and* an approval record `release/approvals/<ticket>.md` committed by the release manager. Even then the
  hook answers **ask**, so a human confirms in-session. When the approver is a different person than the session
  user, the hook checks the recorded approval — the session user cannot self-approve.
- Matches both shell deploys (`Bash`) and deploy MCP tools (`mcp__*__deploy|release|rollback`).
- Regulated orgs move this hook into **managed settings** with `allowManagedHooksOnly` so it can't be disabled
  locally. See [governance.md](governance.md).

## Play: CI/CD integration
- `claude -p` handles judgment steps in pipelines: build-failure triage (`ci.yml`, on failure → `triage.md`
  posted to the PR), changelog drafting, flaky-test summaries.
- Agents run sandboxed with short-lived, scoped tokens. Agent writes arrive **only as PRs**.
- Deploy and rollback are exposed through per-environment MCP servers so the release-gate hook can see them.

## Separation of duties (configure in GitHub)
Require code-owner review; give every path an owner (`.github/CODEOWNERS`); dismiss stale approvals on new
commits; disallow bypass; keep code-owner credentials away from agents (a bot approval can otherwise count).

## Metrics
- PR review — leading: time to first review, share of comments resolved without a human touching the branch;
  lagging: defects caught pre-merge vs escaped.
- Hooks — leading: wait time per gate (OpenTelemetry); lagging: gate violations reaching production.
- CI/CD — leading: share of pipeline failures triaged without paging a human; lagging: DORA metrics.
