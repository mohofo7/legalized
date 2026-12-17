# Agent plugins

All agents use the same MCP server, [`@legalized/mcp`](../packages/mcp), which needs Node 20+ and a Chromium (`npx playwright install chromium`, or set `LEGALIZED_CHROMIUM`).

Tools: `scan_url`, `scan_html`, `list_laws`, `explain_criterion`.

> Until `@legalized/mcp` is published to npm, replace `npx -y @legalized/mcp` below with `node /path/to/legalized/packages/mcp/dist/index.js` after `pnpm install && pnpm build`.

## Claude Code

```sh
/plugin marketplace add mohofo7/legalized
/plugin install legalized@legalized
```

Adds the MCP server, the `accessibility-law` skill (scan, fix, rescan when you change UI) and the `/a11y-scan <url>` command. MCP only: `claude mcp add legalized -- npx -y @legalized/mcp`.

## Cursor

[Add to Cursor](cursor://anysphere.cursor-deeplink/mcp/install?name=legalized&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsIkBsZWdhbGl6ZWQvbWNwIl19), or copy [`cursor/mcp.json`](cursor/mcp.json) to `.cursor/mcp.json`. Copy [`cursor/rules/accessibility-law.mdc`](cursor/rules/accessibility-law.mdc) to `.cursor/rules/` so the agent scans UI it changes.

## VS Code (GitHub Copilot agent mode)

`.vscode/mcp.json`:

```json
{ "servers": { "legalized": { "type": "stdio", "command": "npx", "args": ["-y", "@legalized/mcp"] } } }
```

## OpenAI Codex CLI

`~/.codex/config.toml`:

```toml
[mcp_servers.legalized]
command = "npx"
args = ["-y", "@legalized/mcp"]
```

## Windsurf, Claude Desktop, Gemini CLI, others

Add to the client's MCP config (`~/.codeium/windsurf/mcp_config.json`, `claude_desktop_config.json`, `~/.gemini/settings.json`):

```json
{ "mcpServers": { "legalized": { "command": "npx", "args": ["-y", "@legalized/mcp"] } } }
```

For agents without skills, paste the rules from [`cursor/rules/accessibility-law.mdc`](cursor/rules/accessibility-law.mdc) into `AGENTS.md`.
