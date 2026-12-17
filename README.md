# legalized

Scan a website for accessibility failures and see which laws they breach in the EU, US and Canada. Every failure says what is wrong, where, and how to fix it.

> Automated testing finds only part of all accessibility barriers. A clean scan does not prove legal compliance, and this tool is not legal advice.

## Quick start

```sh
pnpm install
pnpm --filter @legalized/core exec playwright install chromium
pnpm build
node packages/cli/dist/index.js scan example.com
```

```
LAWS
  [EU        ] EAA            FAIL  1.4.3
  [US        ] ADA Title III  FAIL  1.4.3
  [CA/Ontario] AODA           FAIL  1.4.3
  ...
ISSUES
!!  1. Elements must meet minimum color contrast ratio thresholds  [color-contrast]
     WCAG:  1.4.3 Contrast (Minimum) (AA)
     Laws:  EAA, WAD, ADA Title II, ADA Title III, Section 508, ACA, AODA, SGQRI 008
     Fix:   Raise the contrast between text and its background to at least 4.5:1 ...
     Where (14):
       - .footer__tagline
```

CLI options: `-j eu,us,ca` to limit jurisdictions, `--json` for the full report, `-o report.json` to save it. Exit code is 1 when any law is breached, so it works as a CI gate.

## Laws covered

| Law | Jurisdiction | Who | Web standard |
|---|---|---|---|
| European Accessibility Act | EU | Private businesses selling covered products/services | EN 301 549 V3.2.1 → WCAG 2.1 AA |
| Web Accessibility Directive | EU | Public sector | EN 301 549 V3.2.1 → WCAG 2.1 AA |
| ADA Title II | US | State and local government | WCAG 2.1 AA (deadlines April 2027 / 2028) |
| ADA Title III | US | Businesses open to the public | WCAG 2.1 AA (de facto, via courts and DOJ) |
| Section 508 | US | Federal agencies and their ICT | WCAG 2.0 AA |
| Accessible Canada Act | Canada | Federal public sector, federally regulated private orgs 100+ staff | CAN/ASC-EN 301 549:2024 → WCAG 2.1 AA |
| AODA | Ontario | Public sector, orgs with 50+ staff | WCAG 2.0 AA, minus 1.2.4 and 1.2.5 |
| SGQRI 008 3.0 | Québec | Public bodies | WCAG 2.1 AA minus 1.2.4/1.2.5, plus some 2.2 and AAA criteria |

Each law's source, dates and notes live in [`packages/core/src/laws.ts`](packages/core/src/laws.ts). Legal facts were checked in December 2026.

A failure maps to a law when its WCAG criterion is inside that law's conformance target (version and level, minus exemptions, plus additions). WCAG 2.2-only criteria such as 2.5.8 Target Size are reported but only count against laws that require them today (Québec); EN 301 549 V4.1.1 will bring WCAG 2.2 AA to the EU once it is cited in the Official Journal.

## Packages

- [`@legalized/core`](packages/core): the engine. `scan({ url })` or `scan({ html })` returns a `Report`; `buildReport(axeResults)` works without a browser; `runAxe(page)` runs on any open Playwright page. Laws and WCAG data are exported for reuse.
- [`@legalized/cli`](packages/cli): the `legalized` command.
- [`packages/web`](packages/web): the report website (Vercel).
- [`packages/extension`](packages/extension): Chrome/Edge/Firefox extension that checks the open tab, including pages behind a login.
- [`@legalized/mcp`](packages/mcp): MCP server for coding agents. Install guides for Claude Code, Cursor, VS Code, Codex and others in [`plugins/`](plugins).

## Development

```sh
pnpm test        # unit + browser tests
pnpm typecheck
```

Set `LEGALIZED_CHROMIUM=/path/to/chrome` to use a specific Chromium binary.

## License

MIT
