# Plan: Team lunch poll (from intent.md 2026-12-06)

Change id: 2026-12-06-team-lunch-poll
Spec: spec.md (ca76635, merged to main via PR #2)
Status: implemented      <!-- draft | accepted | implemented -->
Engineer: @nileshdhiman

## Context
The team picks lunch in chat and it is chaos (LPD-1). The spec (all of C1–C5 and O1–O6 resolved) asks for a small web page where a team of under 10 sees fixed lunch options, votes, and sees live totals. It also has a confirmed "Reset poll" button. The repo has no code yet, so this is a greenfield build in `src/`: plain Node, built-ins only, state in memory, no sign-in.

Decisions settled in planning: the page polls every 3 seconds (no server-sent events), the server binds `127.0.0.1` by default with `HOST` to share it, and the starting options are placeholders "Option 1" to "Option 4".

## Files that change
| File | Change | Requirement |
|---|---|---|
| `src/poll.mjs` | add: pure poll state. `parseOptions(raw)` validates the options file, then `createPoll(labels)` gives `results()`, `vote(optionId)`, `reset()`. Ids are `opt-1`, `opt-2`, … by position. | R2, R4, R7, R14, R15 |
| `src/options.json` | add: `{"options": ["Option 1", "Option 2", "Option 3", "Option 4"]}`. The owner edits it and restarts to change the list. | R14 |
| `src/server.mjs` | add: `createApp({ options, rateLimit })` returns a `node:http` server. It owns routing, body parsing, JSON errors, correlation ids, headers, global rate limit, request log, and static allow-list. It starts listening only when run directly (`PORT` default 3000, `HOST` default 127.0.0.1). | R2, R4–R8, R11–R15 |
| `src/public/index.html` | add: the page: options list, vote buttons, total, "Reset poll" button with `<dialog>` confirmation, status region. | R1, R9, R10, R16 |
| `src/public/app.js` | add: fetch and render results, refresh every 3 s, vote, reset, error and empty states. No inline script. | R1, R3, R10, R16 |
| `src/public/style.css` | add: local CSS custom-property tokens, 320px layout, visible focus, `prefers-reduced-motion`. No inline styles anywhere (CSP). | R9, C4 |
| `src/poll.test.js` | add: unit tests for the poll module | R2, R4, R7, R14, R15 |
| `src/server.test.js` | add: server tests on a random port using `node:test` and global `fetch` | R2, R4–R8, R11–R13, R15 |
| `changes/2026-12-06-team-lunch-poll/plan.md` | add: this plan | — |
| `changes/2026-12-06-team-lunch-poll/evidence/` | add (departure 3): screenshots, `browser-checks.mjs` and its literal output `browser-checks.txt` | R3, R9, R10, R16 |

No existing file is modified. `sdlc.config.json` already points build at `src/server.mjs` and lint at `src/poll.mjs`, so both must exist.

## Order of work
1. **`src/poll.mjs` and `src/poll.test.js`, tests first.** Options validation (array of 2–10 unique, non-empty strings, ≤60 characters each), vote, unknown id, reset, total. (R2, R4, R7, R14, R15)
2. **`src/options.json`.** (R14)
3. **Server skeleton:** `createApp`, route table with 404 and 405, JSON error shape with correlation id, security headers (`nosniff`, `Content-Security-Policy: default-src 'self'`, no CORS), static allow-list for `/`, `/app.js`, `/style.css` only. Tests first. (R5, R6, R11, R12)
4. **Vote and reset routes:** body read capped at 1 KiB (413), content type `application/json` required for votes (415), body must be exactly `{optionId: string}` (400 otherwise), reset requires an empty body, global fixed-window rate limit on both POST routes (429), request log lines, "poll reset" event line. Tests first. (R2, R5, R6, R8, R13, R15)
5. **Startup:** read and validate `options.json` with `readFileSync` and `JSON.parse`, exit with a clear console message if invalid. (R14)
6. **The page:** HTML, CSS, JS. Bars use `<meter>` or `<progress>` with text counts, so there is no inline style and no information by colour alone. (R1, R3, R9, R10, R16)
7. **Screenshot loop** with the Playwright connector at 320px and 1280px, plus keyboard-only and 200% zoom checks; two or three rounds. Save to `changes/2026-12-06-team-lunch-poll/evidence/`. (R9, R10, R16)
8. **Checks:** build, test, lint, `node scripts/check-policy.mjs`, `node scripts/doctor.mjs`; run the `verifier` subagent; open the PR.

## Risks
| Risk | Spec concern | Likelihood / impact | Mitigation |
|---|---|---|---|
| CSP `default-src 'self'` silently blocks inline script or style, so the page looks broken. | R12 | Medium / High | No inline script or style attributes. A server test asserts the page contains none, and the screenshot loop catches it. |
| Logging leaks vote data or a client address. | C2, C3, R8 | Low / High | One log helper that takes only method, route, status and correlation id. Never pass `req.body` or an address to it (also trips `check-policy.mjs`). A test captures stdout during a vote and asserts the option label is absent. |
| One person spamming votes uses up the global rate limit and blocks everyone. | C1 (accepted) | Medium / Medium | Accepted by the owner. The limit is 60 POSTs per minute, set in one constant. GET polling is not limited. |
| Anyone can reset the poll. | C1, O3 (accepted) | Medium / Medium | Accepted. The confirm dialog prevents accidents, and the reset is logged as an event. |
| Behaviour differs between local Node 24 and CI Node 20. | — | Low / Medium | No JSON import attributes, no recent-only APIs. CI runs the same tests on Node 20. |
| Path traversal through the static route. | R11 | Low / High | Fixed allow-list map, no path joining from the request. Tests request `/../CLAUDE.md` and `/src/server.mjs`. |

Riskiest step: **4, the vote and reset routes.** They take untrusted input, enforce the size, type and schema limits, and are where logging could leak. They get the most tests and are written test-first.

## Options not taken
- **Server-sent events:** more connection handling for no benefit at this size. Polling meets R3.
- **Per-browser token, cookie or IP for duplicate votes:** rejected in C2.
- **Passcode or auth on reset:** rejected in O3 and C1.
- **Persistence (file or database):** out of scope; R7 says nothing is written to disk.
- **A web framework or any dependency:** `CLAUDE.md` forbids it without a spec that justifies it.
- **Bind `0.0.0.0` by default:** exposes the app on any network the machine joins. `HOST=0.0.0.0` is an explicit opt-in.
- **Option ids from labels (slugs):** collisions and renames add edge cases. Ids by position are enough, since state resets on restart.

## Proof
| Requirement | Proof (test name / command / screenshot) |
|---|---|
| R1 | `server.test.js` "GET / serves the page"; screenshot 1280px |
| R2 | `poll.test.js` "vote increments exactly one option"; `server.test.js` "POST /api/votes returns updated results", "repeat votes all count" |
| R3 | Two-browser check with Playwright: vote in one, see the count in the other within 5 s |
| R4 | `server.test.js` "GET /api/poll returns options, counts and total" |
| R5 | `server.test.js` tests for unknown id, extra field, bad JSON, over 1 KiB (413), wrong content type (415), unknown route (404), wrong method (405), and no CORS headers |
| R6 | `server.test.js` "errors are JSON with correlationId and no stack or path" |
| R7 | `poll.test.js` "new poll starts at zero"; `server.test.js` "no file created" (temp directory check) |
| R8 | `server.test.js` "vote is not logged" (captured stdout has no label and no address); `node scripts/check-policy.mjs` |
| R9 | Screenshots at 320px and 200% zoom, keyboard-only walkthrough, contrast check in `evidence/` |
| R10 | Screenshots of empty, loading and error states |
| R11 | `server.test.js` "static allow-list", requesting `/../CLAUDE.md` and `/src/server.mjs` returns 404 |
| R12 | `server.test.js` "security headers on every response" and "page has no inline script or style" |
| R13 | `server.test.js` "429 after the limit" (limit injected through `createApp`) |
| R14 | `poll.test.js` "parseOptions rejects bad input"; `server.test.js` "no add/edit/remove option route"; startup check with a broken file exits non-zero |
| R15 | `poll.test.js` "reset zeroes counts"; `server.test.js` "reset works unauthenticated, logs the event, rejects bad method and body" |
| R16 | Screenshot of the confirm dialog; Playwright check that "Keep votes" and dismissing change nothing |

Spec acceptance criteria AC1–AC16 map onto the rows above; AC12 is the explicit "unauthenticated is intended" test.

Commands to run before "done" (from `sdlc.config.json`):
- `node --check src/server.mjs`
- `node --test src/*.test.js` (summary must show `# fail 0`; see departure 6)
- `node --check src/poll.mjs`
- `node scripts/check-policy.mjs`
- `node scripts/doctor.mjs`
- the `verifier` subagent

## Verification (end to end)
Start the server with `node src/server.mjs`, open `http://127.0.0.1:3000`, vote, watch the total change in a second tab within 5 seconds, then reset through the confirm dialog. Then stop and restart the server and confirm all counts are zero.

## Departures from this plan
1. **`GET /favicon.ico` returns an empty 204** (`src/server.mjs`, test in `src/server.test.js`). Not in the plan. Browsers always ask for it and a 404 showed up as a console error. It serves no file, so the fixed allow-list in R11 still holds.
2. **`OPTIONS_FILE` environment variable** overrides the options file path (`src/server.mjs`). Not in the plan. The startup tests need a broken file without touching the real `src/options.json`. The default is unchanged.
3. **Browser checks use Chrome over the DevTools Protocol, not the Playwright connector.** The Playwright tools were not available in this session. `evidence/browser-checks.mjs` does the planned work: screenshots at 320px, 640px (the same layout as 200% zoom) and 1280px, a keyboard-only walkthrough, the reset dialog paths (Keep votes, Escape, Reset votes), the loading, empty and error states, the two-tab live update (R3) and the contrast ratios of the local tokens. Its output is in `evidence/browser-checks.txt`.
4. **Extra tests beyond the Proof table:** the page copy and states test, the `HOST`/`PORT` default-binding test, the rate-limit window expiry test, the chunked-body 413 test and `loadOptionsFile` tests.
5. **R7 "no file created"** is checked by comparing directory listings of `src/` and the repo root before and after voting and resetting, instead of a temp directory.
6. **The test command changed from `node --test src/` to `node --test src/*.test.js`** in `sdlc.config.json` (protected file, changed with the owner's approval) and in the `CLAUDE.md` Commands line. On Node 22 and later, `node --test src/` treats `src/` as a module path and fails ("Cannot find module"), so it can never show `# fail 0` on current Node. The form with `src/*.test.js` works on Node 20 (the shell expands it on Linux CI) and on Node 24 (Node expands it itself). Same 32 tests, no test skipped or weakened.
7. **Post-merge fix: long option names (R9).** A Playwright UI run after PR #3 merged found that a 60-character option name with no spaces made the page 733px wide on a 320px screen. A failing check was added to `evidence/browser-checks.mjs` first, then `src/public/style.css` was fixed (`grid-template-columns: minmax(0, 1fr)` on the options list and `overflow-wrap: anywhere` on buttons). Screenshot: `evidence/13-long-labels-320.png`. The browser script now has 29 checks.

<!-- Engineer acceptance:
Accepted by: @nileshdhiman   Date: 2026-12-06
-->
