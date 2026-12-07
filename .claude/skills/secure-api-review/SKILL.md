---
name: secure-api-review
description: Checklist for designing, implementing or reviewing an HTTP/RPC API endpoint. Use whenever a change adds or modifies an endpoint, handler, route, controller, GraphQL resolver, webhook or public SDK method.
---

# Secure API review

## Rules
1. **Authn** — the endpoint states who may call it; unauthenticated endpoints are explicitly marked and justified.
2. **Authz** — object-level checks on every resource id in path, query or body.
3. **Input schema** — request bodies are validated against a schema; unknown fields rejected; sizes bounded.
4. **Output** — responses return only the fields the caller needs; no internal ids, stack traces or PII beyond purpose.
5. **No PII in logs** — request/response bodies are never logged whole; log ids and outcomes only. ⚙ `scripts/check-policy.mjs`
6. **Rate limiting & pagination** on list and expensive endpoints.
7. **Idempotency** for create/payment-like operations (idempotency key or natural key).
8. **Versioning** — breaking changes get a new version; deprecations are announced in the changelog.
9. **Webhooks** — verify signatures and timestamps; reject replays.
10. **Tests** — at least one test for unauthorized access and one for invalid input per endpoint.

## Required action
Run `node scripts/check-policy.mjs` and include its output in your summary. In a review, cite the rule number for each finding.
