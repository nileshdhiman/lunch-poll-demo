# Runbook: rollback-deploy (pre-approved)

**Pre-approved for:** `post_deploy_5xx_rate` at 3σ **with a deploy inside the breach window**.
**Owner:** service owner. Changes to this runbook need their approval (CODEOWNERS).

## Preconditions (all must hold, Claude checks and pastes evidence)
1. The newest reading is at 3σ per `node ops/detect.mjs post_deploy_5xx_rate`.
2. A production deploy finished within 2 hours before the breach started (`gh run list --workflow deploy.yml`).
3. The previous release is known and was healthy for ≥ 24 h.

## Action
`gh workflow run rollback.yml -f environment=production -f to=<previous-release-tag>`
(The rollback workflow itself runs in the protected `production` GitHub environment; this runbook is the only
pre-approved path, and it can only move *back* to a previously released tag.)

## After
- Post the run URL and the metric readings in the incident `intent.md` under "Action already taken".
- Page the service owner. The fix-forward goes through the normal loop.
