# @legalized/mcp

MCP server that lets coding agents scan web pages for accessibility failures and see which laws they breach in the EU, US (federal, California, Colorado), Canada, UK, Australia, Norway, Switzerland and Japan. Every failure says what is wrong, where, and how to fix it.

> Automated testing finds only part of all accessibility barriers. A clean scan does not prove legal compliance, and this tool is not legal advice.

## Tools

- `scan_url`: scan a web page, including `localhost` while you develop.
- `scan_site`: find a site's pages, scan them (25 by default, `max_pages` up to 200) and get one merged report where a shared element counts once.
- `regulator_pack`: scan a site and draft an accessibility statement and a repair plan for the regulator (EU, UK or general). What a scan cannot know stays a `[TO CONFIRM: ...]` blank.
- `scan_html`: scan an HTML snippet or page.
- `list_laws`: each law, who must comply, the standard it requires, exemptions, key dates and its source.
- `explain_criterion`: a WCAG criterion such as `1.4.3`, its level and the laws that require it.

## Set up

Needs Node 20+ and a Chromium: run `npx playwright install chromium`, or set `LEGALIZED_CHROMIUM=/path/to/chrome`.

Claude Code:

```sh
claude mcp add legalized -- npx -y @legalized/mcp
```

Any other MCP client (Cursor, VS Code, Codex, Windsurf, Claude Desktop, Gemini CLI) runs it over stdio:

```json
{ "command": "npx", "args": ["-y", "@legalized/mcp"] }
```

Per-agent guides, plus the Claude Code plugin and Cursor rules that make the agent rescan UI it changes, are in [`plugins/`](https://github.com/mohofo7/legalized/tree/main/plugins).

## License

[PolyForm Shield 1.0.0](https://polyformproject.org/licenses/shield/1.0.0). You can use, change and share it, but not to provide a competing product. Versions up to 0.1.1 are MIT.
