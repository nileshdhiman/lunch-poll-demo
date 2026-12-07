# Intent (incident): <short title>

Author: claude (via /incident) — reviewed by @handle
Date: <YYYY-MM-DD HH:MM UTC>
Status: draft            <!-- draft | accepted (fix now) | scheduled | dismissed -->
Change id: <YYYY-MM-DD-inc-slug>
Source: <incident ID | band-breach <metric> tier <1σ/2σ/3σ> | alert <name>>
Severity: <SEV1-4>

<!-- Same shape as a Stage 1 intent, so the finding re-enters the loop at Plan. -->

## Problem (anomaly and evidence)
What was observed, when, and how big. Paste literal evidence: metric readings, log lines, run URLs, commit SHAs.

## Diagnosis
Most likely cause, confidence (high / medium / low), and what was ruled out.

## Action already taken
Pre-approved runbook steps executed (e.g. `runbook:rollback-deploy`), PRs opened, or "none — read-only diagnosis".

## Proposed outcome
What fixed looks like, and the signal that proves it (metric back inside band, error gone).

## Affected users and systems

## Constraints

## Open questions

## Follow-ups
- [ ] Eval added for this incident class (`/eval-add`)
- [ ] Lesson recorded in `lessons.md` (`/lessons`)
- [ ] Band tuned if this was noise

<!-- Triage decision (service owner / on-call; product owner if product-facing):
Decision: fix now | schedule | dismiss (reason required)
By: @handle   Date:
-->
