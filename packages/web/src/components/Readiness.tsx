import type { Readiness as ReadinessData } from '@legalized/core';
import { READINESS_LABEL, readinessSummary } from '@legalized/core/readiness';
import { SectionHead } from './SectionHead';

/** How the page measures up to a coming standard. Ink only: accent is for laws breached today. */
export function Readiness({ r, anchors }: { r: ReadinessData; /** Rule id to the finding's #id in this report. */ anchors: Map<string, { id: string; title: string }> }) {
  return (
    <section className="border-b-2 border-ink px-page py-12 lg:py-16" aria-labelledby="ready-title">
      <SectionHead id="ready-title" title={`Ready for ${r.standard.replaceAll(" ", "\u00a0")}?`}>
        {readinessSummary(r)} This does not change the verdicts.
      </SectionHead>
      <p className="m-0 mb-8 max-w-[70ch]">
        {r.status} <a href={r.source} className="underline">Read the standard (PDF)</a>
      </p>
      <ul className="m-0 list-none border-t-2 border-ink p-0">
        {r.items.map((i) => (
          <li key={i.id} className="grid gap-3 border-b-2 border-ink py-6 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-3">
              <span className={`label inline-block border-2 border-ink px-2 py-0.5 ${i.status === 'fail' ? 'bg-ink text-paper' : ''}`}>{READINESS_LABEL[i.status]}</span>
            </div>
            <div className="flex min-w-0 flex-col gap-2 lg:col-span-9">
              <h3 className="m-0 text-title">
                <a href={i.url} className="underline">
                  {i.id} {i.title}
                </a>
              </h3>
              <p className="m-0 max-w-[70ch]">{i.verify}</p>
              {i.ruleIds.map((rule) => {
                const a = anchors.get(rule);
                return (
                  a && (
                    <p key={rule} className="m-0">
                      Found: <a href={`#${a.id}`} className="underline">{a.title}</a>
                    </p>
                  )
                );
              })}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
