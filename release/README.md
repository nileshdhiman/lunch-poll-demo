# release/

- `requests/<version>.md`: release requests prepared by Claude with `/release` (from `templates/release-request.md`).
- `approvals/<TICKET>.md`: **written and committed by the release manager only** (CODEOWNERS enforces review).
  The `release-gate` hook allows a production deploy only when `RELEASE_TICKET=<TICKET>` is set, this file exists,
  is committed, contains an `Authorized by:` line, and was not committed by the session user. Even then it asks
  for in-session confirmation.

Approval file format:

```markdown
# Release approval: CHG-1234
Release: v1.8.0 (release/requests/v1.8.0.md)
Authorized by: @release-manager
Date: 2026-12-05
Conditions: deploy between 09:00 and 15:00 UTC; rollback runbook on standby.
```

In CI, also protect the GitHub `production` environment with the release manager as required reviewer, so the
gate holds even outside Claude Code sessions.
