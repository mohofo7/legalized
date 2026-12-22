---
name: a11y-audit
description: Use when asked to audit a website or app for accessibility law, check several pages, or produce an accessibility report for a team. Scans the key pages with legalized, merges the results by law and WCAG criterion, and writes a prioritized fix plan.
---

# Accessibility audit

Audit a site against accessibility law with the `legalized` MCP tools and write one report a team can act on.

## 1. Scope

- **Start URL**: the URL the user gave, else the running dev server (check `package.json` scripts and common ports 3000, 5173, 4321, 8080). If nothing is running and no URL was given, ask.
- **Markets**: which laws matter depends on where the product is sold and who runs it. Use what the user said; else infer from the code (locales, currency, a `.gov` or `.eu` domain) and say what you assumed. Pass them as `jurisdictions`.
- **Pages**: pick pages that cover every template, not every URL. Always include the home page, a content page, a form (sign-in, sign-up, contact, search), and any checkout or account flow. Find them from the router (`app/`, `pages/`, `routes/`), `sitemap.xml`, or the links in the home page's navigation. Pages behind a login need a running dev server with a seeded session, or the browser extension; say which pages you could not reach.

## 2. Scan

If the pages are reachable by links or a sitemap, call `scan_site` once: it finds the pages, scans them and merges the results, so skip step 3. Set `max_pages` to cover every template. Then call `scan_url` on any page from your list it missed.

If `scan_site` is not available or you need exact pages, call `scan_url` on each page with `format: "json"` when you need to merge results, otherwise the default Markdown. If your agent can run subagents, give batches of pages to the `a11y-auditor` agent and merge what they return.

A scan that fails (timeout, bot wall, blocked private address) is a finding to report, not a reason to stop.

## 3. Merge

The same component often fails on every page. Group issues by rule and selector so a shared header counts once, with the pages it appears on. For each group keep: rule, WCAG criteria, laws breached, impact, element count, pages, and the fix.

## 4. Write the report

Write `accessibility-audit.md` in the repo root (or where the user asks) with:

1. **Summary**: date, pages scanned, markets, and a table of laws with "fails (criteria)" or "no automated failures".
2. **Fix plan**: groups ordered by impact (critical, serious, moderate, minor), then by how many laws and pages they hit. Each with where it lives in the code if you can find it, and the fix.
3. **Alerts to check by hand**, with the check to do for each.
4. **Manual testing still needed**: keyboard-only pass through each flow, screen reader pass (NVDA or VoiceOver), 200% zoom and 320 px reflow, reduced motion, captions and transcripts for media, and the accessibility of PDFs and other documents.
5. **Limits**: automated checks find only part of all barriers; this is not legal advice and does not prove compliance.

Then offer to fix the plan with the `a11y-fix` skill.

## Rules

- Never call a site "compliant" or "ADA compliant". Use "no automated failures" and list what still needs a person.
- Quote law names and WCAG numbers from the tools, not from memory. Use `list_laws` for who must comply and deadlines.
