---
description: "Stage 2 Design: produce spec.md from an accepted intent.md, constrained by the policy skills, concerns first"
argument-hint: "<change-id>"
---

Stage 2 (Design) of the AI-native SDLC for change `$ARGUMENTS`.

1. Read `changes/$ARGUMENTS/intent.md`. If it is missing or its Status is not `accepted` (and it was not merged
   to the default branch), stop and say so — Design starts only from an accepted intent.
2. Load the policy skills: `security-policy`, `compliance-policy`, `brand-ux`, and `secure-api-review` if any API
   is touched. Read `CLAUDE.md`, `lessons.md`, and the parts of the codebase the intent affects (use the
   `researcher` subagent for broad exploration so your context stays focused).
   Connector inputs, when enabled (see `docs/mcp.md`): the ticket and linked **Confluence** pages (`tracker-sync`),
   **Figma** frames for UI work (components and tokens checked against `brand-ux`), and **Context7** for what the
   libraries in use actually support at their current versions. Cite each source by title and URL in the spec.
3. Read the attached intent.md and produce a requirements and design spec for integrating it into the existing
   codebase. Apply the skills so the result conforms to our security, compliance, brand and UX standards.
   Write it to `changes/$ARGUMENTS/spec.md` from `templates/spec.md`:
   - **Areas of concern first**, each naming the policy, the conflict, options, and the owner who must resolve it
     (from `sdlc.config.json → owners.policyOwners`). Call out explicitly where policies contradict each other.
   - Numbered, testable requirements R1…Rn; acceptance criteria that cite them.
   - Design that fits the existing architecture (name real modules and files), data/migrations, rollout & rollback.
   - Do not invent product decisions: anything the intent doesn't settle becomes an open question.
4. Run the `adversarial-reviewer` subagent on the spec and fold its valid points in (concerns or open questions).
5. Ask before committing (in CI, commit without asking). Branch `spec/$ARGUMENTS`, commit `[$ARGUMENTS] spec: <title>`,
   open a PR assigned to the product owner, listing the open concerns and their owners at the top of the body.
   Link the spec PR on the ticket per `tracker-sync`.

The product owner — always a human — decides whether this goes to Build. Next step after merge: `/plan $ARGUMENTS` in plan mode.
