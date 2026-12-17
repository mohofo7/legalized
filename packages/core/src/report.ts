import type { AxeResults, ImpactValue, Result } from 'axe-core';
import { FIXES } from './fixes.js';
import { LAWS, lawCovers, type Jurisdiction, type Law } from './laws.js';
import { WCAG, scFromAxeTag, type SuccessCriterion } from './wcag.js';

export interface LawRef {
  id: string;
  shortName: string;
  jurisdiction: Jurisdiction;
  region?: string;
}

export interface FailingElement {
  /** CSS selector path (frames/shadow roots as extra entries). */
  target: string[];
  html: string;
  /** Element-specific explanation from axe of what is wrong and how to fix it. */
  failureSummary: string;
}

export interface Issue {
  ruleId: string;
  impact: ImpactValue | null;
  /** What failed. */
  title: string;
  description: string;
  /** How to fix it. */
  fix: string;
  helpUrl: string;
  wcag: SuccessCriterion[];
  laws: LawRef[];
  /** Not mapped to a WCAG criterion: good practice, not a legal requirement. */
  bestPractice: boolean;
  elements: FailingElement[];
}

export interface LawResult extends LawRef {
  name: string;
  appliesTo: string;
  standard: string;
  notes: string;
  source: string;
  /** "fail": automated checks found breaches. "no-automated-failures": nothing found, manual review still required. */
  status: 'fail' | 'no-automated-failures';
  failingCriteria: string[];
  issueCount: number;
}

export interface Report {
  url: string;
  title: string;
  scannedAt: string;
  engine: { name: 'axe-core'; version: string };
  summary: {
    violations: number;
    failingElements: number;
    needsReview: number;
    passes: number;
    byImpact: Record<'critical' | 'serious' | 'moderate' | 'minor', number>;
    lawsFailed: number;
  };
  laws: LawResult[];
  violations: Issue[];
  /** Checks axe could not decide automatically; a person must verify them. */
  needsReview: Issue[];
  disclaimer: string;
}

export const DISCLAIMER =
  'Automated testing finds only part of all accessibility barriers (commonly estimated at 30–50%). ' +
  'A clean result does not prove legal compliance; manual and assistive-technology testing is still required. This report is not legal advice.';

const IMPACT_ORDER: Record<string, number> = { critical: 0, serious: 1, moderate: 2, minor: 3 };

function toIssue(r: Result, laws: Law[]): Issue {
  const wcag = [...new Set(r.tags.map(scFromAxeTag).filter((x): x is string => x !== null))].map((id) => WCAG[id]!);
  const hit = laws.filter((l) => wcag.some((sc) => lawCovers(l, sc)));
  return {
    ruleId: r.id,
    impact: r.impact ?? null,
    title: r.help,
    description: r.description,
    fix: FIXES[r.id] ?? r.help,
    helpUrl: r.helpUrl,
    wcag,
    laws: hit.map(({ id, shortName, jurisdiction, region }) => ({ id, shortName, jurisdiction, region })),
    bestPractice: wcag.length === 0,
    elements: r.nodes.map((n) => ({
      target: n.target.map(String),
      html: n.html,
      failureSummary: n.failureSummary ?? '',
    })),
  };
}

const byImpact = (a: Issue, b: Issue) =>
  (IMPACT_ORDER[a.impact ?? ''] ?? 4) - (IMPACT_ORDER[b.impact ?? ''] ?? 4) || b.elements.length - a.elements.length;

export interface ReportOptions {
  /** Limit to these jurisdictions. Default: all. */
  jurisdictions?: Jurisdiction[];
}

/** Turn raw axe results into a legal-compliance report. Pure: no browser needed. */
export function buildReport(axe: AxeResults, meta: { title?: string } = {}, opts: ReportOptions = {}): Report {
  const laws = opts.jurisdictions ? LAWS.filter((l) => opts.jurisdictions!.includes(l.jurisdiction)) : LAWS;
  const violations = axe.violations.map((r) => toIssue(r, laws)).sort(byImpact);
  const needsReview = axe.incomplete.map((r) => toIssue(r, laws)).sort(byImpact);

  const lawResults: LawResult[] = laws.map((l) => {
    const issues = violations.filter((v) => v.laws.some((x) => x.id === l.id));
    const failing = [...new Set(issues.flatMap((i) => i.wcag.filter((sc) => lawCovers(l, sc)).map((sc) => sc.id)))].sort(
      (a, b) => a.localeCompare(b, undefined, { numeric: true }),
    );
    return {
      id: l.id,
      shortName: l.shortName,
      jurisdiction: l.jurisdiction,
      region: l.region,
      name: l.name,
      appliesTo: l.appliesTo,
      standard: l.standard,
      notes: l.notes,
      source: l.source,
      status: issues.length ? 'fail' : 'no-automated-failures',
      failingCriteria: failing,
      issueCount: issues.length,
    };
  });

  const impacts = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  for (const v of violations) if (v.impact) impacts[v.impact]++;

  return {
    url: axe.url,
    title: meta.title ?? '',
    scannedAt: axe.timestamp,
    engine: { name: 'axe-core', version: axe.testEngine.version },
    summary: {
      violations: violations.length,
      failingElements: violations.reduce((n, v) => n + v.elements.length, 0),
      needsReview: needsReview.length,
      passes: axe.passes.length,
      byImpact: impacts,
      lawsFailed: lawResults.filter((l) => l.status === 'fail').length,
    },
    laws: lawResults,
    violations,
    needsReview,
    disclaimer: DISCLAIMER,
  };
}
