# legalized

Scan a website for accessibility failures and see which laws they breach in the EU, US (federal, California, Colorado), Canada, UK, Australia, Norway, Switzerland and Japan. Every failure says what is wrong, where, and how to fix it.

Two kinds of findings:

- **Issues** are proven failures, from axe-core and a real keyboard test that presses Tab through the page to find controls it cannot reach, places focus gets stuck and focus you cannot see. Each names the WCAG criterion and every law it breaches.
- **Alerts** are likely barriers a person must check by hand: checks axe could not decide, plus legalized's own pattern checks (vague link text, file-name alt text, video captions, text styled like a heading, mouse-only controls, linked PDFs and more). Each says how to check it and which laws are at stake. Alerts never change a law verdict.

The report site and the browser extension also show a **page view**: the page with every issue and alert marked on it, plus structure (landmarks, headings), keyboard order and contrast views. On the report site the findings sit beside the page: pick one to see it on the screenshot, or a mark to read its fix.

> Automated testing finds only part of all accessibility barriers. A clean scan does not prove legal compliance, and this tool is not legal advice.

## Documents for regulators

The report site and the MCP server (`regulator_pack`) turn a scan into two drafts:

- **Accessibility statement**, to publish: service information for the European Accessibility Act, the EU model statement for public bodies, the GOV.UK model, or a general one.
- **Problems and repair plan**, for the regulator and your team: what is inaccessible, where, how serious it is, how it will be fixed and by when.

What a scan cannot know stays a marked `[TO CONFIRM: ...]` blank, and a draft never claims full compliance. They are drafts to review, not legal advice.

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

Add `--site` to scan the whole site: it finds pages from links and the sitemap (25 by default, `--max-pages` to change it) and gives one report where a shared element, such as a broken header, counts once and lists its pages. The report site and the MCP server (`scan_site`) do the same.

CLI options: `-j eu,us,ca,uk,au,no,ch,jp` to limit jurisdictions, `--json` for the full report, `-o report.json` to save it. Exit code is 1 when any law is breached, so it works as a CI gate.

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
| Unruh Civil Rights Act | California | Businesses serving Californians ($4,000 per violation) | WCAG 2.1 AA (via ADA) |
| Gov. Code § 11546.7 (AB 434) | California | State agencies | WCAG 2.0 AA or later |
| HB21-1110 | Colorado | State agencies and local governments ($3,500 per violation) | WCAG 2.1 AA (OIT rules) |
| PSBAR 2018 | UK | Public sector bodies | WCAG 2.2 AA |
| Equality Act 2010 | UK | Service providers, incl. private businesses | WCAG 2.2 AA (benchmark) |
| Disability Discrimination Act 1992 | Australia | Anyone providing goods or services | WCAG 2.2 AA (AHRC guidelines 2025) |
| Universal design of ICT regulation | Norway | Public sector | WCAG 2.1 AA minus 1.2.3/1.2.4/1.2.5 |
| Universal design of ICT regulation | Norway | Private businesses serving the public | WCAG 2.0 AA minus 1.2.3/1.2.4/1.2.5 |
| BehiG / eCH-0059 v3 | Switzerland | Federal administration | WCAG 2.1 AA |
| JIS X 8341-3:2016 | Japan | Public bodies (MIC guidelines) | WCAG 2.0 AA |

Each law's source, dates and notes live in [`packages/core/src/laws.ts`](packages/core/src/laws.ts). Legal facts were checked in December 2026.

A failure maps to a law when its WCAG criterion is inside that law's conformance target (version and level, minus exemptions, plus additions). WCAG 2.2-only criteria such as 2.5.8 Target Size are reported but only count against laws that require them today (Québec, UK, Australia); EN 301 549 V4.1.1 will bring WCAG 2.2 AA to the EU once it is cited in the Official Journal (expected around 22 January 2027, not confirmed).

Until then, every report that includes the EU has a **readiness check** for V4.1.1. It lists the seven web requirements the new version adds: six WCAG 2.2 criteria and clause 9.7, user preferences. Each one says whether it fails, or how to check it by hand. Only target size is tested automatically, and none of it changes a law verdict.

## Plugins for coding agents

One plugin for **Claude Code** and **OpenAI Codex** gives the agent the scanner (as an MCP server), seven skills and three helper agents, so it checks, fixes and documents accessibility while it writes code.

```sh
# Claude Code
/plugin marketplace add mohofo7/legalized
/plugin install legalized@legalized

# OpenAI Codex
codex plugin marketplace add mohofo7/legalized
codex plugin add legalized@legalized
```

| Skill | What it does |
|---|---|
| `accessibility-law` | Scans UI the agent changes, fixes law breaches, rescans |
| `a11y-audit` | Audits a site's key pages into one prioritized fix plan |
| `a11y-fix` | Fixes failures at the source and proves it with a rescan |
| `a11y-review` | Reviews a diff for what scans miss: keyboard, focus, ARIA, forms, motion |
| `a11y-ci` | Adds a `legalized scan` gate to CI |
| `a11y-statement` | Drafts an accessibility statement and a repair plan for the regulator from scan results |
| `a11y-laws` | Says which laws apply, what they require and by when |

Helper agents: `a11y-auditor` and `a11y-reviewer` (read-only), `a11y-fixer`. In Claude Code each skill is also a command (`/legalized:a11y-audit https://example.com`); in Codex call it with `$legalized:a11y-audit`. Codex setup for the helper agents, and guides for Cursor, VS Code, Windsurf and other MCP clients, are in [`plugins/`](plugins).

## Packages

- [`@legalized/core`](packages/core): the engine. `scan({ url })` or `scan({ html })` returns a `Report`; `scanSite({ url })` does the same for a whole site; `buildReport(axeResults)` works without a browser; `runAxe(page)` runs on any open Playwright page. `scan({ pageView: true })` adds a screenshot with element positions, headings, landmarks and focus order. Laws and WCAG data are exported for reuse.
- [`@legalized/cli`](packages/cli): the `legalized` command.
- [`packages/web`](packages/web): the report website, a Next.js (React) app on Vercel. `pnpm --filter @legalized/web dev` runs it locally.
- [`packages/extension`](packages/extension): Chrome/Edge/Firefox extension that checks the open tab, including pages behind a login. Its checkout check follows you through a purchase and gives one report for every step.
- [`@legalized/mcp`](packages/mcp): MCP server for coding agents, used by the [plugins](#plugins-for-coding-agents).

## Development

```sh
pnpm test        # unit + browser tests
pnpm typecheck
```

Set `LEGALIZED_CHROMIUM=/path/to/chrome` to use a specific Chromium binary. The extension test loads the real extension, which needs full Chromium rather than the headless shell: set `LEGALIZED_CHROME` if Playwright's own is not installed.

## License

[PolyForm Shield 1.0.0](LICENSE): source available. You can use, change and share legalized, including at work, but you cannot use it to provide a product that competes with it, paid or free. That includes reselling it. Code published before this license change, including npm versions up to 0.1.1, stays under MIT.

The bundled Archivo and JetBrains Mono fonts are under the SIL Open Font License 1.1 (texts in `packages/web/src/theme/fonts`). axe-core, which the scanner uses and the extension bundles, is under MPL 2.0.
