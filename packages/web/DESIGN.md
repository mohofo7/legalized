# Design: legalized report site

World: International Typographic Style on a working screen. White ground, true black type and rules, one signal red reserved for breaches. No cards, shadows or rounded corners.

## Home page

The home page (`renderHome`) uses the shared poster theme from github.com/mohofo7/design-theme with the `ember` accent (#c8102e, the same red). Its styles come from `src/home.css` (Tailwind v4 plus `src/theme/`), built to `public/home.css` by `pnpm build`. Layout: 5/7 hero with the scan form on paper and a sample verdict grid on the red lattice field, a full red "What it's for" section, issues versus alerts, the laws table, and an ink "Run it anywhere" section. Everything below applies to the report page.

## Tokens (public/styles.css `:root`)

| Token | Value | Use |
|---|---|---|
| `--paper` | #ffffff | Ground |
| `--panel` | #f1f1ef | Code snippets, targeted law |
| `--ink` | #111111 | Text, rules, primary button |
| `--ink-2` | #4a4a4a | Secondary text (8.9:1 on white) |
| `--hair` | #c9c9c6 | Decorative dividers only |
| `--red` | #c8102e | Breach fields, critical badge (white text 5.9:1) |
| `--red-ink` | #a50d25 | Red text on white |

Type: Archivo (variable, self-hosted in `public/fonts`), weights 400/500/600/700/800, tabular figures everywhere. Fixed rem scale, ratio 1.2: 0.875 / 1 / 1.2 / 1.44 / 1.728 / 2.25 / 3.25rem. Code: system monospace.

Rules: 4px black for the masthead, footer and verdict grid top; 2px black above lists; 1px black between items.

## Signature: the verdict grid

One row of laws grouped by jurisdiction. A breached law is a solid red field with white text and its failing WCAG numbers; a law with no automated failures stays white and says so in words, never "pass". Red fields wipe in left to right once (skipped under reduced motion).

## Components

- Scan form: label above, 2px black input joined to a black Scan button; red on hover; `aria-disabled` + live status while scanning.
- Impact badge: uppercase label in a 2px box. Critical = red fill; serious = red text; moderate = black; minor = grey 1px.
- Issue row: 12-column grid, meta in columns 1–2, body in 3–12; facts as a two-column `dl`; element list in `<details>`.
- Focus: 3px black outline, white inside red fields.
- Alert row: same as the issue row; the badge is a solid black "Check" box (never red: alerts are not breaches), with an outlined A-number matching its screenshot label. Facts read "Why flagged / How to check / Laws at stake".
- Page view: the screenshot in a 2px black frame with a view switch of radio buttons styled as a joined black segmented bar. Layers are SVG over the image, switched by CSS `:has()` (no JS, no inline styles). Issues: red number tags and red frames; alerts: white tags with black dashed frames; structure: blue (#1d4ed8) dashed landmarks, black heading frames with level tags; order: numbered black dots on a dashed red path. Below 36rem the screenshot keeps 56rem width and scrolls sideways.

## Constraints

WCAG 2.2 AA, works without JS, strict CSP (no inline scripts or styles). Self-scanned with `@legalized/core`: no violations.
