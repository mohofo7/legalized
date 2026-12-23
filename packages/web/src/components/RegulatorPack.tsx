'use client';
import { PACK_KINDS, blocksToHtml, blocksToMarkdown, fillBlocks, textParts, type Block, type Pack, type PackKind } from '@legalized/core/pack';
import { useState } from 'react';
import { SectionHead } from './SectionHead';

const FIELD = 'w-full min-w-0 border-2 border-ink bg-white px-3 py-2';

const Text = ({ s }: { s: string }) =>
  textParts(s).map(({ text, type }, i) =>
    type === 'blank' ? (
      <mark key={i}>{text}</mark>
    ) : type === 'link' ? (
      <a key={i} href={text}>
        {text}
      </a>
    ) : (
      text
    ),
  );

/** A draft on the page. Its headings sit under the section's own h2 and h3. */
function Draft({ blocks, name }: { blocks: Block[]; name: string }) {
  return blocks.map((b, i) => {
    if ('note' in b)
      return (
        <p key={i} className="m-0 max-w-[70ch] border-2 border-dashed border-ink p-3">
          <strong>Note:</strong> <Text s={b.note} />
        </p>
      );
    if ('h' in b) return b.h === 1 ? <h4 key={i} className="m-0 mt-3 text-title">{b.text}</h4> : <h5 key={i} className="m-0 mt-3 text-base font-bold">{b.text}</h5>;
    if ('p' in b) return <p key={i} className="m-0 max-w-[70ch]"><Text s={b.p} /></p>;
    if ('list' in b)
      return (
        <ul key={i} className="m-0 flex max-w-[70ch] list-disc flex-col gap-1 pl-5">
          {b.list.map((t, j) => (
            <li key={j}><Text s={t} /></li>
          ))}
        </ul>
      );
    const [head = [], ...rows] = b.table;
    return (
      // Focusable, so a wide table can be scrolled with the keyboard.
      <div key={i} className="overflow-x-auto" role="region" aria-label={`${name}: ${head.join(', ')}`} tabIndex={0}>
        <table>
          <thead>
            <tr>{head.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row, j) => (
              <tr key={j}>{row.map((c, k) => <td key={k}><Text s={c} /></td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  });
}

function download(text: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const DOCS = [
  { key: 'statement', title: 'Accessibility statement', file: 'accessibility-statement', body: 'For your visitors. Publish it on your website.' },
  { key: 'plan', title: 'Problems and repair plan', file: 'accessibility-repair-plan', body: 'For the regulator and your team: what is inaccessible, how serious it is, and when it will be fixed.' },
] as const;

/** Drafts the statement and repair plan from the scan. What is typed here stays in the browser. */
export function RegulatorPack({ packs, host, site }: { packs: (Pack & { kind: PackKind })[]; host: string; site: boolean }) {
  const [kind, setKind] = useState(packs[0]!.kind);
  const [organization, setOrganization] = useState('');
  const [contact, setContact] = useState('');
  const [fixBy, setFixBy] = useState('');
  const pack = packs.find((p) => p.kind === kind)!;
  const day = fixBy && new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(fixBy));

  return (
    <section className="border-b-2 border-ink px-page py-10 lg:py-12 print:hidden" aria-labelledby="pack-title">
      <SectionHead id="pack-title" title="Documents for regulators">
        Drafts made from this scan. Check them, fill in the marked blanks and have them reviewed: they are not legal advice.
        {!site && ' This scan covers one page. For documents about your whole website, scan the whole site.'}
      </SectionHead>
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-4">
          <div className="js-only flex flex-col gap-4">
            <div>
              <label htmlFor="pack-kind" className="mb-1 block font-bold">Documents for</label>
              <select id="pack-kind" className={FIELD} value={kind} onChange={(e) => setKind(e.target.value as PackKind)} aria-describedby="pack-about">
                {packs.map((p) => (
                  <option key={p.kind} value={p.kind}>{PACK_KINDS[p.kind].label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pack-org" className="mb-1 block font-bold">Organization name</label>
              <input id="pack-org" className={FIELD} autoComplete="organization" value={organization} onChange={(e) => setOrganization(e.target.value)} />
            </div>
            <div>
              <label htmlFor="pack-contact" className="mb-1 block font-bold">Contact for accessibility questions</label>
              <input id="pack-contact" className={FIELD} aria-describedby="pack-contact-hint" value={contact} onChange={(e) => setContact(e.target.value)} />
              <p id="pack-contact-hint" className="m-0 mt-1 text-[0.9375rem] text-ink/70">Email, phone or a link to a form</p>
            </div>
            <div>
              <label htmlFor="pack-date" className="mb-1 block font-bold">Everything fixed by</label>
              <input id="pack-date" type="date" className={FIELD} value={fixBy} onChange={(e) => setFixBy(e.target.value)} />
            </div>
            <p className="m-0 text-[0.9375rem] text-ink/70">What you type here stays in your browser.</p>
          </div>
          <p id="pack-about" className="m-0 text-[0.9375rem]">{PACK_KINDS[kind].about}</p>
        </div>
        <div className="min-w-0 border-t-2 border-ink lg:col-span-8">
          {DOCS.map(({ key, title, file, body }) => {
            const blocks = fillBlocks(pack[key], { organization, contact, fixBy: day });
            const name = `${file}-${host}`;
            return (
              <div key={key} className="border-b-2 border-ink pt-5">
                <h3 className="m-0 text-title">{title}</h3>
                <p className="m-0 mt-1 max-w-[70ch]">{body}</p>
                <div className="js-only mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
                  <button type="button" className="btn" onClick={() => download(blocksToHtml(blocks), `${name}.html`, 'text/html')}>
                    {/* One child, because .btn is a flex row with a gap. */}
                    <span>Download<span className="sr-only"> {title.toLowerCase()}</span> as web page</span>
                  </button>
                  <button type="button" className="cursor-pointer py-2 text-[0.9375rem] font-bold underline" onClick={() => download(blocksToMarkdown(blocks), `${name}.md`, 'text/markdown')}>
                    Download<span className="sr-only"> {title.toLowerCase()}</span> as Markdown
                  </button>
                </div>
                <details className="mt-3">
                  <summary className="cursor-pointer py-3 font-bold">Read the draft<span className="sr-only">: {title}</span></summary>
                  <div className="draft"><Draft blocks={blocks} name={title} /></div>
                </details>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
