# Stage 6 — Maintain: close the loop

**Owners:** service owner / platform engineer (bands, triage), on-call engineer, product owner (product-facing
findings), security lead (scheduled scans).
**Output:** an incident `intent.md` that re-enters Stage 1; an eval; a `lessons.md` entry.
**Gates:** tiers are enforced from version-controlled config; agents may only open a PR into the review gate or
run a **pre-approved runbook**; the service owner triages every finding.
**Commands:** `/incident <alert|ticket|description>`, `/lessons <id>`, `/eval-add <id>`

## Play: closing the loop on metrics
1. **Pick one metric** with a stable rolling baseline: CI test-failure rate, post-deploy 5xx rate, PR cycle time.
2. **Deterministic detection, no model:** `ops/detect.mjs` reads 30 days of hourly readings (JSON on stdin,
   oldest first), computes mean and σ, applies Western Electric rules (4 of the last 5 above 1σ; 8 in a row above
   the mean → treated as 2σ; any point beyond 2σ / 3σ) and prints the worst tier hit. Unit-tested (`ops/detect.test.mjs`).
3. **Tiers** in `ops/bands.yaml`:
   - **1σ** — log only.
   - **2σ** — Claude diagnoses **read-only** (`Read,Grep,Glob,Bash(gh run view *)`).
   - **3σ** — Claude may *propose*: a PR into the review gate, or a pre-approved runbook (e.g. `runbook:rollback-deploy`).
4. **Trigger:** `.github/workflows/maintain-bands.yml` (hourly), a monitoring webhook, or cron. Claude runs stateless.
5. **Output:** `/incident` writes `changes/<id>/intent.md` from `templates/incident-intent.md`
   (anomaly + evidence, diagnosis, action already taken, proposed outcome) and opens a PR.
6. **Triage:** service owner / on-call (product owner if product-facing): fix now, schedule, or dismiss (reason
   required). Dismissals tune the bands.
7. **After the fix ships:** `/eval-add` for the incident class, `/lessons` for the post-mortem.

Examples: CI failures at 3σ → PR quarantining a flaky test or reverting; post-deploy 5xx at 3σ with a deploy in
the window → rollback runbook; PR cycle-time drift → report for leadership.

## Play: recurring codebase scans
Claude Security (Enterprise) or a scheduled `claude -p` security pass: validated findings with confidence,
dismissals need a reason, bounded fixes go through the PR gate, bigger items become an `intent.md`.

## Play: Claude in the on-call channel
Claude as a member of the incident channel (Claude in Slack) under its own identity, reading/writing via MCP,
writing the post-mortem to `lessons.md`, which future investigations read.

## Metrics
- Leading: band breach → `intent.md` in the triage queue (vs old incident → post-mortem time).
- Lagging: share of findings turned into merged fixes; repeat incidents of the same class.
- Scans — leading: share of repos on a schedule; lagging: scan-found vs externally-reported vulnerabilities.
