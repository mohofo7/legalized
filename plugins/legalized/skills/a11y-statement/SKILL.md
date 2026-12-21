---
name: a11y-statement
description: Use when asked to write an accessibility statement, conformance report, accessibility page, EAA service information or AODA/ACA accessibility documentation for a site. Drafts it from real scan results and marks what a person must confirm.
---

# Accessibility statement

Draft an accessibility statement from evidence, never from hope.

## 1. What the law asks for

Call `list_laws` for the user's markets and use its facts. In outline (check against the tool):

- **EU, Web Accessibility Directive (public sector)**: a statement in the model of Implementing Decision (EU) 2018/1523: compliance status (fully, partially or not compliant), non-accessible content and why, the date and method of the assessment, a feedback mechanism, and the enforcement procedure.
- **EU, European Accessibility Act (private services)**: information on how the service meets the accessibility requirements (Annex V), usually in the terms and conditions or a page linked from them.
- **UK, PSBAR**: a statement in the GOV.UK sample format, reviewed every year.
- **Canada, ACA**: an accessibility plan, a feedback process and progress reports for regulated organizations. **Ontario, AODA**: accessibility policies and compliance reports.
- **US, ADA**: no statement is required, but most organizations publish one with contact details; Title II entities must meet WCAG 2.1 AA by their deadline.

## 2. Gather evidence

Scan the main pages (the `a11y-audit` skill) unless the user has a recent audit. Note the date, pages, tools and what was tested by hand. Ask for, or leave placeholders for: organization name, contact email and phone, response time, the standard claimed, and any manual or third-party audit.

## 3. Draft

Write `accessibility-statement.md` (or the format the site uses) with: commitment and scope; the standard (e.g. WCAG 2.1 AA via EN 301 549); conformance status, only "partially conformant" or "not conformant" while failures remain; known issues in plain words with planned fix dates; how the assessment was done (automated scan with legalized and axe-core on DATE, plus any manual testing); feedback and contact; enforcement or complaint route for each market; date prepared and next review.

Mark every fact you could not verify as `[TO CONFIRM: ...]`.

## Rules

- Never claim "fully conformant" from an automated scan; only a full manual audit supports that, and the owner must make that claim.
- Write it for the public: plain language, no rule ids, short sentences.
- Tell the user it is a draft and not legal advice.
