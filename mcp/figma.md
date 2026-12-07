# Figma connector

Figma's official remote MCP server: design context (layout, components, variables/tokens), screenshots and Code
Connect mappings from Figma files.

## Where the loop uses it
| Stage | Command | Used for |
|---|---|---|
| 2 Design | `/spec` | Link frames in the spec's UI/UX section; read components and tokens to check `brand-ux` rules |
| 3 Build | `/build` | Turn a frame into code using the project's existing components and tokens |
| 4 Test | `/verify` | Compare the built screen (Playwright screenshot) with the Figma frame |

Paste a Figma frame link (with `node-id`) into the spec; Claude reads that frame.

## Enable and sign in
```powershell
node scripts/mcp.mjs enable figma
```
Restart Claude Code, `/mcp` → **figma → Authenticate → Allow Access**. Alternative: the Figma plugin
(`claude plugin install figma@claude-plugins-official`), which adds Figma's skills as well.
Some tools need a Dev or Full seat on a paid plan; check with your Figma admin.

## Guard (mcp-guard.mjs)
Reads pass. Tools that create or change files in Figma ask first.

## Rules
- Designs may contain unreleased product plans: don't copy them outside the repo or into tickets in other orgs.
- The spec stays the source of truth; when Figma and the spec disagree, raise an open question.

## Network
`mcp.figma.com`, `figma.com`, `www.figma.com`.

## Troubleshooting
- `claude mcp list` shows "Needs authentication": run `/mcp` and authenticate.
- Docs: <https://developers.figma.com/docs/figma-mcp-server/remote-server-installation>
