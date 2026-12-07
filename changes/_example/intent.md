# Intent: Let support export cancelled customers themselves

Author: Priya (Support lead)
Date: 2026-12-01
Status: accepted
Change id: 2026-12-01-cancelled-customers-export
Source: ticket SUP-482
Tracker: SUP-482

## Problem
Every month the support team needs a list of customers who cancelled, to send a win-back survey. There is no
way to get it ourselves, so we ask an engineer, who runs a query by hand. It takes 2–3 days to come back and
the engineers say it interrupts their work. Last quarter we missed one month entirely.

## Proposed outcome
A support lead can download the list of customers who cancelled in a chosen month, whenever they need it, in a
file they can open in Excel. Success: no more engineer requests for this list (zero SUP tickets of this type
for two months).

## Affected users and systems
- Users / roles: support leads (about 6 people); engineers stop receiving the request.
- Systems, services, data: the admin console; customer and subscription data (names, emails, cancellation date and reason).

## Constraints
- Only support leads should be able to get the list: it contains personal data.
- Needed before the January survey (first week of January).

## Out of scope
- Sending the survey itself.
- Customers who paused rather than cancelled.

## Open questions
- Do we need the cancellation reason in the file? (Priya: nice to have.)
- How long may a downloaded file be kept? (Ask compliance.)

<!-- Product owner decision:
Decision: accepted
By: @product-owner   Date: 2026-12-02
Notes: Good scope. Reason column only if compliance agrees.
-->
