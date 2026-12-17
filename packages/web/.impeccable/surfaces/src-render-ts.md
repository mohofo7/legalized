---
version: 1
slug: "src-render-ts"
primary_target: "src/render.ts"
related_targets: []
---

# Surface: report site (home + report)

Scope: `packages/web` home page (URL form) and report page. Mode: Operate. Audience and job: see PRODUCT.md. Proof: real scan output only. Constraints: WCAG 2.2 AA, works without JS, server-rendered on Vercel.

Run note: degraded roll (roll service unreachable, no challengers), owner asked for unattended work, so the assigned direction was built without a decision page.

## Direction contract

THESIS: The report is a verdict grid, not a dashboard. Eight laws sit in one strict modular row; each either carries the failing WCAG numbers or stays plain. It refuses the category default of a score gauge, a percentage and green ticks.

OWN-WORLD: International Typographic Style. White ground, true black type and rules, one signal red (#C8102E family) reserved for breaches. Archivo grotesk at strict weights, flush-left ragged-right, tabular figures. Hairline black rules divide a 12-column grid; no cards, no shadows, no rounded boxes.

STORY: Visitor pastes a URL, waits through a visible scan state, reads which laws fail in one glance, then works down issues ordered by impact: what failed, where (selector and HTML), WCAG criterion, laws, fix.

FIRST VIEWPORT: Home: product name set large top-left, one-line purpose, a full-width URL field with a black Scan button on the same baseline, jurisdictions as checkboxes below. Report: page title and URL, then the verdict grid as the dominant band with red fields for breached laws, summary counts in tabular figures beside it.

FORM: International Typographic Style poster grid, position 7 of 7 in my grounded list; seed:b011bd374f45278c.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
