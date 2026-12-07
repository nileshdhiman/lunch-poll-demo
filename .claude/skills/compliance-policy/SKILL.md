---
name: compliance-policy
description: Organisation compliance and data-governance rules (data retention, consent, data residency, audit trail, licensing, accessibility law). Use when writing a spec or plan for anything that stores, moves, exports or deletes user data, adds a third-party service or dependency, or changes user-facing legal text; and in the Compliance pass of reviews.
---

# Compliance policy

Policy owner: `sdlc.config.json → owners.policyOwners.compliance`. Replace the generic rules below with your
organisation's real obligations (GDPR, CCPA, HIPAA, SOC 2, PCI-DSS, …) — `/sdlc-setup` lists them for confirmation.

## Rules
1. **Data inventory** — any new personal-data field is listed in the spec with purpose, legal basis and retention period.
2. **Retention & deletion** — personal data has a deletion path; user deletion requests must reach the new field/store.
3. **Consent** — processing that needs consent checks it before running; consent changes are honoured immediately.
4. **Residency** — data stays in approved regions; new third-party processors need compliance sign-off (Area of concern).
5. **Audit trail** — changes to data, permissions and configuration are attributable (who, what, when). The SDLC's
   own artifacts (intent → spec → plan → PR → release request) are part of this trail: keep them linked by change id.
6. **Licensing** — new dependencies must have an approved licence (e.g. MIT, Apache-2.0, BSD); copyleft needs sign-off.
7. **Accessibility** — user-facing changes meet WCAG 2.2 AA (see `brand-ux`).
8. **Separation of duties** — the author of a change never approves it; production releases need release-manager authorization.

## In a spec
Every rule the change touches goes under Non-functional; anything unresolved becomes an Area of concern owned by
the compliance policy owner.
