---
description: Show where every change and incident is in the SDLC loop and who owns the next gate
argument-hint: "[change-id]"
---

Run `node scripts/status.mjs $ARGUMENTS` and show its output.

Then, using the GitHub or Azure DevOps connector if enabled (otherwise `gh`), add open PRs linked to changes (`gh pr list --json number,title,headRefName,reviewDecision,statusCheckRollup`)
matched by change id in branch or title, with their review/check state.

Finish with "Waiting on you" grouped by owner role (product owner, engineer, code owner, release manager, service owner),
using the handles in `sdlc.config.json → owners`.
