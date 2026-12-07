---
description: "Stage 6 Maintain: record a post-mortem / lesson in lessons.md and turn it into guards"
argument-hint: "<change-id | incident | description>"
---

Record a lesson from: $ARGUMENTS

1. Read the incident or change folder, the fix PR, and the existing `lessons.md` (avoid duplicates; update an
   existing entry if it's the same class of problem).
2. Write a new entry at the top of `lessons.md` (below the marker) using `templates/lesson.md`: what happened
   (facts + evidence links), root cause, what we changed, guard added, what to watch for. Blameless, specific.
3. Every lesson should leave a deterministic guard. Propose (and, if the human agrees, create) the right one:
   - an eval via `/eval-add`,
   - a hook or CI check (describe it — hooks are protected paths, the platform engineer applies them),
   - a line in CLAUDE.md → "Things Claude gets wrong" if the agent caused or worsened it,
   - a skill rule if it's a policy gap (policy owner signs off),
   - a band adjustment in `ops/bands.yaml` if detection was late or noisy.
4. Commit `[lessons] <title>` and open a PR.
