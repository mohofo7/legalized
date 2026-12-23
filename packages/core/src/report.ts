import type { AxeResults, ImpactValue, NodeResult, Result } from 'axe-core';
import { ALERT_RULES, AXE_VERIFY } from './alerts.js';
import { FIXES } from './fixes.js';
import { KEYBOARD_RULES, type KeyboardResult, type KeyboardRun } from './keyboard-rules.js';
import { LAWS, lawCovers, type Jurisdiction, type Law } from './laws.js';
import type { Box, PageMap, RawAlert } from './page.js';
import { readiness, type Readiness } from './readiness.js';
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
  /** For color-contrast results: measured and required ratio and the colors axe found. */
  contrast?: { ratio: number; required: number; foreground: string; background: string };
  /** Position in the page (document CSS px), when the scan captured a page view. */
  box?: Box;
  /** In a whole-site report: the pages this same element appears on. In a journey report: the steps. */
  pages?: string[];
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
  /** No selected law requires it today: good practice, not a legal requirement. */
  bestPractice: boolean;
  elements: FailingElement[];
}

/** Something a person must check by hand. Not a proven failure; if confirmed, it breaches the listed WCAG criteria and laws. */
export interface Alert extends Issue {
  /** How to check it by hand. */
  verify: string;
  /** axe: the engine could not decide ("incomplete"). heuristic: a legalized pattern check. */
  source: 'axe' | 'heuristic';
}

/** A screenshot of the page with its structure, for visual overlays. */
export interface PageView extends Omit<PageMap, 'boxes'> {
  /** data: URL of a full-page JPEG, cut at height. */
  screenshot: string;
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

export interface SitePage {
  url: string;
  title: string;
  /** In a journey report: the step's name, e.g. "3. Payment". */
  step?: string;
  /** Issues on this page that breach a law. */
  legalIssues: number;
  alerts: number;
}

export interface SiteInfo {
  pages: SitePage[];
  /** Pages that were tried but not tested, and why. Not a pass. */
  skipped: { url: string; reason: string }[];
  /** Distinct pages discovered on the site, including those over the page limit. */
  found: number;
  /** The pages are the steps of one journey, such as a checkout, in the order they were taken. Steps can share an address. */
  journey?: boolean;
}

export interface Report {
  url: string;
  title: string;
  scannedAt: string;
  engine: { name: 'axe-core'; version: string };
  summary: {
    violations: number;
    failingElements: number;
    /** Items a person must check by hand. */
    alerts: number;
    /** Checks passed. In a whole-site report, the total over all pages. */
    passes: number;
    byImpact: Record<'critical' | 'serious' | 'moderate' | 'minor', number>;
    lawsFailed: number;
  };
  laws: LawResult[];
  /** How the page measures up to a coming standard. Present when a selected law has one. */
  readiness?: Readiness;
  violations: Issue[];
  /** Things a person must check by hand: undecided axe checks plus heuristic pattern checks. */
  alerts: Alert[];
  /** How far the keyboard test got. Its findings are in violations and alerts. */
  keyboard?: KeyboardResult;
  /** Present when the scan was asked for a page view (screenshot plus structure). */
  page?: PageView;
  /** Link targets on the page, when the scan was asked for links. */
  links?: string[];
  /** In a journey: this step's name. mergeReports uses it instead of the address to say where an element is. */
  step?: string;
  /** Present in a whole-site or journey report. */
  site?: SiteInfo;
  disclaimer: string;
}

export const DISCLAIMER =
  'Automated testing finds only part of all accessibility barriers (commonly estimated at 30–50%). ' +
  'A clean result does not prove legal compliance; manual and assistive-technology testing is still required. This report is not legal advice.';

const IMPACT_ORDER: Record<string, number> = { critical: 0, serious: 1, moderate: 2, minor: 3 };

function contrastOf(n: NodeResult): FailingElement['contrast'] {
  const d = [...n.any, ...n.all, ...n.none].find((c) => c.id === 'color-contrast' || c.id === 'color-contrast-enhanced')?.data as
    | { contrastRatio?: number; expectedContrastRatio?: string; fgColor?: string; bgColor?: string }
    | undefined;
  if (!d?.contrastRatio || !d.expectedContrastRatio) return undefined;
  return { ratio: d.contrastRatio, required: parseFloat(d.expectedContrastRatio), foreground: d.fgColor ?? '', background: d.bgColor ?? '' };
}

const lawRefs = (laws: Law[], wcag: SuccessCriterion[]): LawRef[] =>
  laws.filter((l) => wcag.some((sc) => lawCovers(l, sc))).map(({ id, shortName, jurisdiction, region }) => ({ id, shortName, jurisdiction, region }));

function toIssue(r: Result, laws: Law[]): Issue {
  const wcag = [...new Set(r.tags.map(scFromAxeTag).filter((x): x is string => x !== null))].map((id) => WCAG[id]!);
  const breached = lawRefs(laws, wcag);
  return {
    ruleId: r.id,
    impact: r.impact ?? null,
    title: r.help,
    description: r.description,
    fix: FIXES[r.id] ?? r.help,
    helpUrl: r.helpUrl,
    wcag,
    laws: breached,
    bestPractice: breached.length === 0,
    elements: r.nodes.map((n) => {
      const contrast = contrastOf(n);
      return { target: n.target.map(String), html: n.html, failureSummary: n.failureSummary ?? '', ...(contrast && { contrast }) };
    }),
  };
}

function heuristicAlert(a: RawAlert, laws: Law[]): Alert | null {
  const rule = ALERT_RULES[a.id];
  if (!rule) return null;
  const wcag = rule.wcag.map((id) => WCAG[id]!);
  const breached = lawRefs(laws, wcag);
  return {
    ruleId: a.id,
    impact: null,
    title: rule.title,
    description: rule.description,
    fix: rule.verify,
    verify: rule.verify,
    helpUrl: wcag[0]?.url ?? '',
    wcag,
    laws: breached,
    bestPractice: breached.length === 0,
    elements: a.nodes.map((n) => ({ target: n.target, html: n.html, failureSummary: n.note ?? '', ...(n.box && { box: n.box }) })),
    source: 'heuristic',
  };
}

function keyboardIssue(a: RawAlert, laws: Law[]): Issue | null {
  const rule = KEYBOARD_RULES[a.id];
  if (!rule) return null;
  const wcag = rule.wcag.map((id) => WCAG[id]!);
  const breached = lawRefs(laws, wcag);
  return {
    ruleId: a.id,
    impact: rule.impact,
    title: rule.title,
    description: rule.description,
    fix: rule.fix,
    helpUrl: wcag[0]!.url,
    wcag,
    laws: breached,
    bestPractice: breached.length === 0,
    // Same shape as axe's summaries: a heading line, then the reason.
    elements: a.nodes.map((n) => ({ target: n.target, html: n.html, failureSummary: `Keyboard test:\n  ${n.note ?? ''}`, ...(n.box && { box: n.box }) })),
  };
}

/** The same rule can come from two checks: put its elements together. */
function joinAlerts(list: RawAlert[]): RawAlert[] {
  const rules = new Map<string, RawAlert>();
  for (const a of list) rules.set(a.id, { id: a.id, nodes: [...(rules.get(a.id)?.nodes ?? []), ...a.nodes] });
  return [...rules.values()];
}

export const byImpact = (a: Issue, b: Issue) =>
  (IMPACT_ORDER[a.impact ?? ''] ?? 4) - (IMPACT_ORDER[b.impact ?? ''] ?? 4) || b.elements.length - a.elements.length;

export const byLawsThenImpact = (a: Issue, b: Issue) => Number(b.laws.length > 0) - Number(a.laws.length > 0) || byImpact(a, b);

export interface ReportOptions {
  /** Limit to these jurisdictions. Default: all. */
  jurisdictions?: Jurisdiction[];
}

/** Law verdicts and totals for a set of findings: one page's, or a whole site's merged ones. */
export function verdicts(laws: Law[], violations: Issue[], alerts: Alert[], passes: number): Pick<Report, 'summary' | 'laws' | 'readiness'> {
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

  const next = readiness(laws, violations, alerts);

  return {
    summary: {
      violations: violations.length,
      failingElements: violations.reduce((n, v) => n + v.elements.length, 0),
      alerts: alerts.length,
      passes,
      byImpact: impacts,
      lawsFailed: lawResults.filter((l) => l.status === 'fail').length,
    },
    laws: lawResults,
    ...(next && { readiness: next }),
  };
}

/** Turn raw axe results into a legal-compliance report. Pure: no browser needed. */
export function buildReport(
  axe: AxeResults,
  meta: { title?: string; /** From collectAlerts() run in the page. */ alerts?: RawAlert[]; /** From testKeyboard(). */ keyboard?: KeyboardRun; page?: PageView } = {},
  opts: ReportOptions = {},
): Report {
  const laws = opts.jurisdictions ? LAWS.filter((l) => opts.jurisdictions!.includes(l.jurisdiction)) : LAWS;
  const { findings = [], ...keyboard } = meta.keyboard ?? {};
  const violations = [...axe.violations.map((r) => toIssue(r, laws)), ...findings.map((f) => keyboardIssue(f, laws)).filter((v): v is Issue => v !== null)].sort(byImpact);
  const alerts: Alert[] = [
    ...axe.incomplete.map((r): Alert => ({ ...toIssue(r, laws), verify: AXE_VERIFY[r.id] ?? `Check by hand: ${r.help}.`, source: 'axe' })),
    ...joinAlerts([...(meta.alerts ?? []), ...findings]).map((a) => heuristicAlert(a, laws)).filter((a): a is Alert => a !== null),
  ].sort(byLawsThenImpact);

  return {
    url: axe.url,
    title: meta.title ?? '',
    scannedAt: axe.timestamp,
    engine: { name: 'axe-core', version: axe.testEngine.version },
    ...verdicts(laws, violations, alerts, axe.passes.length),
    violations,
    alerts,
    ...(meta.keyboard && { keyboard: keyboard as KeyboardResult }),
    ...(meta.page && { page: meta.page }),
    disclaimer: DISCLAIMER,
  };
}
