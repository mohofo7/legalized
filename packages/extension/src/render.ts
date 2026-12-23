import { onPages } from '@legalized/core/markdown';
import { READINESS_LABEL, readinessSummary, type Readiness } from '@legalized/core/readiness';
import type { Alert, Issue, LawResult, Report, SiteInfo } from '@legalized/core/report';

type Child = Node | string | null | undefined | false;

/** Build DOM without innerHTML: report text comes from untrusted pages. */
export function h(tag: string, attrs: Record<string, string> = {}, ...children: Child[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const c of children) if (c) el.append(c);
  return el;
}

const JUR: Record<string, string> = { EU: 'EU', US: 'US', CA: 'Canada', UK: 'UK', AU: 'Australia', NO: 'Norway', CH: 'Switzerland', JP: 'Japan' };
const IMPACT: Record<string, string> = { critical: 'Critical', serious: 'Serious', moderate: 'Moderate', minor: 'Minor' };

export interface RenderHooks {
  /** Outline and scroll to an element in the scanned page. Left out when that page is no longer open. */
  highlight?(target: string[]): void;
  /** Copy text to the clipboard. */
  copy(text: string): Promise<void>;
  markdown(): string;
  /** Show or hide the inline page view; returns whether it is now shown. */
  toggleOverlay?(): Promise<boolean>;
}

function verdict(l: LawResult): HTMLElement {
  const fail = l.status === 'fail';
  return h(
    'li',
    { class: `verdict${fail ? ' is-fail' : ''}` },
    h('span', { class: 'verdict-law' }, l.shortName),
    h('span', { class: 'verdict-region' }, l.region ?? JUR[l.jurisdiction] ?? l.jurisdiction),
    h('span', { class: 'verdict-state' }, fail ? `Breached: ${l.failingCriteria.join(', ')}` : 'No automated failures'),
  );
}

function issue(v: Issue | Alert, hooks: RenderHooks): HTMLElement {
  const alert = 'verify' in v;
  const where = h('ol', { class: 'nodes' });
  for (const e of v.elements.slice(0, 20)) {
    const sel = e.target.join(' › ');
    where.append(
      h(
        'li',
        {},
        h('code', { class: 'selector' }, sel),
        hooks.highlight &&
          (() => {
            const b = h('button', { type: 'button', class: 'link' }, 'Show on page');
            b.addEventListener('click', () => hooks.highlight!(e.target));
            return b;
          })(),
        e.pages ? h('p', { class: 'small' }, onPages(e, 5, 'step')) : null,
        h('pre', { class: 'snippet' }, h('code', {}, e.html)),
        alert && 'source' in v && v.source === 'heuristic' && e.failureSummary ? h('p', { class: 'muted small' }, e.failureSummary) : null,
      ),
    );
  }
  if (v.elements.length > 20) where.append(h('li', { class: 'muted' }, `…and ${v.elements.length - 20} more`));
  const help = h('a', { href: v.helpUrl, target: '_blank', rel: 'noopener' }, 'Rule details');
  return h(
    'li',
    { class: 'issue' },
    h(
      'details',
      {},
      h(
        'summary',
        {},
        alert ? h('span', { class: 'impact impact-alert' }, 'Check') : h('span', { class: `impact impact-${v.impact ?? 'none'}` }, IMPACT[v.impact ?? ''] ?? 'Unrated'),
        h('span', { class: 'issue-title' }, v.title),
        h('span', { class: 'count' }, `${v.elements.length} element${v.elements.length === 1 ? '' : 's'}`),
      ),
      h(
        'dl',
        { class: 'facts' },
        h('dt', {}, alert ? 'Why flagged' : 'What failed'),
        h('dd', {}, v.description),
        alert ? h('dt', {}, 'How to check') : null,
        alert ? h('dd', { class: 'fix' }, v.verify) : null,
        alert && v.fix === v.verify ? null : h('dt', {}, 'How to fix'),
        alert && v.fix === v.verify ? null : h('dd', { class: 'fix' }, v.fix, ' ', v.helpUrl ? help : null),
        h('dt', {}, 'WCAG'),
        h('dd', {}, v.wcag.length ? v.wcag.map((c) => `${c.id} ${c.title} (${c.level})`).join('; ') : 'Best practice'),
        v.laws.length ? h('dt', {}, alert ? 'Laws at stake' : 'Laws') : null,
        v.laws.length ? h('dd', {}, v.laws.map((l) => l.shortName).join(', ')) : null,
      ),
      h('h4', {}, 'Where'),
      where,
    ),
  );
}

function readiness(r: Readiness): HTMLElement {
  return h(
    'section',
    { 'aria-labelledby': 'n-title' },
    h('h2', { id: 'n-title' }, `Ready for ${r.standard}?`),
    h('p', { class: 'muted small' }, `${readinessSummary(r)} This does not change the verdicts.`),
    h('p', { class: 'muted small' }, r.status),
    h(
      'ul',
      { class: 'issues readiness' },
      ...r.items.map((i) =>
        h(
          'li',
          { class: 'issue' },
          h(
            'details',
            {},
            h('summary', {}, h('span', { class: `impact${i.status === 'fail' ? ' impact-alert' : ''}` }, READINESS_LABEL[i.status]), h('span', { class: 'issue-title' }, `${i.id} ${i.title}`)),
            h('p', { class: 'fix' }, i.verify),
          ),
        ),
      ),
    ),
  );
}

/** The steps of a journey, then what could not be checked. */
function steps(s: SiteInfo): HTMLElement {
  return h(
    'section',
    { 'aria-labelledby': 's-title' },
    h('h2', { id: 's-title' }, `Steps checked (${s.pages.length})`),
    h('p', { class: 'muted small' }, 'An element that is the same on several steps, such as a shared header, counts once in the lists below.'),
    h(
      'table',
      { class: 'steps-table' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Step'), h('th', { scope: 'col' }, 'Legal issues'), h('th', { scope: 'col' }, 'Alerts'))),
      h(
        'tbody',
        {},
        ...s.pages.map((p) =>
          h('tr', {}, h('th', { scope: 'row' }, p.step ?? p.title, h('span', { class: 'address' }, p.url)), h('td', p.legalIssues ? { class: 'has' } : {}, String(p.legalIssues)), h('td', {}, String(p.alerts))),
        ),
      ),
    ),
    s.skipped.length ? h('h3', {}, `Not checked (${s.skipped.length})`) : null,
    s.skipped.length ? h('ul', { class: 'skipped' }, ...s.skipped.map((p) => h('li', {}, h('strong', {}, p.url), ` ${p.reason}`))) : null,
  );
}

export function renderReport(r: Report, hooks: RenderHooks): HTMLElement {
  const legal = r.violations.filter((v) => !v.bestPractice);
  const advisory = r.violations.filter((v) => v.bestPractice);
  const copy = h('button', { type: 'button', class: 'secondary' }, 'Copy report as Markdown');
  copy.addEventListener('click', async () => {
    await hooks.copy(hooks.markdown());
    copy.textContent = 'Copied';
    setTimeout(() => (copy.textContent = 'Copy report as Markdown'), 2000);
  });
  let overlay: HTMLElement | null = null;
  if (hooks.toggleOverlay) {
    overlay = h('button', { type: 'button', class: 'secondary', 'aria-pressed': 'true' }, 'Page view on');
    overlay.addEventListener('click', async () => {
      const on = await hooks.toggleOverlay!();
      overlay!.setAttribute('aria-pressed', String(on));
      overlay!.textContent = on ? 'Page view on' : 'Page view off';
    });
  }
  return h(
    'div',
    {},
    overlay
      ? h('p', { class: 'overlay-note' }, overlay, h('span', { class: 'muted small' }, ' Markers, structure, keyboard order and contrast are drawn on the page.'))
      : null,
    h(
      'section',
      { 'aria-labelledby': 'v-title' },
      h('h2', { id: 'v-title' }, `${r.summary.lawsFailed} of ${r.laws.length} laws breached`),
      h('ul', { class: 'verdicts' }, ...r.laws.map(verdict)),
      h('p', { class: 'muted small' }, '“No automated failures” is not a pass. Test with a keyboard and a screen reader too.'),
    ),
    r.site ? steps(r.site) : null,
    h(
      'section',
      { 'aria-labelledby': 'i-title' },
      h('h2', { id: 'i-title' }, `Issues that breach a law (${legal.length})`),
      legal.length ? h('ol', { class: 'issues' }, ...legal.map((v) => issue(v, hooks))) : h('p', { class: 'muted' }, 'None found by automated checks.'),
    ),
    advisory.length
      ? h('section', { 'aria-labelledby': 'b-title' }, h('h2', { id: 'b-title' }, `Best practices (${advisory.length})`), h('ol', { class: 'issues' }, ...advisory.map((v) => issue(v, hooks))))
      : null,
    r.alerts.length
      ? h(
          'section',
          { 'aria-labelledby': 'r-title' },
          h('h2', { id: 'r-title' }, `Alerts: check by hand (${r.alerts.length})`),
          h('p', { class: 'muted small' }, 'Not proven failures. Likely barriers no tool can decide. If one is confirmed, it breaches the laws listed.'),
          h('ol', { class: 'issues' }, ...r.alerts.map((v) => issue(v, hooks))),
        )
      : null,
    r.readiness ? readiness(r.readiness) : null,
    h('div', { class: 'actions' }, copy),
    h('p', { class: 'muted small' }, r.disclaimer),
  );
}
