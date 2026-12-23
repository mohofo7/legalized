---
name: accessibility-law
description: Use when building or changing web UI, before shipping a page, or when asked whether a site meets accessibility law (EAA, ADA, Section 508, ACA, AODA, Québec) or WCAG. Scans with the legalized MCP tools and fixes what fails.
---

# Accessibility law check

The `legalized` MCP server scans pages with axe-core and maps every failure to WCAG 2.2 and to the laws it breaches in the EU, US (federal, California, Colorado), Canada, UK, Australia, Norway, Switzerland and Japan.

Tools: `scan_url`, `scan_site` (whole site, one merged report), `regulator_pack` (drafts the accessibility statement and repair plan), `scan_html`, `list_laws`, `explain_criterion`. The scan tools take optional `jurisdictions` (`eu`, `us`, `ca`, `uk`, `au`, `no`, `ch`, `jp`); pass the markets the product serves when you know them.

## When you change UI

1. If a dev server is running, call `scan_url` on each page you changed (e.g. `http://localhost:3000/checkout`). Otherwise call `scan_html` with the rendered markup of the component.
2. Fix every issue under "Issues that breach a law", most severe first. Use the selector and HTML under **Where** to find the code, and follow **How to fix**.
3. Rescan until that section is empty. Then work through "Alerts: check by hand". Each says how to check it; fix what you can verify from code (for example vague link text, a missing fieldset, or text over images), and list the rest for a person to check.
4. Report what you fixed, and which laws the page no longer breaches by automated checks.

## Other jobs

- Several pages or a whole site: the `a11y-audit` skill.
- Fixing a report someone gave you: the `a11y-fix` skill.
- Reviewing a diff without a running app: the `a11y-review` skill.
- A CI gate: the `a11y-ci` skill. An accessibility statement: the `a11y-statement` skill. Questions about the law: the `a11y-laws` skill.

## Rules

- Fix the source, not the symptom: no `aria-hidden` on content to silence a rule, no `role="presentation"` on images that carry meaning, no removing focus outlines.
- Keep visible text and accessible names in sync (WCAG 2.5.3).
- Never tell the user a page "is compliant". Say "no automated failures"; keyboard, screen reader and content checks are still needed.
- To answer "which law requires X", call `explain_criterion` or `list_laws`.
