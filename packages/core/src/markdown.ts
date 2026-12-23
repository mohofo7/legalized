import { READINESS_LABEL, readinessSummary, type Readiness } from './readiness.js';
import { keyboardSummary } from './keyboard-rules.js';
import type { Alert, FailingElement, Issue, Report, SiteInfo } from './report.js';

export interface MarkdownOptions {
  /** Max elements listed per issue. Default 5. */
  maxElements?: number;
  /** Include best-practice and needs-review sections. Default true. */
  includeAdvisory?: boolean;
}

function issueMd(v: Issue, n: number, max: number, noun?: string): string {
  const lines = [`### ${n}. ${v.title} (${v.impact ?? 'unrated'}, ${v.elements.length} element${v.elements.length === 1 ? '' : 's'})`];
  lines.push(`- **Rule:** \`${v.ruleId}\``);
  if (v.wcag.length) lines.push(`- **WCAG:** ${v.wcag.map((c) => `${c.id} ${c.title} (Level ${c.level})`).join('; ')}`);
  if (v.laws.length) lines.push(`- **Laws breached:** ${v.laws.map((l) => l.shortName).join(', ')}`);
  lines.push(`- **What failed:** ${v.description}`);
  lines.push(`- **How to fix:** ${v.fix}`);
  lines.push(`- **Where:**`);
  for (const e of v.elements.slice(0, max)) {
    lines.push(`  - \`${e.target.join(' > ')}\` — \`${e.html.replace(/\s+/g, ' ').slice(0, 200)}\``);
    const why = e.failureSummary.split('\n').slice(1).join(' ').trim();
    if (why) lines.push(`    - ${why}`);
    if (e.pages) lines.push(`    - ${onPages(e, 3, noun)}`);
  }
  if (v.elements.length > max) lines.push(`  - …and ${v.elements.length - max} more`);
  lines.push(`- **Reference:** ${v.helpUrl}`);
  return lines.join('\n');
}

function alertMd(a: Alert, n: number, max: number, noun?: string): string {
  const lines = [`### A${n}. ${a.title} (${a.elements.length} element${a.elements.length === 1 ? '' : 's'})`];
  lines.push(`- **Rule:** \`${a.ruleId}\`${a.source === 'axe' ? ' (axe-core, undecided)' : ''}`);
  if (a.wcag.length) lines.push(`- **WCAG at stake:** ${a.wcag.map((c) => `${c.id} ${c.title} (Level ${c.level})`).join('; ')}`);
  if (a.laws.length) lines.push(`- **Laws at stake:** ${a.laws.map((l) => l.shortName).join(', ')}`);
  lines.push(`- **Why flagged:** ${a.description}`);
  lines.push(`- **How to check:** ${a.verify}`);
  if (a.fix !== a.verify) lines.push(`- **How to fix:** ${a.fix}`);
  lines.push(`- **Where:**`);
  for (const e of a.elements.slice(0, max)) {
    lines.push(`  - \`${e.target.join(' > ')}\` — \`${e.html.replace(/\s+/g, ' ').slice(0, 200)}\``);
    const note = a.source === 'heuristic' ? e.failureSummary : e.failureSummary.split('\n').slice(1).join(' ').trim();
    if (note) lines.push(`    - ${note}`);
    if (e.pages) lines.push(`    - ${onPages(e, 3, noun)}`);
  }
  if (a.elements.length > max) lines.push(`  - …and ${a.elements.length - max} more`);
  return lines.join('\n');
}

/** "On 12 pages: a, b, c and 9 more". Empty for a single-page report. */
export function onPages(e: FailingElement, max = 3, noun = 'page'): string {
  if (!e.pages) return '';
  const more = e.pages.length - max;
  return `On ${e.pages.length} ${noun}${e.pages.length === 1 ? '' : 's'}: ${e.pages.slice(0, max).join(', ')}${more > 0 ? ` and ${more} more` : ''}`;
}

function siteMd(s: SiteInfo): string[] {
  return [
    '',
    s.journey ? `## Steps checked (${s.pages.length})` : `## Pages scanned (${s.pages.length} of ${s.found} found)`,
    `An element that is identical on several ${s.journey ? 'steps' : 'pages'}, such as a shared header, counts once.`,
    '',
    `| ${s.journey ? 'Step' : 'Page'} | Legal issues | Alerts |`,
    '|---|---|---|',
    ...s.pages.map((p) => `| ${p.step ? `${p.step.replace(/\|/g, '\\|')} (${p.url})` : p.url} | ${p.legalIssues} | ${p.alerts} |`),
    ...(s.skipped.length ? ['', `### Not tested (${s.skipped.length})`, ...s.skipped.map((p) => `- ${p.url}: ${p.reason}`)] : []),
  ];
}

function readinessMd(r: Readiness): string[] {
  return [
    '',
    `## Ready for ${r.standard}?`,
    `${readinessSummary(r)} This does not change the verdicts above.`,
    '',
    r.status,
    '',
    ...r.items.map(
      (i) => `- **${i.id} ${i.title}:** ${READINESS_LABEL[i.status]}${i.ruleIds.length ? ` (${i.ruleIds.map((x) => `\`${x}\``).join(', ')})` : ''}. ${i.verify}`,
    ),
  ];
}

/** Compact Markdown rendering of a report, for agents, PR comments and copy/paste. */
export function toMarkdown(r: Report, opts: MarkdownOptions = {}): string {
  const max = opts.maxElements ?? 5;
  const noun = r.site?.journey ? 'step' : 'page';
  const legal = r.violations.filter((v) => !v.bestPractice);
  const practice = r.violations.filter((v) => v.bestPractice);
  const out = [
    `# Accessibility law report: ${r.title || r.url}${r.site?.journey ? ` (journey, ${r.site.pages.length} steps)` : r.site ? ' (whole site)' : ''}`,
    `${r.url} — scanned ${r.scannedAt} with axe-core ${r.engine.version}`,
    '',
    '## Law verdicts',
    '| Law | Jurisdiction | Verdict | Failing WCAG |',
    '|---|---|---|---|',
    ...r.laws.map(
      (l) =>
        `| ${l.shortName} | ${l.region ? `${l.jurisdiction}/${l.region}` : l.jurisdiction} | ${l.status === 'fail' ? '**Breached**' : 'No automated failures'} | ${l.failingCriteria.join(', ')} |`,
    ),
    ...(r.site ? siteMd(r.site) : []),
    ...(r.keyboard ? ['', `**Keyboard test:** ${keyboardSummary(r.keyboard, !!r.site)}`] : []),
    '',
    `## Issues that breach a law (${legal.length})`,
    legal.length ? legal.map((v, i) => issueMd(v, i + 1, max, noun)).join('\n\n') : 'None found by automated checks.',
  ];
  if (opts.includeAdvisory !== false) {
    if (r.readiness) out.push(...readinessMd(r.readiness));
    if (practice.length) out.push('', `## Best practices (${practice.length})`, practice.map((v, i) => issueMd(v, i + 1, max, noun)).join('\n\n'));
    if (r.alerts.length)
      out.push(
        '',
        `## Alerts: check by hand (${r.alerts.length})`,
        'Not proven failures. Each one is a common barrier that no tool can decide; if confirmed, it breaches the WCAG criteria and laws listed.',
        '',
        r.alerts.map((a, i) => alertMd(a, i + 1, max, noun)).join('\n\n'),
      );
  }
  out.push('', `_${r.disclaimer}_`);
  return out.join('\n');
}
