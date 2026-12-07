# Release request: <version / change ids>

Prepared by: claude (via /release) for @handle
Date: <YYYY-MM-DD>
Environment: production
Change ticket: <CHG-123>   <!-- required: the release manager's authorization reference -->

## Changes included
| Change id | PR | Merged commit | Code owner approval |
|---|---|---|---|

## Evidence
- CI on the release commit: <run URL> — green
- Eval suite: <pass rate> (<run URL>)
- Staging deploy: <run URL / timestamp> — healthy for <duration>

## Risk and rollback
- Risk summary:
- Rollback: `runbook:rollback-deploy` (pre-approved) / steps:
- Watch after deploy: metrics and bands in `ops/bands.yaml`

## Authorization
<!-- Filled by the release manager, never by Claude. -->
Authorized by: @release-manager   Date:   Ticket:
