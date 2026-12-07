# Plan: Let support export cancelled customers themselves (from intent.md 2026-12-01)

Change id: 2026-12-01-cancelled-customers-export
Spec: spec.md (accepted 2026-12-03)
Status: implemented
Engineer: @engineer

## Files that change
| File | Change | Requirement |
|---|---|---|
| `src/api/admin/exports.ts` | add: streaming CSV endpoint with role check and audit write | R1–R5 |
| `src/api/admin/routes.ts` | modify: register route behind `support_cancelled_export` flag | R1 |
| `src/db/queries/subscriptions.ts` | add: `cancelledInMonth(month)` cursor query | R1, R5 |
| `src/audit/events.ts` | add: `CUSTOMER_EXPORT` event type (no payload data) | R4 |
| `web/src/pages/customers/ExportDialog.tsx` | add: month picker dialog + retention note | R1, C1 |
| `web/src/pages/customers/CustomersPage.tsx` | modify: button visible only for `support_lead` | R3 |
| `src/api/admin/exports.test.ts` | add: AC1–AC4 tests | R1–R5 |
| `web/src/pages/customers/ExportDialog.test.tsx` | add: render, keyboard, empty state | R1 |

## Order of work
1. Query `cancelledInMonth` with cursor + index check (R1, R5).
2. Endpoint: authz → stream rows → audit entry on completion (R1–R4). Tests AC1–AC3 first.
3. 50k-row performance fixture and test AC4 (R5).
4. UI dialog and button (R1, R3); screenshot loop against the spec's UX section.
5. Register route behind the flag; flag off by default.

## Risks
| Risk | Spec concern | Likelihood / impact | Mitigation |
|---|---|---|---|
| Logging middleware logs response bodies → PII in logs | C1, security-policy 2 | medium / high | Exclude route from body logging; check-policy + test asserting logs contain no emails |
| Large month export blocks DB | n/a | low / medium | Cursor query on indexed column, read replica |
| Role check only in UI | n/a | low / high | AC2 tests the API directly |

Riskiest step: 2, because the generic request logger would capture the CSV body unless excluded.

## Options not taken
- Async export emailed as a link: more moving parts, compliance preferred direct download (C1).
- Reuse the generic "export table" feature: it has no per-role check and buffers in memory.

## Proof
| Requirement | Proof (test name / command / screenshot) |
|---|---|
| R1, R2 | `exports.test.ts › exports cancelled customers for the month with R2 columns` |
| R3 | `exports.test.ts › returns 403 without support_lead`; `CustomersPage` snapshot without role |
| R4 | `exports.test.ts › writes one audit entry without customer data` |
| R5 | `exports.test.ts › 50k rows under 10s` |
| C1 | `node scripts/check-policy.mjs` PASS; `exports.test.ts › never logs row data` |

Commands to run before "done": build, test, lint, then the verifier subagent.

## Departures from this plan
- Step 2: also added `src/http/logging.ts` to the body-logging exclusion list (riskiest step mitigation needed a code change, not just config). Recorded in commit `[2026-12-01-cancelled-customers-export] exclude export route from body logging`.

<!-- Engineer acceptance:
Accepted by: @engineer   Date: 2026-12-04
-->
