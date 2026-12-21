---
name: a11y-review
description: Use when asked to review a diff, pull request or component for accessibility, or before committing UI changes. Reads the code for the barriers automated scans miss (keyboard, focus, ARIA patterns, motion, forms) and maps each finding to WCAG and the laws it breaches.
---

# Accessibility code review

Review changed UI code for accessibility. Scans catch about a third of barriers; this review looks for the rest in the source.

## 1. Collect the change

Use the diff the user named, else `git diff` against the base branch (staged and unstaged). Keep only UI files: markup, JSX/TSX, Vue, Svelte, Astro, templates, CSS. Read enough of each touched component to see its whole behaviour, not just the changed lines.

If a dev server is running, also `scan_url` the affected pages; if not, `scan_html` the rendered markup of new components.

If your agent can run subagents, give the change to the `a11y-reviewer` agent for an independent read.

## 2. Check

- **Keyboard (2.1.1, 2.1.2, 2.4.3, 2.4.7)**: every click handler sits on a `<button>` or `<a href>`, or has key handling and `tabindex="0"`; no keyboard traps; focus order follows the visual order; focus is visible.
- **Focus management (2.4.3, 3.2.1)**: dialogs move focus in, trap it, and return it on close; route changes move focus to the new content or announce it; deleting an item does not drop focus to `<body>`.
- **Names, roles, states (4.1.2, 1.3.1)**: custom widgets follow the WAI-ARIA Authoring Practices pattern (`aria-expanded`, `aria-selected`, `aria-controls`, roving tabindex); icon-only buttons have names; no ARIA where a native element works.
- **Forms (1.3.1, 3.3.1, 3.3.2, 3.3.3, 1.3.5)**: labels tied to inputs; errors in text, tied with `aria-describedby`, and announced; required fields marked in text, not just colour; `autocomplete` on personal data fields.
- **Dynamic content (4.1.3)**: toasts, loading and result counts use a live region.
- **Motion and time (2.2.1, 2.2.2, 2.3.3)**: animations respect `prefers-reduced-motion`; auto-playing or moving content can be paused; timeouts can be extended.
- **Visual (1.4.1, 1.4.3, 1.4.10, 1.4.11, 1.4.12)**: no meaning by colour alone; text and UI contrast; no fixed heights or `overflow: hidden` that clip text at 200% zoom or 320 px width.
- **Media (1.2.x)**: captions and transcripts for new video and audio.
- **Target size (2.5.8)**: at least 24×24 CSS px.

## 3. Report

One line per finding: `path:line`, the problem, WCAG criterion, the fix. Use `explain_criterion` to name the laws each criterion falls under for the user's markets. Order by severity: blocks a task, then makes it hard, then minor. Do not list style nits. If you find nothing, say what you checked.

Do not edit files unless the user asks; then use the `a11y-fix` skill.
