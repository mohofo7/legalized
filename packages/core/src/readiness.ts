import type { Law, NextStandard } from './laws.js';
import type { Alert, Issue, LawRef } from './report.js';
import { WCAG, inConformanceTarget } from './wcag.js';

export interface ReadinessItem {
  /** WCAG criterion ("2.5.8"), or the standard's own clause when it is not a WCAG criterion ("9.7"). */
  id: string;
  title: string;
  url: string;
  /**
   * "fail": automated checks found failures. "check": something was found that a person must judge.
   * "no-automated-failures": tested, nothing found. "manual": no automated check exists, so nothing is known yet.
   */
  status: 'fail' | 'check' | 'no-automated-failures' | 'manual';
  /** How to check it by hand. */
  verify: string;
  /** Rules behind a "fail" or "check", to find the elements in report.violations or report.alerts. */
  ruleIds: string[];
}

/** What a coming standard adds to what the selected laws require today. Never part of a law verdict. */
export interface Readiness {
  standard: string;
  /** Legal status and expected date, in plain words. */
  status: string;
  source: string;
  laws: LawRef[];
  /** Only the new requirements. Everything the laws require today still applies. */
  items: ReadinessItem[];
}

/** Criteria axe-core tests, so finding nothing means something. */
const AUTOMATED = ['2.5.8'];

const VERIFY: Record<string, string> = {
  '2.4.11':
    'Tab through the page. The focused element must never be completely hidden behind a sticky header, cookie banner or chat widget. Fix with scroll-padding, or by making the overlay dismissible.',
  '2.5.7':
    'Find everything that works by dragging: sliders, sortable lists, maps, carousels. Each needs a way to do the same with single clicks or taps, such as buttons.',
  '2.5.8': 'Measure small buttons, icons and links. Each needs 24×24 CSS px, or enough space around it. Links inside a sentence are exempt.',
  '3.2.6': 'If several pages offer help (contact details, chat, a help link), check that it comes in the same order relative to the other content on each page.',
  '3.3.7':
    'Go through each multi-step form. Information already given in the same process must be filled in or selectable, not asked for again, unless it is needed for security.',
  '3.3.8':
    'Log in using only a password manager and paste. No step may depend on memory, copying characters by hand or solving a puzzle unless there is another way. Do not block paste.',
  '9.7':
    'Turn on forced colors or high contrast, larger text and a larger pointer in the system or browser settings. The page must follow them, not block or override them.',
};

/** The coming standard for these laws and how the findings measure up to what it adds. Undefined when none is coming. */
export function readiness(laws: Law[], violations: Issue[], alerts: Alert[]): Readiness | undefined {
  const affected = laws.filter((l): l is Law & { next: NextStandard } => !!l.next);
  const first = affected[0];
  if (!first) return undefined;
  const { standard, status, source, wcag, adds = [] } = first.next;
  const rules = (list: Issue[], id: string) => list.filter((v) => v.wcag.some((c) => c.id === id)).map((v) => v.ruleId);
  const added = Object.values(WCAG).filter(
    (sc) => inConformanceTarget(sc, wcag.version, wcag.level) && !inConformanceTarget(sc, first.wcag.version, first.wcag.level),
  );
  return {
    standard,
    status,
    source,
    laws: affected.map(({ id, shortName, jurisdiction, region }) => ({ id, shortName, jurisdiction, region })),
    items: [...added, ...adds].map(({ id, title, url }): ReadinessItem => {
      const failed = rules(violations, id);
      const flagged = rules(alerts, id);
      return {
        id,
        title,
        url,
        status: failed.length ? 'fail' : flagged.length ? 'check' : AUTOMATED.includes(id) ? 'no-automated-failures' : 'manual',
        verify: VERIFY[id] ?? '',
        ruleIds: [...failed, ...flagged],
      };
    }),
  };
}

/** One line for the top of a readiness section. */
export function readinessSummary(r: Readiness): string {
  const n = (s: ReadinessItem['status']) => r.items.filter((i) => i.status === s).length;
  const failed = n('fail');
  const byHand = n('check') + n('manual');
  return `${r.standard} adds ${r.items.length} requirements for ${r.laws.map((l) => l.shortName).join(' and ')}. Automated checks found failures in ${failed || 'none'} of them; ${byHand} must be checked by hand.`;
}

export const READINESS_LABEL: Record<ReadinessItem['status'], string> = {
  fail: 'Fails',
  check: 'Check findings',
  'no-automated-failures': 'No automated failures',
  manual: 'Check by hand',
};
