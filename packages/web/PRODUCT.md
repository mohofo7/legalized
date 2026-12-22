# Product

<!-- impeccable:product-schema 1 -->

> Written unattended: the owner asked for all steps to run without check-ins. Facts marked *(inferred)* come from the project brief, not an interview; confirm or correct them.

## Platform

web

## Stack

delegated: a small Node server (no framework) that calls `@legalized/core` and serves server-rendered HTML with one CSS file and a little progressive-enhancement JS. Chosen so the same report renders without JS, deploys anywhere Node + Chromium runs, and the core stays the single source of truth.

## Users

- Website owners, developers and agencies who need to know whether a site meets the accessibility law that applies to them in the EU, US (incl. California and Colorado), Canada, UK, Australia, Norway, Switzerland or Japan, and what to fix. *(inferred)*
- Compliance, legal and procurement people who receive the report and need a plain verdict per law. *(inferred)*

## Product Purpose

Enter a website address, get a visual report that says which accessibility laws the page breaches, what failed, where on the page, and how to fix it. Success: a reader can hand each issue to a developer and each law verdict to a manager without translation.

## Positioning

Most scanners report WCAG rule failures. legalized maps every failure to the specific laws it breaches (EAA, WAD, ADA Title II/III, Section 508, California and Colorado state laws, ACA, AODA, Québec SGQRI 008, UK PSBAR and Equality Act, Australia DDA, Norway, Switzerland BehiG, Japan JIS X 8341-3), with each law's own WCAG version, level, exemptions and dates.

## Operating Context

Used at a desk, often before a launch, an audit, a procurement review or after a demand letter. The report is shared as a link or saved JSON, and the same engine runs in CLI/CI, an MCP server for coding agents, and a browser extension.

## Capabilities and Constraints

- Scans one page, or a whole site up to 25 pages, with axe-core in headless Chromium. Whole-site scans run page by page from the visitor's browser, so there are no background jobs or stored results. Automated checks find only part of all barriers; the report must say so and is not legal advice.
- Laws covered and their facts live in `packages/core/src/laws.ts` (checked December 2026).
- Source available (PolyForm Shield 1.0.0, no competing products), commercial later. *(inferred: no pricing, accounts or saved history yet)*

## Brand Commitments

Name: legalized. No logo or palette exists yet.

## Evidence on Hand

No customers, testimonials or benchmarks. Do not invent any. Real scan output from `@legalized/core` is the only proof.

## Product Principles

1. Every finding says what failed, where, and how to fix it.
2. Law verdicts are honest: "no automated failures" never reads as "compliant".
3. Plain words over WCAG jargon; criterion numbers stay available for experts.
4. The tool must itself meet WCAG 2.2 AA.

## Accessibility & Inclusion

WCAG 2.2 Level AA minimum for every surface, verified by scanning the site with its own engine.
