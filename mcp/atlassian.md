# Jira + Confluence connector (Atlassian Rovo MCP)

Atlassian's official remote MCP server: Jira, Confluence (and Compass) as tools. Every action runs with the signed-in
user's own permissions. Available to Atlassian Cloud sites (not Data Center; no FedRAMP/HIPAA at the time of writing).

## Where the loop uses it
| Stage | Command | Used for |
|---|---|---|
| 1 Plan | `/intent <KEY-123>` | Read the ticket; write the intent PR link back (per `tracker.sourceOfTruth`) |
| 2 Design | `/spec` | Read linked Confluence pages (requirements, policies) as inputs; link the spec back |
| 3–5 | `/build`, `/release` | Post commit SHAs / PR / release links to the ticket |
| 6 Maintain | `/incident` | Read the incident ticket; create the follow-up ticket after triage |

Set `tracker.type` to `jira` and `tracker.projectKey` to your Jira project key in `sdlc.config.json`.
How reads and write-backs work is defined in the `tracker-sync` skill.

## Enable and sign in
```powershell
node scripts/mcp.mjs enable atlassian
```
Restart Claude Code, run `/mcp`, choose **atlassian → Authenticate**, approve in the browser and pick your site.
For CI/headless use, Atlassian supports an API token instead of OAuth (see their docs).

Endpoint: `https://mcp.atlassian.com/v2/mcp` (the older `/v1/...` endpoints are still supported).

## Guard (mcp-guard.mjs)
| Action | Decision |
|---|---|
| Get/search issues, pages, projects | pass |
| Create/edit issues, transition, add comments, create/update pages | ask |

The tool shows you the exact text before it writes. Never paste customer personal data into tickets or pages.

## Network
`mcp.atlassian.com`, `auth.atlassian.com`, `<your-site>.atlassian.net`.

## Troubleshooting
- Rate limits are per site and depend on your Jira/Confluence plan.
- Site admins can restrict or disable Rovo MCP access; ask them if authentication succeeds but tools return 403.
- Docs: <https://developer.atlassian.com/cloud/rovo-mcp/guides/getting-started/>
