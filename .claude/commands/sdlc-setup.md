---
description: Configure this SDLC starter for the current project (commands, owners, paths, tracker) and print the human checklist
argument-hint: "[--dry-run]"
---

You are configuring the AI-native SDLC starter for this repository. Arguments: $ARGUMENTS

If `--dry-run` is given, do every step as a read-only survey and only print what you *would* change.

1. **Survey the repo.** Detect the stack (package.json, pyproject.toml, *.csproj, go.mod, pom.xml, build.gradle,
   Cargo.toml, Makefile, Dockerfile, existing CI). Use the `researcher` subagent if the repo is large.
   Infer install / build / test / integration-test / lint / format / run commands and what their healthy output
   looks like. Try running build, test and lint once (read-only) to confirm them; paste the last lines.
2. **Ask the human** (use the question tool, a few at a time) for what you can't infer:
   project name and one-line description; GitHub handles for product owner, tech lead, platform engineer,
   release manager, service owner, security lead and the policy owners; tracker type and source of truth
   (repo | tracker | linked); extra protected paths; production ticket pattern.
3. **Write the configuration** (show a diff summary first; `sdlc.config.json`, `.claude/settings.json` and
   `.github/CODEOWNERS` are protected — if the protect-paths hook blocks you, print the exact content and ask the
   human to apply it or to restart the session with `SDLC_UNLOCK_PROTECTED=1`):
   - `sdlc.config.json`: project, commands (format uses `{file}`), owners, tracker, gates, paths.
   - `CLAUDE.md`: Project, Commands (with healthy output), Conventions, Architecture — keep under one page.
   - `REVIEW.md`: adjust the "Do not report" generated paths for this stack.
   - `.github/CODEOWNERS`: map paths to owners (changes/**/intent.md and spec.md → product owner; `.claude/`,
     `.github/`, `evals/`, `ops/` → platform engineer; `release/approvals/` → release manager; `*` → tech lead).
   - `.github/workflows/ci.yml`: replace the placeholder build/test/lint steps with the real commands.
   - The policy skills under `.claude/skills/`: keep the generic rules, add stack-specific ones if obvious, and
     list in your summary which rules need a policy owner to confirm.
4. **Connectors** (see `docs/mcp.md`): run `node scripts/mcp.mjs list`. Ask which tracker connector matches the
   tracker type (Jira + Confluence → `atlassian`, Azure DevOps → `azure-devops`, GitHub Issues → covered by `github`)
   and which optional connectors the project uses (`figma`, `sentry`, `slack`). The defaults `github`, `playwright`,
   `context7` stay on unless the human says otherwise. Run `node scripts/mcp.mjs enable <names>` (it asks for
   confirmation), then print, per connector: env vars to set, plugin commands to run (Slack), and "restart Claude
   Code, approve the project servers, run `/mcp` and Authenticate". Run `node scripts/mcp.mjs check`.
5. **Verify:** run `node scripts/doctor.mjs` and paste its output.
6. **Print the human checklist** from `docs/adoption-roadmap.md` → "Human checklist", with the items that are
   already satisfied ticked, and suggest the first three plays to adopt.

Do not commit unless the human asks. Never invent owners: leave `@CHANGE-ME` where you got no answer.
