---
name: a11y-laws
description: Use when asked which accessibility laws apply to a product or organization, what EAA, ADA, Section 508, ACA, AODA, PSBAR or another law requires, deadlines, penalties, or which law requires a given WCAG criterion.
---

# Accessibility law questions

Answer from the `legalized` tools, which hold sourced, dated facts:

- `list_laws` (optionally one `jurisdiction`: `eu`, `us`, `ca`, `uk`, `au`, `no`, `ch`, `jp`): who must comply, the standard, the WCAG version and level, exemptions, key dates and the source URL. `next` is a published standard that is not required yet; say so, with its `status`.
- `explain_criterion` with a criterion like `2.5.8`: its title, level, WCAG version and the laws that require it.

## How to answer

1. Find out where the organization sells or operates, whether it is public sector, a business, or a supplier to government, and its size if a law has a threshold (EAA micro-enterprise exemption, ACA and AODA staff counts). Ask only what changes the answer.
2. Call `list_laws` for those jurisdictions and match each law's "who" to the organization. Say which apply, which may apply and why, and which do not.
3. For each that applies: the standard to meet, the deadline, and what else it asks for beyond the website (statements, plans, feedback processes). Link the source the tool gives.
4. Offer the next step: an audit (`a11y-audit`) or a statement (`a11y-statement`).

## Rules

- Quote facts and dates from the tools, not memory; laws change. If the tools do not cover a jurisdiction, say so instead of guessing.
- This is general information, not legal advice. Say so once, and suggest a lawyer for decisions with real exposure.
