import type { Alert, Issue } from '@legalized/core';

const IMPACT_LABEL: Record<string, string> = { critical: 'Critical', serious: 'Serious', moderate: 'Moderate', minor: 'Minor' };
// Critical is a solid accent field, serious accent text, moderate ink, minor dim: the weight drops with the impact.
const IMPACT_CLASS: Record<string, string> = {
  critical: 'bg-accent text-on-accent border-accent',
  serious: 'text-accent-text border-accent',
  moderate: 'text-ink border-ink',
  minor: 'text-ink/70 border-ink/40 border',
};
const nf = new Intl.NumberFormat('en');
const pageCount = (n: number) => `${nf.format(n)} page${n === 1 ? '' : 's'}`;
type El = Issue['elements'][number];

const Element = ({ e }: { e: El }) => (
  <li className="flex flex-col gap-2 border-b border-ink/20 py-3 last:border-b-0">
    <code className="font-mono text-[0.8125rem] break-all text-accent-text">{e.target.join(' › ')}</code>
    <pre className="m-0 overflow-x-auto bg-ink/5 p-3 font-mono text-[0.8125rem] leading-relaxed whitespace-pre-wrap break-all">
      <code>{e.html}</code>
    </pre>
    {e.contrast && (
      <p className="m-0 text-[0.9375rem]">
        Contrast <strong>{e.contrast.ratio}:1</strong>, needs {e.contrast.required}:1
      </p>
    )}
    {e.failureSummary && <p className="m-0 text-[0.9375rem] whitespace-pre-line">{e.failureSummary}</p>}
    {e.pages && (
      <details>
        <summary className="cursor-pointer text-[0.9375rem] font-bold">On {pageCount(e.pages.length)}</summary>
        <ul className="m-0 list-none p-0 font-mono text-[0.8125rem]">
          {e.pages.map((p) => (
            <li key={p} className="py-1 break-all">
              <a href={p}>{p}</a>
            </li>
          ))}
        </ul>
      </details>
    )}
  </li>
);

/** One finding: an issue (proven failure) or an alert (check by hand). */
export function IssueItem({ v, n, idPrefix }: { v: Issue | Alert; n: number; idPrefix: 'issue' | 'bp' | 'alert' }) {
  const id = `${idPrefix}-${n}`;
  const alert = 'verify' in v;
  const heuristic = alert && v.source === 'heuristic';
  const shown = v.elements.slice(0, 5);
  const rest = v.elements.slice(5);
  const count = `${nf.format(v.elements.length)} element${v.elements.length === 1 ? '' : 's'}`;
  const pages = new Set(v.elements.flatMap((e) => e.pages ?? [])).size;
  return (
    <li className="issue scroll-mt-24 border-b-2 border-ink py-8 target:bg-accent/5" id={id}>
      <article aria-labelledby={`${id}-t`} className="grid gap-4 lg:grid-cols-12 lg:gap-8">
        <div className="flex flex-wrap items-center gap-2 lg:col-span-2 lg:flex-col lg:items-start">
          {alert ? (
            <>
              <span className="tag">Check</span>
              <span className="border-2 border-ink px-1.5 font-mono text-[0.8125rem] font-bold" aria-hidden="true">
                A{n}
              </span>
            </>
          ) : (
            <>
              <span className={`label inline-block border-2 px-2 py-0.5 ${IMPACT_CLASS[v.impact ?? ''] ?? 'border-ink'}`}>
                {IMPACT_LABEL[v.impact ?? ''] ?? 'Unrated'}
              </span>
              {idPrefix === 'issue' && (
                <span className="bg-ink px-1.5 font-mono text-[0.8125rem] font-bold text-paper" aria-hidden="true">
                  {n}
                </span>
              )}
            </>
          )}
          <span className="text-[0.875rem] text-ink/70">
            {count}
            {pages > 0 && ` on ${pageCount(pages)}`}
          </span>
        </div>
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-10">
          <h3 id={`${id}-t`} className="m-0 text-title">
            {v.title}
          </h3>
          <dl className="m-0 grid gap-x-6 gap-y-3 sm:grid-cols-[10rem_1fr]">
            <dt className="label pt-1">{alert ? 'Why flagged' : 'What failed'}</dt>
            <dd className="m-0">{v.description}</dd>
            {alert && (
              <>
                <dt className="label pt-1">How to check</dt>
                <dd className="m-0 border-l-4 border-ink pl-3 font-medium">{v.verify}</dd>
              </>
            )}
            {!heuristic && (
              <>
                <dt className="label pt-1">How to fix</dt>
                <dd className="m-0 border-l-4 border-accent pl-3 font-medium">
                  {v.fix}{' '}
                  <a href={v.helpUrl}>
                    Rule details<span className="sr-only">: {v.ruleId}</span>
                  </a>
                </dd>
              </>
            )}
            <dt className="label pt-1">WCAG</dt>
            <dd className="m-0">
              {v.wcag.length
                ? v.wcag.map((c) => (
                    <span key={c.id} className="block">
                      <a href={c.url}>
                        {c.id} {c.title}
                      </a>{' '}
                      <span className="text-[0.875rem] text-ink/70">
                        Level {c.level}, WCAG {c.since}
                      </span>
                    </span>
                  ))
                : alert
                  ? 'Not mapped to a success criterion'
                  : 'Best practice, not mapped to a success criterion'}
            </dd>
            {v.laws.length > 0 && (
              <>
                <dt className="label pt-1">{alert ? 'Laws at stake' : 'Laws breached'}</dt>
                <dd className="m-0">
                  <ul className="m-0 flex list-none flex-wrap gap-1 p-0">
                    {v.laws.map((l) => (
                      <li key={l.id} className={`border-2 px-1.5 font-mono text-[0.8125rem] ${alert ? 'border-ink' : 'border-accent text-accent-text'}`}>
                        {l.shortName}
                      </li>
                    ))}
                  </ul>
                </dd>
              </>
            )}
          </dl>
          <details className="group border-t-2 border-ink">
            <summary className="cursor-pointer py-2 font-bold">
              Where on the {pages ? 'site' : 'page'} <span className="font-normal text-ink/70">({nf.format(v.elements.length)})</span>
            </summary>
            <ol className="m-0 list-none p-0">
              {shown.map((e, i) => (
                <Element key={i} e={e} />
              ))}
            </ol>
            {rest.length > 0 && (
              <details>
                <summary className="cursor-pointer py-2 font-bold">Show {nf.format(rest.length)} more</summary>
                <ol className="m-0 list-none p-0" start={6}>
                  {rest.map((e, i) => (
                    <Element key={i} e={e} />
                  ))}
                </ol>
              </details>
            )}
          </details>
        </div>
      </article>
    </li>
  );
}
