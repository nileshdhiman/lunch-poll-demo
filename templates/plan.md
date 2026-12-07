# Plan: <short title> (from intent.md <YYYY-MM-DD>)

Change id: <YYYY-MM-DD-slug>
Spec: spec.md (<commit sha>)
Status: draft            <!-- draft | accepted | implemented -->
Engineer: @handle

<!-- Test of a good plan: someone who never saw the planning conversation could implement from it alone. -->

## Files that change
| File | Change | Requirement |
|---|---|---|
| `path/to/file` | add / modify / delete — what | R1 |

## Order of work
1. … (R1)
2. … (R2)
3. …

## Risks
| Risk | Spec concern | Likelihood / impact | Mitigation |
|---|---|---|---|
| What could this break? | C1 | | |

Riskiest step: <which step and why>

## Options not taken
- Option — why rejected.

## Proof
Which tests and checks prove each requirement:
| Requirement | Proof (test name / command / screenshot) |
|---|---|
| R1 | |

Commands to run before "done": build, test, lint (see `sdlc.config.json`), plus the verifier subagent.

## Departures from this plan
<!-- Filled during Build, in the same commit as the code that departs. -->
- (none)

<!-- Engineer acceptance:
Accepted by: @handle   Date: YYYY-MM-DD
-->
