import type { FailingElement, Issue, Report } from '@legalized/core/report';
import { mergeReports, type SiteReport } from '@legalized/core/site';

/** What the watcher in the page says about the step it sees. */
export interface StepInfo {
  /** Same key: the same step seen again, so the newer check replaces the older one. */
  key: string;
  name: string;
  url: string;
  /** Hosts of visible frames from other sites, which the checks cannot see into. */
  frames: string[];
  /** First step reported by a newly loaded page. */
  fresh: boolean;
}

export interface Step {
  key: string;
  name: string;
  frames: string[];
  report: Report;
}

export interface Gap {
  url: string;
  reason: string;
  /** The step's key, when it is known. */
  key?: string;
  /** Set while this tab shows a page the extension may not read. Cleared if the person allows it. */
  blockedTab?: number;
}

/** Kept in chrome.storage.session: memory only, gone when the browser closes. */
export interface Journey {
  tabs: number[];
  steps: Step[];
  skipped: Gap[];
  done: boolean;
}

/** From the watcher or the popup to the background script. */
export type ToBackground =
  | { type: 'start'; tabId: number }
  | { type: 'check'; tabId: number }
  | { type: 'step'; step: StepInfo }
  | { type: 'missed'; url: string }
  | { type: 'finish' }
  | { type: 'discard' };

/** From the background script to the watcher. */
export type ToPage = { type: 'status'; text: string; canFinish: boolean } | { type: 'stop' };

export const MAX_STEPS = 50;

export const getJourney = async (): Promise<Journey | undefined> => (await chrome.storage.session.get('journey')).journey as Journey | undefined;

export const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** The permission to ask for so a checkout can move between a shop's own subdomains. */
export function sitePattern(url: string): string {
  const host = new URL(url).hostname.replace(/^www\./, '');
  return /^[\d.]+$|^\[/.test(host) || !host.includes('.') ? `*://${host}/*` : `*://*.${host}/*`;
}

/**
 * Take out what the shopper typed and session tokens: checkout markup can carry names, addresses and card numbers.
 * shortcut: personal details printed as page text stay, except emails and long numbers; the report page warns about it.
 */
export const redact = (s: string): string =>
  s
    .replace(/(\bvalue=)"[^"]*("|$)/gi, '$1"…"')
    .replace(/(<textarea\b[^>]*>)[^<]+/gi, '$1…')
    .replace(/(\b(?:href|src|srcset|action|formaction)="[^"?]*\?)[^"]*/gi, '$1…')
    .replace(/[^\s@"'<>=:(]+@[^\s@"'<>)]+\.[a-z]{2,}/gi, '…@…')
    .replace(/\d(?:[ -]?\d){8,}/g, '…');

function redactReport(r: Report): Report {
  const element = (e: FailingElement): FailingElement => ({ ...e, target: e.target.map(redact), html: redact(e.html), failureSummary: redact(e.failureSummary) });
  const issue = <T extends Issue>(i: T): T => ({ ...i, elements: i.elements.map(element) });
  const u = new URL(r.url);
  return { ...r, url: redact(u.origin + u.pathname), title: redact(r.title), violations: r.violations.map(issue), alerts: r.alerts.map(issue) };
}

export const toStep = ({ key, name, frames }: StepInfo, report: Report): Step => ({ key, name: redact(name), frames, report: redactReport(report) });

/** One report for the whole journey. */
export function journeyReport(j: Journey): SiteReport {
  const reports = j.steps.map((s, i) => ({ ...s.report, step: `${i + 1}. ${s.name}` }));
  const frames = new Map<string, string>();
  j.steps.forEach((s, i) => s.frames.forEach((f) => frames.has(f) || frames.set(f, reports[i]!.step)));
  const skipped = [
    ...j.skipped.map(({ url, reason }) => ({ url, reason })),
    ...[...frames].map(([url, step]) => ({
      url,
      reason: `Embedded in “${step}”. Browsers keep other sites’ frames closed to this check. Test it by hand, or ask its provider for an accessibility report.`,
    })),
  ];
  return mergeReports(reports, { skipped, journey: true });
}
