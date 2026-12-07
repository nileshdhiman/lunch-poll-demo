# Managed settings (organisation policy)

Managed settings are **deployed by admins** (MDM, or the Claude admin console) and cannot be overridden by users or
repos. This folder holds an **example** for a regulated organisation; the repo never applies it itself.

`managed-settings.example.json` shows the keys the playbook discusses:

| Key | Effect |
|---|---|
| `disableBypassPermissionsMode` | No `--dangerously-skip-permissions` |
| `disableAutoMode` | Removes auto mode from Shift+Tab; sessions start in default mode |
| `allowManagedPermissionRulesOnly` | Only managed allow/deny rules apply (repo/user rules ignored) |
| `allowManagedHooksOnly` | Only managed hooks run. **Project hooks in `.claude/settings.json` stop running**, so put the release gate here |
| `allowManagedMcpServersOnly` + `allowedMcpServers` | Only listed MCP servers: the per-environment deploy server plus the starter's catalog connectors (`mcp/catalog.json`). Remove the ones your org doesn't use. Local stdio servers (Playwright) need a command-based entry; see the Claude Code managed-settings docs |
| `strictPluginOnlyCustomization: ["skills","agents"]` | Repo `.claude/skills` and `.claude/agents` stop loading; distribute them as an org plugin instead |
| `sandbox.*` | OS sandbox on, network allowlist, credential files and env vars hidden |
| `permissions.deny` | e.g. `.env*`, `secrets/**`, `curl`, `wget`, force-push, merge/approve |
| `requiredMinimumVersion` | Version floor for Claude Code |

## Gotchas
- **Connector domains** must also be in `sandbox.network.allowedDomains`, or OAuth sign-in and tool calls fail inside the sandbox. Each connector page in `mcp/` lists its domains.
- **Exact allow rules.** `Bash(git *)` allows every git subcommand, including ones that run programs; `Bash(git push *)` also allows force-push. Prefer exact rules.
- **First source wins.** When both the admin console and MDM deliver a key, the admin console's value is used.
- Admin-console settings don't apply under third-party providers (Bedrock/Vertex/Foundry), and can be edited on unmanaged devices. Use MDM for those.
- Put managed hook scripts in an **admin-only folder** (e.g. `/opt/example-corp/claude-hooks/`), not under `$CLAUDE_PROJECT_DIR`, where an agent could edit them. Copy `.claude/hooks/release-gate.mjs` and `lib.mjs` there.
- **Windows:** hook commands here are `node …`, so they run without bash/WSL. Bash-script hooks can't start on Windows outside WSL, and a gate hook that can't start blocks every release.
- Older Claude Code builds leave no log entry when a managed hook refuses a direct tool call. Turn on OpenTelemetry (`CLAUDE_CODE_ENABLE_TELEMETRY=1`, `OTEL_LOGS_EXPORTER=otlp`) to record permission decisions.
- Check the key names against the current Claude Code settings documentation before deploying; this file is an example.
