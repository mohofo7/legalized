import { JURISDICTIONS, JURISDICTION_CODES, type Jurisdiction, type LawResult, type Report as ScanReport } from '@legalized/core';
import { jurisdictionOptions, toCodes } from '@/lib/options';
import { IssueItem } from './IssueItem';
import { LawFilter } from './LawFilter';
import { PageView } from './PageView';
import { ScanForm } from './ScanForm';
import { SectionHead } from './SectionHead';

const nf = new Intl.NumberFormat('en');

function Verdict({ l }: { l: LawResult }) {
  const fail = l.status === 'fail';
  return (
    <li className={`flex border-r-2 border-b-2 border-ink ${fail ? 'verdict-fail bg-accent text-on-accent' : 'bg-paper text-ink'}`}>
      <a href={`#law-${l.id}`} className="flex w-full flex-col gap-1 p-4 no-underline hover:underline">
        <span className="text-title">{l.shortName}</span>
        <span className={`label ${fail ? 'text-on-accent-dim' : 'text-ink/70'}`}>{l.region ?? JURISDICTIONS[l.jurisdiction]}</span>
        <span className="mt-2 font-bold">{fail ? 'Breached' : 'No automated failures'}</span>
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

const Figure = ({ label, value, strong }: { label: React.ReactNode; value: number; strong?: boolean }) => (
  <div className={`flex flex-col gap-1 p-4 ${strong ? 'bg-accent text-on-accent' : 'bg-paper'}`}>
    <dt className="label">{label}</dt>
    <dd className="m-0 text-figure tabular-nums">{nf.format(value)}</dd>
  </div>
);

export function Report({ report: r, jurisdictions }: { report: ScanReport; jurisdictions?: Jurisdiction[] }) {
  const legal = r.violations.filter((v) => !v.bestPractice);
  const practice = r.violations.filter((v) => v.bestPractice);
  const s = r.summary;
  let host = r.url;
  try {
    host = new URL(r.url).host;
  } catch {}
  const qs = new URLSearchParams({ url: r.url });
  for (const j of jurisdictions ?? []) qs.append('j', j.toLowerCase());
  const groups = JURISDICTION_CODES.filter((j) => r.laws.some((l) => l.jurisdiction === j));
  const lawOptions = r.laws.map((l): [string, string] => [l.id, l.region ? `${l.shortName} (${l.region})` : l.shortName]);

  return (
    <>
      <section className="border-b-2 border-ink px-6 py-10 lg:px-8 lg:py-14" aria-labelledby="report-title">
        <p className="label m-0 mb-4">Accessibility law report</p>
        <h1 id="report-title" className="m-0 text-headline break-words">
          <span className="sr-only">Accessibility law report for </span>
          {r.title || host}
        </h1>
        <p className="m-0 mt-4 font-mono text-[0.9375rem] break-all">
          <a href={r.url}>{r.url}</a>
        </p>
        <p className="m-0 mt-2 text-[0.9375rem] text-ink/70">
          Scanned <time dateTime={r.scannedAt}>{new Date(r.scannedAt).toUTCString().replace(' GMT', ' UTC')}</time> with axe-core {r.engine.version}.{' '}
          <a href={`/report?${qs}`} rel="nofollow" className="font-bold text-ink">
            Scan again
          </a>{' '}
          ·{' '}
          <a href={`/api/scan?${qs}`} download={`legalized-${host}.json`} className="font-bold text-ink">
            Download JSON
          </a>
        </p>
      </section>

      <section className="border-b-2 border-ink px-6 py-12 lg:px-8 lg:py-16" aria-labelledby="verdicts-title">
        <SectionHead id="verdicts-title" title="Law verdicts">
          <strong className="text-figure">{nf.format(s.lawsFailed)}</strong> of {nf.format(r.laws.length)} laws breached by automated checks.
        </SectionHead>
        <div className="flex flex-col gap-8">
          {groups.map((j) => (
            <div key={j}>
              <h3 className="label m-0 mb-2">{JURISDICTIONS[j]}</h3>
              <ul className="m-0 grid list-none grid-cols-2 border-t-2 border-l-2 border-ink p-0 sm:grid-cols-3 lg:grid-cols-6">
                {r.laws
                  .filter((l) => l.jurisdiction === j)
                  .map((l) => (
                    <Verdict key={l.id} l={l} />
                  ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="m-0 mt-6 max-w-[70ch] text-[0.9375rem]">
          &ldquo;No automated failures&rdquo; is not a pass. Automated checks cover only part of each law; keyboard, screen reader and content review are
          still needed.
        </p>
      </section>

      <section className="border-b-2 border-ink px-6 py-8 lg:px-8" aria-labelledby="summary-title">
        <h2 id="summary-title" className="sr-only">
          Summary
        </h2>
        <dl className="m-0 grid grid-cols-2 gap-[2px] border-2 border-ink bg-ink sm:grid-cols-3 lg:grid-cols-6">
          <Figure label="Legal issues" value={legal.length} />
          <Figure label="Failing elements" value={legal.reduce((n, v) => n + v.elements.length, 0)} />
          {(['critical', 'serious'] as const).map((imp) => {
            const n = legal.filter((v) => v.impact === imp).length;
            return <Figure key={imp} label={imp === 'critical' ? 'Critical' : 'Serious'} value={n} strong={n > 0} />;
          })}
          <Figure label={<a href="#alerts-title">Alerts to check</a>} value={s.alerts} />
          <Figure label="Checks passed" value={s.passes} />
        </dl>
      </section>

      <PageView report={r} legal={legal} />

      <section className="border-b-2 border-ink px-6 py-12 lg:px-8 lg:py-16" aria-labelledby="issues-title">
        <SectionHead id="issues-title" title="Issues that breach a law">
          Proven failures. Each lists the WCAG criterion, every law it breaches, where it is and how to fix it.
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
        <section className="border-b-2 border-ink px-6 py-12 lg:px-8 lg:py-16" aria-labelledby="bp-title">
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
        <section className="border-b-2 border-ink px-6 py-12 lg:px-8 lg:py-16" aria-labelledby="alerts-title">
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

      <section className="border-b-2 border-ink px-6 py-12 lg:px-8 lg:py-16" aria-labelledby="lawd-title">
        <SectionHead id="lawd-title" title="About these laws" />
        <dl className="m-0 border-t-2 border-ink">
          {r.laws.map((l) => (
            <div key={l.id} id={`law-${l.id}`} className="grid scroll-mt-24 gap-2 border-b-2 border-ink py-6 lg:grid-cols-12 lg:gap-8">
              <dt className="text-title lg:col-span-4">{l.name}</dt>
              <dd className="m-0 flex flex-col gap-2 lg:col-span-8">
                <p className={`m-0 font-bold ${l.status === 'fail' ? 'text-accent-text' : ''}`}>
                  {l.status === 'fail' ? `Breached: WCAG ${l.failingCriteria.join(', ')}` : 'No automated failures'}
                </p>
                <p className="m-0">{l.appliesTo}</p>
                <p className="m-0">
                  Standard: {l.standard}. {l.notes}{' '}
                  <a href={l.source}>
                    Source<span className="sr-only"> for {l.shortName}</span>
                  </a>
                </p>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="px-6 py-12 lg:px-8 lg:py-16" aria-labelledby="again-title">
        <div className="grid gap-8 lg:grid-cols-12">
          <h2 id="again-title" className="m-0 text-headline lg:col-span-5">
            Scan another page
          </h2>
          <div className="lg:col-span-7">
            <ScanForm options={jurisdictionOptions()} checked={toCodes(jurisdictions)} idPrefix="again-" />
          </div>
        </div>
      </section>
    </>
  );
}
