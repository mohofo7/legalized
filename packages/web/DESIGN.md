# Design: legalized report site

World: the shared poster theme from github.com/mohofo7/design-theme (copied into `src/theme/`), with the `forest` accent (#0b6b3a) set by `data-accent` on `<html>`. Paper #f4f4f0, ink #0b0b0f, one accent field, Archivo and JetBrains Mono (self-hosted in `src/theme/fonts`). No cards, shadows or rounded corners; 2px ink rules divide everything. Every page, home and report, uses it.

## Stack

Next.js (App Router, React server components) with Tailwind v4 through `@tailwindcss/postcss`. `src/app/globals.css` imports Tailwind, the theme and `src/app/report.css` (page view and verdict motion). Client components: `ScanForm` (busy state and status), `LawFilter` (filter issues by law) and `SiteScan` (drives a whole-site scan, then renders `Report` in the browser). Everything else renders on the server.

## Constraints

- Works without JS: the scan form is a GET form to `/report`, the page view switch is radio buttons and CSS `:has()`, element lists are `<details>`. The law filter only appears once JS runs. Whole-site scans are the one exception: they need JS, and without it the page links to a single-page scan.
- Strict CSP from `src/proxy.ts`: a fresh nonce per request for Next's scripts, `style-src 'self'` (no inline styles, so no `style=` props).
- WCAG 2.2 AA. Self-scanned with `@legalized/core`: no violations on home or report.

## Home page

Content stops at 1200px (`--container-page`); colored fields run edge to edge. The header's "Scan a site" is a plain link over the hero and a filled accent button after it, and on pages without a hero (`HeaderAction`). 5/7 hero (`hero-split`) with the scan form on paper and a sample verdict grid on the green lattice field, "What it's for", the scan schematic on the lattice, a real report showcase (two screenshots side by side, 2px ink border, nothing behind them), issues versus alerts, the laws table, and an ink "Run it anywhere" section.

## Whole-site scan

- Progress (`/report?scope=site`): headline "Scanning host", a spoken page count, a square `<progress>` bar in a 2px ink frame with accent fill, a stop button that shows the report so far, and the finished pages in mono. When it ends, focus moves to the report title.
- Report: the report page below, with a Pages table (title linking to that page's own report, legal issues, alerts) in place of the page view, a "Not tested" list with reasons, and the pages each element is on in `<details>`.

## Report page

- Head: label, headline-size page title, URL in mono, scan time, Scan again and Download JSON links.
- Verdict grid (signature): one block per jurisdiction, cells in a 2px ink lattice. A breached law is a solid accent field with on-accent text and its failing WCAG numbers; a law with no automated failures stays paper and says so in words, never "pass". Breached cells wipe in once, left to right (skipped under reduced motion).
- Figures: six counts in the same lattice; Critical and Serious turn into accent fields when non-zero.
- Issue row: 12-column grid, badge column 2, body 10. Impact badge weight drops with impact: critical accent field, serious accent text with accent border, moderate ink border, minor dim. Facts as a two-column `dl`; the fix sits behind a 4px accent rule; element list in `<details>`.
- Alert row: same layout with an ink "Check" tag (never accent: alerts are not breaches) and an outlined A-number matching its screenshot label. Facts read "Why flagged / How to check / Laws at stake".
- Readiness: rows for what a coming standard adds, after the alerts, linked from its jurisdiction's verdict block. Ink only (solid ink "Fails", outlined otherwise), because accent means a law is breached today.
- Page view: screenshot in a 2px ink frame with a joined segmented switch. Issues: accent number tags and frames; alerts: white tags with dashed ink frames; structure: blue (#1d4ed8) dashed landmarks, ink heading frames with level tags; order: numbered ink dots on a dashed accent path. Below 36rem the screenshot keeps 56rem width and scrolls sideways.
- Focus: 3px accent outline (on-accent inside accent fields).
