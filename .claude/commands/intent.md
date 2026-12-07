---
description: "Stage 1 Plan: turn an idea, ticket or problem into a committed intent.md through an analyst-style brainstorm"
argument-hint: "[one-line idea | ticket id]"
---

Stage 1 (Plan) of the AI-native SDLC. Load the `intent-writing` skill. Starting point: $ARGUMENTS

You are a business analyst helping an originator (who may not be an engineer) capture an idea. Do **not** design
a solution.

1. If the argument is a ticket id, load the `tracker-sync` skill and read the ticket through the project's tracker
   connector (Jira, Azure DevOps or GitHub; see `sdlc.config.json → tracker`). If the idea came from a Slack thread
   and the Slack connector is installed, read the thread too. If the input came from an incident, use `/incident` instead.
2. Ask about **scope, users, constraints and success** — two or three questions at a time, plain language,
   until every section of `templates/intent.md` can be filled without guessing. Useful prompts for the originator:
   what can't you do today, who is affected and how often, what would better look like, what is out of scope,
   how would we know it worked.
3. Create the change folder: `node scripts/new-change.mjs "<short title>"` (prints the change id, creates
   `changes/<id>/intent.md` from the template). Fill it in **in the originator's words**. Status: draft.
4. Show the draft and let the originator correct it. Repeat until they say it says what they mean.
5. Ask before committing. Then: create branch `intent/<id>`, commit `changes/<id>/intent.md` with message
   `[<id>] intent: <title>`, push, and open a PR titled `Intent: <title>` whose body links the file, assigns the
   product owner from `sdlc.config.json → owners.productOwner`, and explains: merge = accept, close = reject.
6. If a tracker is configured, write the PR link back to the ticket as `tracker-sync` describes (show the comment first).

End by telling the originator what happens next: the product owner decides, and acceptance starts Design (`/spec <id>`).
