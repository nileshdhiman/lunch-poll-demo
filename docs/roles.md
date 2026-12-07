# Roles and responsibilities

Fill the handles in `sdlc.config.json → owners` and `.github/CODEOWNERS` (done by `/sdlc-setup`).
One person may hold several roles in a small team — but the **authoring agent never holds an approving role**.

| Role | Does | Approves / decides |
|---|---|---|
| **Originator** (anyone, or an alert) | Starts Stage 1 with `/intent`, corrects the draft | — |
| **Product owner** | Reviews `intent.md` and `spec.md`; resolves concerns with policy owners | Accept/reject intent; accept spec → Build |
| **Policy owner** (security, compliance, brand/UX…) | Owns a policy and its skill; source of truth for it | Signs off skill changes; resolves spec concerns |
| **Tech lead / architect** | Writes `REVIEW.md`, sets the human-review threshold, tunes review monthly | Higher-risk designs and plans |
| **Engineer** | Runs Claude sessions, interrogates plans, owns the feedback loop, writes skills with Claude | Accepts `plan.md` |
| **Code owner** | Owns paths in CODEOWNERS | **Approves PRs** (branch protection) |
| **Platform engineer** | Intent home, hooks, CI/CD, evals, managed settings, deploy MCP servers | Hook and CI changes (protected paths) |
| **Release manager** | Reviews release requests | **Authorizes production** (change ticket + approval record) |
| **Service owner / on-call** | Owns bands and runbooks, triages findings | Fix now / schedule / dismiss |
| **Security lead** | Connects repos to scans, sets schedules | Dismissals of security findings |
| **Leadership, compliance, change mgmt** | List the non-negotiable human gates | The gate list itself |
| **Owning team** | Writes an eval for each incident it owned | — |

## RACI per stage

R = responsible, A = accountable (the gate), C = consulted, I = informed. "Claude" means the agent doing the work.

| Stage | Claude | Originator | Product owner | Policy owners | Tech lead | Engineer | Code owner | Platform | Release mgr | Service owner |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 Plan | R | R | **A** | | | | | I | | |
| 2 Design | R | C | **A** | C | C | I | | | | |
| 3 Build | R | | I | | C (high risk) | **A** | | | | |
| 4 Test | R | | | | | **A** | | R (evals) | | |
| 5 Deploy – review | R | | I | | R | C | **A** | R | | |
| 5 Deploy – release | R (prepare) | | I | | C | | | R | **A** | I |
| 6 Maintain | R (diagnose) | | C | | | C | | R | | **A** |
