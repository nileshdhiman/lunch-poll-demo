---
name: security-policy
description: Organisation security policy for design, code and review. Use when writing a spec, planning or implementing anything that touches authentication, authorization, user data, PII, secrets, external input, file/network access, dependencies or logging, and in the Security pass of every review.
---

# Security policy

Policy owner: see `sdlc.config.json → owners.policyOwners.security`. Changes to this skill need their sign-off.
This skill is **advisory**; the rules marked ⚙ are also enforced by a hook or CI check.

## Rules
1. **Secrets** ⚙ — never in code, config committed to git, logs, test fixtures or prompts. Read them from the
   environment or the secret manager. (`secrets-guard` hook; CI secret scan.)
2. **PII never reaches logs or error messages** ⚙ — fields tagged PII (email, phone, name, address, government
   id, payment data, IP, precise location) are masked or omitted. (`scripts/check-policy.mjs`.)
3. **Validate all external input** at the boundary (type, length, format, allow-list); reject, don't sanitize-and-continue.
4. **Authorization on every request** — check the caller may act on *this* resource (no IDOR); deny by default.
5. **Parameterized queries only**; no string-built SQL, shell commands or file paths from user input.
6. **Least privilege** for service accounts, tokens and CI jobs; short-lived credentials.
7. **Dependencies** — no new dependency without checking maintenance status and known vulnerabilities; pin versions.
8. **Crypto** — use the platform's vetted libraries; no custom crypto; TLS everywhere; hash passwords with a slow KDF.
9. **Errors** — users see a generic message and a correlation id; details go to logs (without PII).
10. **Audit** — security-relevant actions (login, permission change, data export, admin action) are logged with who/what/when.

## In a spec
List every rule the change touches under Non-functional → Security & privacy. Any rule the intent can't satisfy
becomes an **Area of concern** owned by the security policy owner.

## Required action
When you change code, run `node scripts/check-policy.mjs` and include its output in your summary.
