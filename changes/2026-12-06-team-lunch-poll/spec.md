# Spec: Team lunch poll

Change id: 2026-12-06-team-lunch-poll
From: intent.md (commit 2dc620d, merged to main in 4494af8 via PR #1)
Status: draft            <!-- draft | accepted | rejected -->
Skills applied: security-policy, compliance-policy, brand-ux, secure-api-review

Sources: ticket LPD-1 "Lunch poll: let the team vote on where to eat" (https://nilesh2cool.atlassian.net/browse/LPD-1).
No Confluence page, Figma frame or third-party library is linked or used (Node built-ins only), so those connectors were not consulted.

## Areas of concern (resolve before Build)
| # | Concern | Policy / source | Options | Owner to resolve | Resolution |
|---|---|---|---|---|---|
| C1 | **Policies contradict the intent.** The intent says "no accounts or sign-in", but security rule 4 and secure-api-review rules 1–2 require authn/authz on every request. With no identity, "one vote per person" cannot be enforced and anyone with the link can vote or stuff the ballot, and a cross-site page could post votes. Compliance rule 5 (who, what, when) also cannot be met with no identity. | security-policy 3, 4; secure-api-review 1, 2, 6; intent Constraints | (a) Explicitly mark the poll endpoints unauthenticated and accept ballot-stuffing risk for a small trusted team. (b) Shared team passcode or secret link, read from the environment, no individual identity. (c) Revisit the "no sign-in" constraint. | security (`@nileshdhiman`) with product owner | **resolved 2026-12-06**: option (a). The endpoints are deliberately unauthenticated and the ballot-stuffing risk is accepted by the owner. Mitigations stay: R5 input validation, R12 headers, R13 global rate limit, no CORS. Decision by `@nileshdhiman`. |
| C2 | **Duplicate-vote control vs privacy.** Any way of recognising a repeat voter (cookie token, IP) links a vote to a person-like identifier. IP is PII under security rule 2. `CLAUDE.md` forbids logging vote contents tied to a person. | security-policy 2; compliance-policy 1, 2; CLAUDE.md Conventions | (a) No duplicate control. (b) Random per-browser token held in memory only, never logged, never stored with the chosen option in anything that is logged. (c) IP-based: **not recommended**, since IP is PII. | compliance (`@nileshdhiman`) | **resolved 2026-12-06**: option (a). No duplicate-vote control, so no token, cookie or IP is used or stored. The data inventory lists no personal data. Decision by `@nileshdhiman`. |
| C3 | **Audit vs privacy.** Security rule 10 wants security-relevant actions logged, while `CLAUDE.md` forbids logging who voted for what. | security-policy 10; CLAUDE.md | Log poll-level events only (poll created, options changed, poll reset) with a timestamp and a correlation id, and never a voter or their choice. The tally itself is the record of votes. | security (`@nileshdhiman`) | **resolved 2026-12-06**: option (b). Request log plus poll-level events, with no voter and no choice. Compliance rule 5 (attributable who/what/when) cannot be met without identity, and the owner accepts that limit, as with C1. Decision by `@nileshdhiman`. |
| C4 | **No design system to conform to.** `brand-ux` rule 1 points at a design system path that is still `CHANGE-ME`. | brand-ux 1 | (a) Plain semantic HTML with one small stylesheet using CSS custom properties as local tokens, to be replaced later. (b) Owner supplies a design system first. | brand-ux (`@nileshdhiman`) | **resolved 2026-12-06**: option (a). Plain semantic HTML and one stylesheet with CSS custom properties as local tokens. `brand-ux` rule 1 is recorded as a deviation: no design system exists yet, local tokens are used and will be replaced. Rules 2 to 8 still apply. Decision and sign-off by `@nileshdhiman`. |
| C5 | **Data retention and hosting not stated.** Votes live in memory only (no persistence in the intent), so they are lost on restart. Where the app runs, and so data residency, is not stated. | compliance-policy 2, 4 | Document that in-memory state is the whole data store and a restart is the deletion path. Hosting is an open question. | compliance (`@nileshdhiman`) | **resolved 2026-12-06**: option (c). The poll holds only option labels and vote counts, no personal data, in memory, and a restart is the deletion path. Hosting is undecided. The default is local or office use. Running anywhere else needs compliance sign-off, a region check, and a fresh look at C1 first. Decision by `@nileshdhiman`. |

Note: every policy owner is currently `@nileshdhiman`, who is also the author and product owner. Compliance rule 8 (separation of duties) cannot be met until another human exists. This is a known limit of the setup, not a spec decision.

## Summary
A small web page where a team of under 10 sees the lunch options, casts one vote, and sees live results, replacing the vote in chat.
It is a new app in `src/`, plain Node with no dependencies, with state in memory. Accounts, saved history, restaurant search and dietary filters are excluded.

## Requirements
- **R1** — The app serves a single page at `/` that shows the current lunch options and the current vote count for each.
- **R2** — A visitor can vote for exactly one listed option through `POST /api/votes` with body `{"optionId": "<id>"}`. The response is the updated results. There is no duplicate-vote control (C2): every accepted request counts, and a vote cannot be changed or withdrawn.
- **R3** — Everyone with the page open sees the vote standing update without reloading, within 5 seconds of a vote.
- **R4** — `GET /api/poll` returns the options, each option's vote count, and the total number of votes.
- **R5** — A vote for an unknown option, a malformed body, an unknown field, a non-JSON content type, or a body over 1 KiB is rejected with a JSON error and the right 4xx status, and changes no counts. An unknown route returns 404 and a wrong method on a known route returns 405, both as JSON errors. The server sends no CORS headers.
- **R6** — Every error response is JSON `{"error": {"code", "message"}, "correlationId"}`. No stack trace, file path or internal detail appears in any response.
- **R7** — Poll state is held in memory only. Restarting the server resets the poll. Nothing is written to disk.
- **R8** — The server never logs a vote, an option choice tied to a request, or any client IP address. Logs carry only timestamp, route, status and correlation id, plus the name of a poll-level event (for example "poll reset") if O2 or O3 create one. Never a voter or a choice (see C3).
- **R9** — The page works by keyboard only, shows visible focus, labels every control, keeps contrast of at least 4.5:1, does not rely on colour alone to show a result, respects reduced motion, and is usable at 320px width and 200% zoom.
- **R10** — The page has designed empty (no options yet), loading and error states, with plain-language copy that says what happened and what to do next.
- **R11** — The static server only serves a fixed allow-list of files (`/`, one script, one stylesheet), so no request path can reach another file.
- **R12** — Responses carry `Content-Type`, `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'self'`.
- **R13** — The vote endpoint limits the total rate of vote requests across all clients, counted in memory only (not logged, not persisted), and answers 429 with a JSON error when the limit is exceeded. The limit is global because no per-client key can be chosen until C2 is resolved. The number is set in `plan.md`.

Provisional: who edits options and the poll lifecycle are open questions (O2, O3). No requirement is written for them, to avoid inventing a product decision. Build cannot start until they are settled or explicitly deferred.

## Non-functional requirements
- Performance: handles a team of under 10 voting within the same minute; a vote and a results read each answer in under 100 ms on a laptop.
- Security & privacy: security rules 1 (no secrets), 2 (no PII in logs, R8), 3 (input validated at the boundary, R5), 4 (**concern C1**), 9 (generic errors with correlation id, R6), 10 (**concern C3**). secure-api-review rules 1, 2 (C1), 3 (R5), 4 (responses return only option id, label and count, never voter data), 5 (R8), 6 (R13), 7 (idempotency: not applicable, repeat votes are allowed by C2), 10 (tests for invalid input and for the unauthenticated decision). No new dependencies, so rule 7 is trivially met.
- Accessibility / UX: WCAG 2.2 AA (R9, R10). Sentence-case copy, buttons that name the option ("Vote for Thai Palace"), no concatenated strings.
- Observability (logs, metrics, alerts): request log line per call with correlation id and status only (R8). No metrics or alerts for a demo-sized app.
- Compliance: no personal data is collected by default (compliance rule 1). The data inventory lists no personal data (C2, C5): only option labels and vote counts, in memory, deleted by restart.

## Design
### Approach
Greenfield, so these are new files that match `CLAUDE.md` Architecture:
- `src/poll.mjs`: pure poll state with no I/O. Creates the poll, lists results, records one vote, validates `optionId`. Easy to unit test and the target of the lint command.
- `src/server.mjs`: `node:http` server. Routes `GET /`, `GET /api/poll`, `POST /api/votes`, plus the two static assets. Handles body size limit, content-type check, JSON errors, correlation ids, security headers and the rate limit.
- `src/public/index.html`, `src/public/app.js`, `src/public/style.css`: the page. The script refreshes results often enough to meet R3. Polling or server-sent events is a choice for `plan.md`.
- `src/poll.test.js`, `src/server.test.js`: `node:test` and `node:assert`, beside the code.

API contract (unauthenticated pending C1; unversioned, and a breaking change would get a new path):
- `GET /api/poll` → `200 {"options":[{"id","label","votes"}],"total":n}`
- `POST /api/votes` `{"optionId"}` → `200` same shape as above; `400` bad body or unknown option; `413` too large; `415` wrong content type; `429` rate limited.
No path or query parameter carries a resource id other than the body's `optionId`, which is checked against the in-memory option list (allow-list).

### UI / UX
One screen. A heading, a list of options each with a vote button and a count, and a results summary. States: loading, empty ("No lunch options yet. Ask whoever runs the poll to add some."), error ("We couldn't reach the poll. Check your connection and try again."), and a confirmation after voting ("Thanks, your vote is in."). No mock exists, so the first build is checked against R9 and R10 with the screenshot loop at 320px and 1280px. Styling uses local CSS custom properties as tokens (C4 deviation from `brand-ux` rule 1).

### Data & migrations
None. Single in-memory object, discarded on restart (R7).

### Rollout
Run locally with `node src/server.mjs`. No feature flag, since it is a new app. Rollback is stopping the process. Hosting is not decided (O5).

## Acceptance criteria
- [ ] AC1 (covers R1, R4) — Given the server is running, when a visitor opens `/`, then they see every option with its current count and a total.
- [ ] AC2 (covers R2) — Given an option exists, when a vote request for it is accepted, then its count rises by exactly 1 and the response shows the new counts. Repeat votes from the same browser are accepted too (C2).
- [ ] AC3 (covers R3) — Given two browsers are open, when one votes, then the other shows the new count within 5 seconds without reloading.
- [ ] AC4 (covers R5) — Given invalid input (unknown id, extra field, bad JSON, over 1 KiB, wrong content type), when it is posted, then the status is 4xx, the body is a JSON error, and no counts change.
- [ ] AC5 (covers R6) — Given any failure, when the response is read, then it contains no stack trace or file path and does include a correlation id.
- [ ] AC6 (covers R7) — Given votes exist, when the server restarts, then all counts are zero and no file was created.
- [ ] AC7 (covers R8) — Given a vote is cast, when the logs are read, then they hold no option choice and no IP address. `node scripts/check-policy.mjs` passes.
- [ ] AC8 (covers R9, R10) — Given the page at 320px and at 200% zoom, when it is used with keyboard only, then every control is reachable with visible focus, text contrast is at least 4.5:1, results are readable without colour, animation stops under reduced motion, and the empty, loading and error states each show their copy.
- [ ] AC9 (covers R11, R12) — Given requests for `/../CLAUDE.md` and `/src/server.mjs`, then both return 404, and every response includes the required headers.
- [ ] AC10 (covers R13) — Given more vote requests than the limit within the window, when the next vote is posted, then the status is 429 with a JSON error.
- [ ] AC11 (covers R5, R6) — Given an unknown route and a wrong method on `/api/votes`, then the statuses are 404 and 405 with JSON errors, and no CORS headers are present.
- [ ] AC12 (covers C1) — Given the C1 decision that the poll endpoints are unauthenticated, when a request arrives with no credentials, then it is served normally. A test records this decision explicitly so it is not an accident.

## Out of scope
Accounts and sign-in, saved history of past votes, restaurant search, menus and ordering, dietary filters (all from the intent). Also not in this spec: a persistent database, notifications, and multiple simultaneous polls.

## Open questions
- **O1** — RESOLVED by C2: repeat votes are allowed and a vote cannot be changed, because the app has no way to tell voters apart.
- **O2** — Who sets the list of lunch options: anyone on the team, or one person? With no sign-in, can the list be edited at all, and how is it seeded at first start?
- **O3** — When does a poll start and end (daily, per lunch, manual reset), and who may reset it?
- **O4** — What number counts as "most of the team votes", and where does the team size come from? Without sign-in there is no way to count turnout against a team size. With C2 option (a) only the total number of votes is available. No requirement covers the success signal until this is answered.
- **O5** — Where will this run, and who can reach it? Per C5 the default is local or office use. Any other host needs compliance sign-off and a fresh look at C1 first.
- **O6** — Should the page show who voted? This spec assumes no, because of C2 and `CLAUDE.md`. Confirm.

<!-- Product owner decision:
Decision: accepted | rejected
By: @handle   Date: YYYY-MM-DD
Policy sign-offs: security @.. / compliance @.. / brand-ux @..
-->
