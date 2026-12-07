# Azure DevOps connector

Microsoft's Azure DevOps MCP server: Boards (work items), Repos (PRs), Pipelines, Wiki, Test Plans.
Two ways to run it; the starter defaults to the **remote** server (generally available since August 2026).

| | Remote (default) | Local (`--local`) |
|---|---|---|
| Config | `https://mcp.dev.azure.com/${ADO_ORG}` | `npx -y @azure-devops/mcp ${ADO_ORG} -a azcli -d core work work-items repositories wiki pipelines` |
| Auth | Microsoft Entra ID OAuth via `/mcp` | `az login` (Azure CLI) |
| When | Normal use | Clients/environments the remote server doesn't support yet; restrict domains with `-d` |

## Where the loop uses it
| Stage | Command | Used for |
|---|---|---|
| 1 Plan | `/intent <id>` | Read the work item; link the intent PR back |
| 3 Build | `/build` | Open the PR in Azure Repos (if the code lives there) and link the work item |
| 4/5 | `/sweep-pr`, `/review`, `/status` | PR threads, build results, pipeline runs |
| 6 Maintain | `/incident` | Read the bug/incident work item and failed pipeline runs |

Set `tracker.type` to `azure-devops` and `tracker.projectKey` to the ADO project name in `sdlc.config.json`.

## Enable and sign in
```powershell
[Environment]::SetEnvironmentVariable("ADO_ORG", "<organization>", "User")   # the name in dev.azure.com/<organization>
node scripts/mcp.mjs enable azure-devops           # remote
node scripts/mcp.mjs enable azure-devops --local   # or: local server with az login
```
Remote: restart Claude Code, `/mcp` → **azure-devops → Authenticate** with your work account (correct tenant).
Local: `az login` first; the server reads its token from the Azure CLI.

## Guard (mcp-guard.mjs)
| Action | Decision |
|---|---|
| Get/list/search work items, PRs, builds, wiki | pass |
| Complete a PR, set auto-complete | **deny** |
| Vote approve (10) / approve with suggestions (5) | **deny** |
| Push or update files on `main`/`master`/`release/*`; change branch policies | **deny** |
| Create/update work items, comment, create PR, run a pipeline | ask |

## Network
`mcp.dev.azure.com`, `dev.azure.com`, `login.microsoftonline.com` (+ `registry.npmjs.org` for the local variant).

## Troubleshooting
- "Access denied" after sign-in: wrong Entra tenant, or no access to the organization.
- Local variant loads every domain unless `-d` limits it; keep `core` in the list.
- Docs: <https://learn.microsoft.com/en-us/azure/devops/mcp-server/remote-mcp-server> · <https://github.com/microsoft/azure-devops-mcp>
