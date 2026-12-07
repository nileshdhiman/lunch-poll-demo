# Spec: Let support export cancelled customers themselves

Change id: 2026-12-01-cancelled-customers-export
From: intent.md (2026-12-02, accepted)
Status: accepted
Skills applied: security-policy, compliance-policy, brand-ux, secure-api-review

## Areas of concern (resolve before Build)
| # | Concern | Policy / source | Options | Owner to resolve | Resolution |
|---|---|---|---|---|---|
| C1 | Export contains emails (PII); compliance rule 2 needs a retention period for exported files, intent asks for Excel download | compliance-policy 1, 2 | a) download, no server copy, audit log entry; b) emailed link expiring in 24 h | @compliance-owner | a), retention note shown on download. Resolved 2026-12-03 |
| C2 | Cancellation reason is free text and may contain PII typed by customers | security-policy 2; compliance-policy 1 | a) exclude; b) include for support leads only | @security-owner | a) exclude for now. Resolved 2026-12-03 |
| C3 | "Download as Excel": CSV opens in Excel but brand-ux 8 asks locale-aware dates | brand-ux 8 | ISO-8601 dates (unambiguous) | @brand-ux-owner | ISO-8601 accepted. Resolved 2026-12-03 |

## Summary
Add a "Cancelled customers" export to the admin console's Customers page. Support leads pick a month and
download a CSV of customers who cancelled in that month. Every export is audit-logged.

## Requirements
- **R1**: A user with the `support_lead` role can choose a calendar month and download a CSV of customers whose subscription was cancelled in that month.
- **R2**: Columns: customer id, name, email, plan, cancelled_at (ISO-8601 UTC). No cancellation reason (C2).
- **R3**: Users without `support_lead` get 403 from the export endpoint and do not see the button.
- **R4**: Each export writes an audit entry (who, month, row count, timestamp) without the exported data.
- **R5**: Exports of up to 50,000 rows complete in under 10 s.

## Non-functional requirements
- Performance: R5; streamed response, no full in-memory build.
- Security & privacy: authz check per request (secure-api-review 2); no row data in logs (security-policy 2); no server-side copy (C1).
- Accessibility / UX: button label "Export cancelled customers"; month picker keyboard accessible; empty state "No cancellations in <month>".
- Observability: count and duration metrics on the endpoint.

## Design
### Approach
New endpoint `GET /admin/exports/cancelled-customers?month=YYYY-MM` in the admin API, streaming CSV. The query uses
the existing `subscriptions.cancelled_at` index. The UI adds a button + month picker on the Customers page.

### UI / UX
Button opens a small dialog with a month picker (default: last month) and the retention note:
"This file contains personal data. Delete it when the survey is sent."

### Data & migrations
None.

### Rollout
Behind feature flag `support_cancelled_export`, on for support leads after QA. Rollback = flag off.

## Acceptance criteria
- [x] AC1 (R1, R2): given a support lead and cancellations in Nov 2026, when they export Nov 2026, then the CSV has exactly those customers with the R2 columns.
- [x] AC2 (R3): given a user without the role, when they call the endpoint, then 403 and no audit entry.
- [x] AC3 (R4): after any successful export, one audit entry exists with row count and no customer data.
- [x] AC4 (R5): 50k-row fixture exports in < 10 s in CI.

## Out of scope
Survey sending; paused customers; scheduled/automatic exports.

## Open questions
None remaining.

<!-- Product owner decision:
Decision: accepted
By: @product-owner   Date: 2026-12-03
Policy sign-offs: security @security-owner / compliance @compliance-owner / brand-ux @brand-ux-owner
-->
