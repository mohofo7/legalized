import type { Issue, LawResult, Report } from '@legalized/core/report';

type Child = Node | string | null | undefined | false;

/** Build DOM without innerHTML: report text comes from untrusted pages. */
export function h(tag: string, attrs: Record<string, string> = {}, ...children: Child[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const c of children) if (c) el.append(c);
  return el;
}

const JUR: Record<string, string> = { EU: 'EU', US: 'US', CA: 'Canada' };
const IMPACT: Record<string, string> = { critical: 'Critical', serious: 'Serious', moderate: 'Moderate', minor: 'Minor' };

export interface RenderHooks {
  /** Outline and scroll to an element in the scanned page. */
  highlight(target: string[]): void;
  /** Copy text to the clipboard. */
  copy(text: string): Promise<void>;
  markdown(): string;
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

function issue(v: Issue, hooks: RenderHooks): HTMLElement {
  const where = h('ol', { class: 'nodes' });
  for (const e of v.elements.slice(0, 20)) {
    const sel = e.target.join(' › ');
    where.append(
      h(
        'li',
        {},
        h('code', { class: 'selector' }, sel),
        (() => {
          const b = h('button', { type: 'button', class: 'link' }, 'Show on page');
          b.addEventListener('click', () => hooks.highlight(e.target));
          return b;
        })(),
        h('pre', { class: 'snippet' }, h('code', {}, e.html)),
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
        h('span', { class: `impact impact-${v.impact ?? 'none'}` }, IMPACT[v.impact ?? ''] ?? 'Unrated'),
        h('span', { class: 'issue-title' }, v.title),
        h('span', { class: 'count' }, `${v.elements.length} element${v.elements.length === 1 ? '' : 's'}`),
      ),
      h(
        'dl',
        { class: 'facts' },
        h('dt', {}, 'What failed'),
        h('dd', {}, v.description),
        h('dt', {}, 'How to fix'),
        h('dd', { class: 'fix' }, v.fix, ' ', help),
        h('dt', {}, 'WCAG'),
        h('dd', {}, v.wcag.length ? v.wcag.map((c) => `${c.id} ${c.title} (${c.level})`).join('; ') : 'Best practice'),
        v.laws.length ? h('dt', {}, 'Laws') : null,
        v.laws.length ? h('dd', {}, v.laws.map((l) => l.shortName).join(', ')) : null,
      ),
      h('h4', {}, 'Where'),
      where,
    ),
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
  return h(
    'div',
    {},
    h(
      'section',
      { 'aria-labelledby': 'v-title' },
      h('h2', { id: 'v-title' }, `${r.summary.lawsFailed} of ${r.laws.length} laws breached`),
      h('ul', { class: 'verdicts' }, ...r.laws.map(verdict)),
      h('p', { class: 'muted small' }, '“No automated failures” is not a pass. Test with a keyboard and a screen reader too.'),
    ),
    h(
      'section',
      { 'aria-labelledby': 'i-title' },
      h('h2', { id: 'i-title' }, `Issues that breach a law (${legal.length})`),
      legal.length ? h('ol', { class: 'issues' }, ...legal.map((v) => issue(v, hooks))) : h('p', { class: 'muted' }, 'None found by automated checks.'),
    ),
    advisory.length
      ? h('section', { 'aria-labelledby': 'b-title' }, h('h2', { id: 'b-title' }, `Best practices (${advisory.length})`), h('ol', { class: 'issues' }, ...advisory.map((v) => issue(v, hooks))))
      : null,
    r.needsReview.length
      ? h(
          'section',
          { 'aria-labelledby': 'r-title' },
          h('h2', { id: 'r-title' }, `Needs manual review (${r.needsReview.length})`),
          h('ol', { class: 'issues' }, ...r.needsReview.map((v) => issue(v, hooks))),
        )
      : null,
    h('div', { class: 'actions' }, copy),
    h('p', { class: 'muted small' }, r.disclaimer),
  );
}
