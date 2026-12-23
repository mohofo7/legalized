# Agent plugins

All agents use the same MCP server, [`@legalized/mcp`](../packages/mcp), which needs Node 20+ and a Chromium (`npx playwright install chromium`, or set `LEGALIZED_CHROMIUM`).

Tools: `scan_url`, `scan_site`, `regulator_pack`, `scan_html`, `list_laws`, `explain_criterion`.

## The legalized plugin (Claude Code and Codex)

One plugin in [`legalized/`](legalized) works in both Claude Code and OpenAI Codex. It bundles the MCP server and:

| Skill | Use it to |
|---|---|
| `accessibility-law` | Scan UI you change, fix what breaches a law, rescan (used on its own when you edit UI) |
| `a11y-audit` | Audit a site's key pages and write `accessibility-audit.md` with a prioritized fix plan |
| `a11y-fix` | Fix failures from a scan or any audit report in the source, then prove it with a rescan |
| `a11y-review` | Review a diff for barriers scans miss: keyboard, focus, ARIA patterns, forms, motion |
| `a11y-ci` | Add `legalized scan` as a CI gate (GitHub Actions and others) |
| `a11y-statement` | Draft an accessibility statement (WAD, EAA, PSBAR, ACA, AODA) from real scan results |
| `a11y-laws` | Answer which laws apply, what they require, deadlines |

Agents (subagents): `a11y-auditor` scans a batch of pages (read-only), `a11y-fixer` fixes failures and rescans, `a11y-reviewer` reviews code (read-only). The skills hand work to them when the agent can run subagents.

### Claude Code

```sh
/plugin marketplace add mohofo7/legalized
/plugin install legalized@legalized
```

Each skill is also a command: `/legalized:a11y-audit https://example.com`, `/legalized:a11y-review`, and so on, plus `/legalized:a11y-scan <url>`. The agents appear as `legalized:a11y-auditor` and so on. MCP only: `claude mcp add legalized -- npx -y @legalized/mcp`.

### OpenAI Codex

```sh
codex plugin marketplace add mohofo7/legalized
codex plugin add legalized@legalized
```

Call a skill with `$legalized:a11y-audit`, `$legalized:a11y-fix` and so on, or just ask ("audit my site for the EAA"). Codex plugins cannot ship custom agents yet, so copy them into your project once:

```sh
mkdir -p .codex/agents && for a in a11y-auditor a11y-fixer a11y-reviewer; do curl -fsSL "https://raw.githubusercontent.com/mohofo7/legalized/main/plugins/legalized/codex-agents/$a.toml" -o ".codex/agents/$a.toml"; done
```

Use `~/.codex/agents/` instead to have them in every project.

### Editing the plugin

Skills, the command and `agents/*.md` are shared. `codex-agents/*.toml` is generated from `agents/*.md`: after changing an agent, run `node plugins/check.mjs --write`. CI runs `node plugins/check.mjs` to validate manifests, skills and agents. Bump `version` in both `.claude-plugin/plugin.json` and `.codex-plugin/plugin.json` together.

## Cursor

[Add to Cursor](cursor://anysphere.cursor-deeplink/mcp/install?name=legalized&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsIkBsZWdhbGl6ZWQvbWNwIl19), or copy [`cursor/mcp.json`](cursor/mcp.json) to `.cursor/mcp.json`. Copy [`cursor/rules/accessibility-law.mdc`](cursor/rules/accessibility-law.mdc) to `.cursor/rules/` so the agent scans UI it changes.

## VS Code (GitHub Copilot agent mode)

`.vscode/mcp.json`:

```json
{ "servers": { "legalized": { "type": "stdio", "command": "npx", "args": ["-y", "@legalized/mcp"] } } }
```

## OpenAI Codex CLI (MCP only)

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
