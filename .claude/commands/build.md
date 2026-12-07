---
description: "Stage 3 Build: implement an accepted plan.md with a self-verifying loop, keep plan.md in sync, verify, open the PR"
argument-hint: "<change-id>"
---

Implement change `$ARGUMENTS`.

1. Read `changes/$ARGUMENTS/intent.md`, `spec.md` and `plan.md`. `plan.md` must be accepted; if it isn't, stop
   and point to `/plan $ARGUMENTS`. Work on branch `change/$ARGUMENTS` (create it if needed; never on main).
2. Follow **Order of work** step by step. After each step run the build, test and lint commands from
   `sdlc.config.json → commands` and fix what breaks before moving on. For UI steps use the screenshot loop
   (implement → screenshot → compare to mock/spec → adjust) with the **Playwright** connector against the local app,
   comparing with the **Figma** frame when the spec links one. Before using a library API you're unsure of, look up
   the current version's docs with **Context7**.
3. Write the tests named in **Proof**. Never skip, delete or weaken a failing test; fix the code.
4. If you must depart from the plan (a file not listed, a different approach, a dropped step), record it under
   **Departures from this plan** and update the affected sections **in the same commit** as the code.
5. Commit in small steps with messages `[$ARGUMENTS] <what>`.
6. When all steps are done:
   - run build, test and lint one final time and keep the literal output;
   - run `node scripts/check-policy.mjs` and keep its output;
   - run the `verifier` subagent (fresh context) and the `code-simplifier` subagent; re-run tests after simplification;
   - set plan.md Status to `implemented`.
7. Ask before pushing. Push and open a PR from `.github/pull_request_template.md`: link intent/spec/plan, list
   requirements → proof, paste the evidence (trimmed to the relevant lines) and the verifier report, and list
   departures from the plan. Use the GitHub (or Azure DevOps) connector or `gh` to open it, and link it on the ticket
   per `tracker-sync`. The code owner approves; you never approve or merge.
