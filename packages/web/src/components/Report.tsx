import type { LawResult, Report as ScanReport, SiteInfo } from '@legalized/core';
import { keyboardSummary } from '@legalized/core/keyboard-rules';
import { PACK_KINDS, regulatorPack, type PackKind } from '@legalized/core/pack';
import { JURISDICTIONS, JURISDICTION_CODES, type Jurisdiction } from '@legalized/core/laws';
import { jurisdictionOptions, reportQuery, toCodes } from '@/lib/options';
import { IssueItem } from './IssueItem';
import { LawFilter } from './LawFilter';
import { PageView } from './PageView';
import { RegulatorPack } from './RegulatorPack';
import { Readiness } from './Readiness';
import { ScanForm } from './ScanForm';
import { SectionHead } from './SectionHead';

const nf = new Intl.NumberFormat('en');
const plural = (n: number, word: string) => `${nf.format(n)} ${word}${n === 1 ? '' : 's'}`;

function Verdict({ l }: { l: LawResult }) {
  const fail = l.status === 'fail';
  return (
    <li className={`flex border-r-2 border-b-2 border-ink ${fail ? 'verdict-fail bg-fail text-white' : 'bg-paper text-ink'}`}>
      <a href={`#law-${l.id}`} className="flex w-full flex-col gap-0.5 p-3 no-underline hover:underline">
        <span className="text-title">{l.shortName}</span>
        {l.region && <span className={`label ${fail ? 'text-white' : 'text-ink/70'}`}>{l.region}</span>}
        <span className="font-bold">{fail ? 'Breached' : 'No automated failures'}</span>
        {fail && (
          <span className="font-mono text-[0.8125rem]">
            <span className="sr-only">WCAG criteria: </span>
            {l.failingCriteria.join(' ')}
          </span>
        )}
      </a>
    </li>
  );
}

/** Whole-site report: every page tested, with a link to its own report, then the pages that could not be. */
function Pages({ site, jurisdictions }: { site: SiteInfo; jurisdictions?: Jurisdiction[] }) {
  return (
    <section className="border-b-2 border-ink px-page py-10 lg:py-12" aria-labelledby="pages-title">
      <SectionHead id="pages-title" title="Pages">
        {nf.format(site.pages.length)} of {nf.format(site.found)} pages found were scanned. Open a page&rsquo;s own report to see its issues on a screenshot.
      </SectionHead>
      <table className="w-full border-collapse border-t-2 border-ink text-left">
        <thead>
          <tr className="border-b-2 border-ink">
            <th scope="col" className="label py-2 pr-4">Page</th>
            <th scope="col" className="label py-2 pr-4 text-right">Legal issues</th>
            <th scope="col" className="label py-2 text-right">Alerts</th>
          </tr>
        </thead>
        <tbody>
          {site.pages.map((p) => (
            <tr key={p.url} className="border-b border-ink/20 align-top">
              <th scope="row" className="py-3 pr-4 font-normal">
                <a href={`/report?${reportQuery(p.url, jurisdictions)}`} rel="nofollow" className="font-bold underline">
                  {p.title || p.url}
                </a>
                <span className="block font-mono text-[0.8125rem] break-all text-ink/70">{p.url}</span>
              </th>
              <td className={`py-3 pr-4 text-right tabular-nums ${p.legalIssues ? 'font-bold text-fail' : ''}`}>{nf.format(p.legalIssues)}</td>
              <td className="py-3 text-right tabular-nums">{nf.format(p.alerts)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {site.skipped.length > 0 && (
        <>
          <h3 className="m-0 mt-10 text-title">Not tested</h3>
          <p className="m-0 mt-2 max-w-[70ch]">These pages could not be tested, so nothing is known about them. After a bot check, similar pages are left out too.</p>
          <ul className="m-0 mt-4 list-none border-t-2 border-ink p-0">
            {site.skipped.map((p) => (
              <li key={p.url} className="border-b border-ink/20 py-2">
                <span className="font-mono text-[0.8125rem] break-all">{p.url}</span> <span className="block text-[0.9375rem]">{p.reason}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** One page's report, or a whole site's. json: where to download it, when it is not the API. */
export function Report({ report: r, jurisdictions, json }: { report: ScanReport; jurisdictions?: Jurisdiction[]; json?: string }) {
  const legal = r.violations.filter((v) => !v.bestPractice);
  const practice = r.violations.filter((v) => v.bestPractice);
  const anchors = new Map(
    [legal.map((v, i) => [v, `issue-${i + 1}`] as const), practice.map((v, i) => [v, `bp-${i + 1}`] as const), r.alerts.map((v, i) => [v, `alert-${i + 1}`] as const)]
      .flat()
      .map(([v, id]) => [v.ruleId, { id, title: v.title }]),
  );
  const s = r.summary;
  let host = r.url;
  try {
    host = new URL(r.url).host;
  } catch {}
  const qs = reportQuery(r.url, jurisdictions);
  const groups = JURISDICTION_CODES.filter((j) => r.laws.some((l) => l.jurisdiction === j));
  const packs = (Object.keys(PACK_KINDS) as PackKind[])
    .filter((k) => !PACK_KINDS[k].law || r.laws.some((l) => l.id === PACK_KINDS[k].law))
    .map((kind) => ({ kind, ...regulatorPack(r, kind) }));
  const lawOptions = r.laws.map((l): [string, string] => [l.id, l.region ? `${l.shortName} (${l.region})` : l.shortName]);

  return (
    <div className="report">
      <section className="grid gap-6 border-b-2 border-ink px-page py-6 lg:grid-cols-12 lg:gap-8 lg:py-8" aria-labelledby="report-title">
        <div className="min-w-0 lg:col-span-7">
          <h1 id="report-title" tabIndex={r.site ? -1 : undefined} className="m-0 text-headline break-words">
            <span className="sr-only">Accessibility law report for </span>
            {r.site ? host : r.title || host}
          </h1>
          <p className="m-0 mt-3 font-mono text-[0.9375rem] break-all">
            <a href={r.url}>{r.url}</a>
          </p>
          <p className="m-0 mt-1 text-[0.9375rem] text-ink/70">
            Scanned <time dateTime={r.scannedAt}>{new Date(r.scannedAt).toUTCString().replace(' GMT', ' UTC')}</time> with axe-core {r.engine.version}.{' '}
            <a href={`/report?${qs}${r.site ? '&scope=site' : ''}`} rel="nofollow" className="font-bold text-ink">
              Scan again
            </a>{' '}
            ·{' '}
            <a href={json ?? `/api/scan?${qs}`} download={`legalized-${host}.json`} className="font-bold text-ink">
              Download JSON
            </a>{' '}
            ·{' '}
            <a href="#pack-title" className="font-bold text-ink">
              Documents for regulators
            </a>
          </p>
        </div>
        <div className="lg:col-span-5">
          <p className="m-0 text-title">
            <a href="#verdicts-title" className={s.lawsFailed ? 'text-fail' : ''}>
              {s.lawsFailed ? `Breaches ${nf.format(s.lawsFailed)} of ${nf.format(r.laws.length)} laws` : 'No automated failures'}
            </a>
          </p>
          <p className="m-0 mt-2">
            {plural(legal.length, 'legal issue')}
            {legal.length > 0 && ` on ${plural(legal.reduce((n, v) => n + v.elements.length, 0), 'element')}`}
            {(['critical', 'serious'] as const).map((imp) => {
              const n = legal.filter((v) => v.impact === imp).length;
              return n > 0 && `, ${nf.format(n)} ${imp}`;
            })}
            . {plural(s.alerts, 'alert')} to check by hand. {plural(s.passes, 'check')} passed.
          </p>
          {r.keyboard && (
            <p className="m-0 mt-2">
              <strong>Keyboard test:</strong> {keyboardSummary(r.keyboard, !!r.site)}
            </p>
          )}
        </div>
      </section>

      {r.site && <Pages site={r.site} jurisdictions={jurisdictions} />}
      {r.page ? (
        <PageView page={r.page} title={r.title || r.url} legal={legal} practice={practice} alerts={r.alerts} laws={lawOptions} />
      ) : (
        <>
          <section className="border-b-2 border-ink px-page py-10 lg:py-12" aria-labelledby="issues-title">
            <SectionHead id="issues-title" title="Issues that breach a law">
              Proven failures. Each lists the WCAG criterion, every law it breaches, where it is and how to fix it.
              {r.site && ' An element that is identical on several pages, such as a shared header, counts once.'}
            </SectionHead>
            {legal.length ? (
              <LawFilter laws={lawOptions} items={legal.map((v, i) => ({ laws: v.laws.map((l) => l.id), node: <IssueItem key={i} v={v} n={i + 1} idPrefix="issue" /> }))} />
            ) : (
              <p className="m-0 max-w-[70ch]">
                Automated checks found no failures that breach the selected laws. Work through the alerts to check by hand and test with a keyboard and a
                screen reader before claiming conformance.
              </p>
            )}
          </section>

          {practice.length > 0 && (
            <section className="border-b-2 border-ink px-page py-10 lg:py-12" aria-labelledby="bp-title">
              <SectionHead id="bp-title" title="Best practices">
                Not legal requirements on their own, but they make the page easier to use with assistive technology.
              </SectionHead>
              <ol className="m-0 list-none border-t-2 border-ink p-0">
                {practice.map((v, i) => (
                  <IssueItem key={i} v={v} n={i + 1} idPrefix="bp" />
                ))}
              </ol>
            </section>
          )}

          {r.alerts.length > 0 && (
            <section className="border-b-2 border-ink px-page py-10 lg:py-12" aria-labelledby="alerts-title">
              <SectionHead id="alerts-title" title="Alerts: check by hand">
                Not proven failures. Each one is a common barrier that no automated tool can decide, such as vague link text, video without checked captions,
                or text over an image. If a check fails, it breaches the WCAG criteria and laws listed.
              </SectionHead>
              <ol className="m-0 list-none border-t-2 border-ink p-0">
                {r.alerts.map((v, i) => (
                  <IssueItem key={i} v={v} n={i + 1} idPrefix="alert" />
                ))}
              </ol>
            </section>
          )}
        </>
      )}

      <section className="border-b-2 border-ink px-page py-10 lg:py-12" aria-labelledby="verdicts-title">
        <SectionHead id="verdicts-title" title="Law verdicts">
          <strong>{nf.format(s.lawsFailed)}</strong> of {nf.format(r.laws.length)} laws breached by automated checks.
        </SectionHead>
        <div className="flex flex-col gap-4">
          {groups.map((j) => (
            <div key={j} className="grid gap-x-8 gap-y-2 lg:grid-cols-12">
              <h3 className="label m-0 lg:col-span-2 lg:pt-3">{JURISDICTIONS[j]}</h3>
              <div className="lg:col-span-10">
              <ul className="m-0 grid list-none grid-cols-2 border-t-2 border-l-2 border-ink p-0 sm:grid-cols-3 lg:grid-cols-6">
                {r.laws
                  .filter((l) => l.jurisdiction === j)
                  .map((l) => (
                    <Verdict key={l.id} l={l} />
                  ))}
              </ul>
              {r.readiness?.laws.some((l) => l.jurisdiction === j) && (
                <p className="m-0 mt-2">
                  A new standard is coming: <a href="#ready-title" className="underline">see how ready this {r.site ? 'site' : 'page'} is for {r.readiness.standard}</a>.
                </p>
              )}
              </div>
            </div>
          ))}
        </div>
        <p className="m-0 mt-6 max-w-[70ch] text-[0.9375rem]">
          &ldquo;No automated failures&rdquo; is not a pass. Automated checks cover only part of each law; keyboard, screen reader and content review are
          still needed.
        </p>
      </section>

      {r.readiness && <Readiness r={r.readiness} anchors={anchors} />}

      <RegulatorPack packs={packs} host={host} site={!!r.site} />

      <section className="border-b-2 border-ink px-page py-10 lg:py-12" aria-labelledby="lawd-title">
        <SectionHead id="lawd-title" title="About these laws" />
        <div className="border-t-2 border-ink">
          {r.laws.map((l) => (
            <details key={l.id} className="border-b-2 border-ink">
              <summary className="cursor-pointer py-3">
                <span className="font-bold">{l.name}</span>{' '}
                <span className={l.status === 'fail' ? 'text-fail' : 'text-ink/70'}>{l.status === 'fail' ? 'Breached' : 'No automated failures'}</span>
              </summary>
              {/* The id is inside, so a link to it opens the details. */}
              <div id={`law-${l.id}`} className="flex max-w-[70ch] scroll-mt-40 flex-col gap-2 pb-6">
                {l.status === 'fail' && <p className="m-0">Failing criteria: WCAG {l.failingCriteria.join(', ')}</p>}
                <p className="m-0">{l.appliesTo}</p>
                <p className="m-0">
                  Standard: {l.standard}. {l.notes}{' '}
                  <a href={l.source}>
                    Source<span className="sr-only"> for {l.shortName}</span>
                  </a>
                </p>
              </div>
            </details>
          ))}
        </div>
      </section>

      <section className="px-page py-10 lg:py-12" aria-labelledby="again-title">
        <div className="grid gap-8 lg:grid-cols-12">
          <h2 id="again-title" className="m-0 text-headline lg:col-span-5">
            Scan another {r.site ? 'site' : 'page'}
          </h2>
          <div className="lg:col-span-7">
            <ScanForm options={jurisdictionOptions()} checked={toCodes(jurisdictions)} site={!!r.site} idPrefix="again-" />
          </div>
        </div>
      </section>
    </div>
  );
}
