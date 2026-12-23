# Design: legalized report site

World: the shared poster theme from github.com/mohofo7/design-theme (copied into `src/theme/`), with the `forest` accent (#0b6b3a) set by `data-accent` on `<html>`. Paper #f4f4f0, ink #0b0b0f, one accent field, Archivo and JetBrains Mono (self-hosted in `src/theme/fonts`). No cards, shadows or rounded corners; 2px ink rules divide everything. Every page, home and report, uses it.

## Stack

Next.js (App Router, React server components) with Tailwind v4 through `@tailwindcss/postcss`. `src/app/globals.css` imports Tailwind, the theme and `src/app/report.css` (page view and verdict motion). Client components: `ScanForm` (busy state and status), `PageView` (the findings list tied to the screenshot), `LawFilter` (filter issues by law), `RegulatorPack` (fills in and downloads the drafts) and `SiteScan` (drives a whole-site scan, then renders `Report` in the browser). Everything else renders on the server.

## Constraints

- Works without JS: the scan form is a GET form to `/report`, the page view tabs are radio buttons and CSS `:has()`, findings are `<details>`. `.js-only` controls (law filter, element stepper) are hidden with `@media (scripting: none)`, which also shows every list at once. Whole-site scans are the one exception: they need JS, and without it the page links to a single-page scan.
- Strict CSP from `src/proxy.ts`: a fresh nonce per request for Next's scripts, `style-src 'self'` (no inline styles, so no `style=` props).
- WCAG 2.2 AA. Self-scanned with `@legalized/core`: no violations on home or report.

## Home page

Content stops at 1200px (`--container-page`); colored fields run edge to edge. The header's "Scan a site" is a plain link over the hero and a filled accent button after it, and on pages without a hero (`HeaderAction`). 5/7 hero (`hero-split`) with the scan form on paper and a sample verdict grid on the green lattice field, "What it's for", the scan schematic on the lattice, a real report showcase (two screenshots side by side, 2px ink border, nothing behind them), issues versus alerts, the laws table, and an ink "Run it anywhere" section.

## Whole-site scan

- Progress (`/report?scope=site`): headline "Scanning host", a spoken page count, a square `<progress>` bar in a 2px ink frame with accent fill, a stop button that shows the report so far, and the finished pages in mono. When it ends, focus moves to the report title.
- Report: the report page below, with a Pages table (title linking to that page's own report, legal issues, alerts) in place of the page view, a "Not tested" list with reasons, and the pages each element is on in `<details>`.

## Report page

An Operate surface: findings first, law detail after. `.report` lowers the headline scale.

- Status colors: `--color-fail` (#c8102e, the browser extension's red) means a law is breached today; `--color-check` (#ffc21a, always with ink) means check by hand. The green accent is for actions and focus only, never for a failure.
- Head: page title, URL, scan time, Scan again, Download JSON and Documents for regulators on the left; "Breaches n of m laws" and the counts in one sentence on the right.
- Page view (signature): fills the window under the sticky header. Left (30%, at least 24rem): four count tabs (Issues, Alerts, Structure, Tab order) and the list for the open tab. Right: the screenshot. Each side scrolls on its own.
  - Picking a finding opens it, dims the other marks, and scrolls the screenshot to its element; the stepper walks through its elements. Picking a mark opens its finding at that element and moves focus there. Links to `#issue-n`, `#bp-n` and `#alert-n` anywhere in the report do the same.
  - Marks: red number tags and frames for issues, ink `B` tags with dotted frames for best practices, amber `A` tags with dashed ink frames for alerts. Tags sit left of the element when there is room. Structure: blue (#1d4ed8) dashed landmarks, ink heading frames; order: numbered ink dots on a dashed accent path. Rows in both lists locate their element.
  - Below 64rem the list scrolls with the page and the screenshot docks to the bottom (36dvh); it keeps 56rem width and scrolls sideways.
- Finding: tag, title, impact, element and law counts; inside, the element (selector, HTML, contrast with an "Aa" swatch in the measured colors), then what failed, how to fix, WCAG and laws.
- Verdict grid: one row per jurisdiction, cells in a 2px ink lattice. A breached law is a solid red field with its failing WCAG numbers; a law with no automated failures stays paper and says so in words, never "pass". Breached cells wipe in once, left to right (skipped under reduced motion).
- Whole-site reports have no screenshot: they list the same findings as full rows (`IssueItem`), badge column 2, body 10.
- Readiness: rows for what a coming standard adds, linked from its jurisdiction's verdict row. Ink only, because red means a law is breached today.
- Documents for regulators: form on the left (4 columns), the statement and the repair plan on the right (8), each with an accent download button and the draft in `<details>`. Amber marks a blank the owner must fill in; dashed ink boxes are notes to delete. Without JS the form is hidden and the drafts can still be read. Not printed with the report.
- About these laws: one `<details>` per law.
- Print: every issue and alert opens in full, tabs and controls are hidden.
- Focus: 3px accent outline (on-accent inside accent fields).
