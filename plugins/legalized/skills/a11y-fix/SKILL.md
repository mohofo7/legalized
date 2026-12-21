---
name: a11y-fix
description: Use when asked to fix accessibility issues, make a page pass WCAG or accessibility law, or act on an accessibility report (from legalized, axe, Lighthouse, WAVE or an auditor). Finds each failing element in the source, fixes it at the root, and rescans until no law is breached.
---

# Fix accessibility failures

## 1. Get the failures

- Given a URL or a running dev server: call `scan_url`.
- Given a component and no server: render it (or write its markup) and call `scan_html`.
- Given a report file or pasted findings: work from it, then confirm with a scan when you can.

When there are many failures and your agent can run subagents, hand groups of them to the `a11y-fixer` agent, one group per component or area, so their edits do not overlap.

## 2. Find the source

For each issue, use the selector and HTML under **Where** to find the component that renders it: search for distinctive class names, ids, text or `data-*` attributes. One component often causes many elements; fix it once. In design systems, fix the shared component, not each use.

## 3. Fix at the root

Follow the report's **How to fix**. Common fixes:

| Rule | Fix |
|---|---|
| `color-contrast` | Change the design token or CSS colour so text reaches 4.5:1 (3:1 for large text). Check hover, focus and disabled states. |
| `image-alt` | `alt` that says what the image means in context; `alt=""` only when it is decorative. |
| `label`, `select-name` | A visible `<label for>`; `aria-label` only when there is no visible text. |
| `button-name`, `link-name` | Visible text, or an accessible name on icon-only controls. |
| `html-has-lang` | `lang` on `<html>` that matches the content. |
| `landmark-*`, `region` | One `<main>`, `<header>`/`<nav>`/`<footer>`, content inside landmarks. |
| `heading-order` | Fix the heading level; change the look with CSS, not the level. |
| `target-size` | At least 24×24 CSS px, or enough spacing. |
| `aria-*` | Prefer the native element (`<button>`, `<a href>`, `<dialog>`) over ARIA on a `<div>`. |

Never silence a rule: no `aria-hidden` on visible content, no `role="presentation"` on meaningful images, no `outline: none` without a visible replacement, no `tabindex` above 0.

## 4. Verify

Rescan the same pages. Repeat until "Issues that breach a law" is empty or what remains needs a decision (brand colours, third-party widgets, content only the owner can write such as alt text for product photos). Run the project's tests and type check.

Then go through the alerts and fix what the code proves (vague link text, missing fieldset, file-name alt text).

## 5. Report

List each fix with the file, the WCAG criterion and the laws it resolves; what is left and why; and the manual checks still needed. Say "no automated failures", never "compliant".
