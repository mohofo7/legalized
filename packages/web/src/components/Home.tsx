import { JURISDICTIONS, JURISDICTION_CODES, LAWS, type Jurisdiction } from '@legalized/core';
import { Fragment } from 'react';
import { jurisdictionOptions, toCodes } from '@/lib/options';
import { ScanForm } from './ScanForm';
import { SectionHead } from './SectionHead';

// Real axe-core rules and the WCAG criteria they fail.
const ISSUE_EXAMPLES = [
  { rule: 'color-contrast', what: 'Text too light against its background', wcag: '1.4.3' },
  { rule: 'image-alt', what: 'Images with no text alternative', wcag: '1.1.1' },
  { rule: 'label', what: 'Form fields with no label', wcag: '4.1.2' },
  { rule: 'link-name', what: 'Links with no readable name', wcag: '2.4.4' },
  { rule: 'html-has-lang', what: 'Page language not set', wcag: '3.1.1' },
];
const ALERT_EXAMPLES = [
  'Vague link text, like “click here”',
  'Alt text that is a file name',
  'Videos that may lack captions',
  'Text styled like a heading but not marked as one',
  'Controls that only work with a mouse',
  'Linked PDFs that need their own check',
];
const USES = [
  { title: 'Before a launch', body: 'Scan the whole site, or the pages that matter, and fix what breaks the law before anyone else finds it.' },
  { title: 'After a demand letter', body: 'See which laws a page breaches, with the WCAG criterion and the element for each failure.' },
  { title: 'In CI', body: 'The CLI exits with 1 when any law is breached, so a build can fail on it.' },
  { title: 'Behind a login', body: 'The browser extension checks the open tab, or every step of a checkout, and the MCP server hands reports to coding agents.' },
];

// The Claude Code and Codex plugin (plugins/legalized in the repo).
const PLUGIN_SKILLS = [
  { name: 'accessibility-law', body: 'Scans UI the agent changes, fixes what breaches a law and rescans. Runs on its own when it edits UI.' },
  { name: 'a11y-audit', body: 'Audits a site’s key pages and writes one report with a fix plan, ordered by impact.' },
  { name: 'a11y-fix', body: 'Finds each failing element in the source, fixes it at the root and proves it with a rescan.' },
  { name: 'a11y-review', body: 'Reviews a diff for what scans miss: keyboard, focus, ARIA patterns, forms, motion.' },
  { name: 'a11y-ci', body: 'Adds a legalized scan to CI, so a build fails when a law is breached.' },
  { name: 'a11y-statement', body: 'Drafts an accessibility statement and a repair plan for the regulator from real scan results.' },
  { name: 'a11y-laws', body: 'Answers which laws apply to a product, what they require and by when.' },
];
const PLUGIN_AGENTS = [
  { name: 'a11y-auditor', body: 'Scans a batch of pages. Read-only.' },
  { name: 'a11y-fixer', body: 'Works through failures and rescans.' },
  { name: 'a11y-reviewer', body: 'Reviews code. Read-only.' },
];

// Grid columns for the law matrix, by how many WCAG versions the laws ask for (literal for Tailwind).
const LAW_COLS = ['', 'md:grid-cols-[10rem_1fr]', 'md:grid-cols-[10rem_1fr_1fr]', 'md:grid-cols-[10rem_1fr_1fr_1fr]'];

const box = 'flex min-h-32 flex-col justify-center gap-2 border-2 border-ink bg-white p-3 font-mono text-[0.75rem]';
// Small pictures for the "What it's for" cards. Decorative: the card text says the same.
const USE_VISUALS = [
  <div key="launch" className={box} aria-hidden="true">
    <span className="flex items-center gap-2"><span className="block h-2 w-1/2 bg-ink" /><span className="ml-auto bg-accent px-1.5 text-on-accent">3</span></span>
    <span className="flex items-center gap-2"><span className="block h-2 w-2/3 bg-ink/30" /><span className="ml-auto bg-accent px-1.5 text-on-accent">1</span></span>
    <span className="flex items-center gap-2"><span className="block h-2 w-2/5 bg-ink/30" /><span className="ml-auto border-2 border-ink px-1">0</span></span>
    <span className="mt-1 self-start bg-ink px-1.5 text-paper">fix before launch</span>
  </div>,
  <div key="letter" className={box} aria-hidden="true">
    <span className="border-l-4 border-ink pl-2 font-sans text-[0.8125rem] italic">&ldquo;&hellip;your website is not accessible under the ADA&hellip;&rdquo;</span>
    <span className="grid grid-cols-3 gap-[2px] bg-ink p-[2px]"><span className="bg-accent px-1 text-on-accent">ADA III</span><span className="bg-accent px-1 text-on-accent">1.4.3</span><span className="bg-accent px-1 text-on-accent">.price</span></span>
  </div>,
  <div key="ci" className="flex min-h-32 flex-col justify-center gap-1 bg-ink p-3 font-mono text-[0.75rem] text-paper" aria-hidden="true">
    <span className="text-ink-dim">$ legalized scan shop.example</span>
    <span>EAA&nbsp;&nbsp;&nbsp;&nbsp;breached</span>
    <span>ADA&nbsp;&nbsp;&nbsp;&nbsp;breached</span>
    <span className="mt-1 self-start bg-accent px-1.5 text-on-accent">exit 1 &middot; build failed</span>
  </div>,
  <div key="login" className={box} aria-hidden="true">
    <span className="flex items-center gap-2 border-2 border-ink px-2 py-1"><span className="size-2.5 bg-ink" />account.example/orders<span className="ml-auto size-4 bg-accent" /></span>
    <span className="ml-auto w-3/4 border-2 border-ink bg-paper p-2 font-sans"><b className="block text-[0.8125rem]">legalized</b><span className="text-[0.75rem]">This tab: 2 issues, 4 laws</span></span>
  </div>,
];

// One tiny broken example per issue rule, for the "What it finds" cards.
const ISSUE_VISUALS: Record<string, React.ReactNode> = {
  'color-contrast': (
    <span className="flex items-center gap-3"><svg width="40" height="36" viewBox="0 0 40 36" aria-hidden="true" className="font-sans font-bold"><text x="0" y="28" fontSize="30" fill="#c8c8c8">Aa</text></svg><span className="font-mono text-[0.75rem]">1.6 : 1</span><span className="text-3xl font-bold text-ink">Aa</span><span className="font-mono text-[0.75rem]">18 : 1</span></span>
  ),
  'image-alt': (
    <span className="flex items-center gap-3"><span className="block h-10 w-16 bg-on-accent-dim" /><span className="font-mono text-[0.75rem]">&lt;img src=&quot;boot.jpg&quot;&gt;<br /><span className="text-accent-text">alt = ?</span></span></span>
  ),
  label: (
    <span className="flex w-full flex-col gap-1"><span className="block h-7 w-full border-2 border-ink/40" /><span className="font-mono text-[0.75rem] text-accent-text">no &lt;label&gt;, only a placeholder</span></span>
  ),
  'link-name': (
    <span className="flex items-center gap-3"><span className="flex size-9 items-center justify-center border-2 border-ink text-lg">&rarr;</span><span className="font-mono text-[0.75rem]">&lt;a href=&quot;/next&quot;&gt;&lt;svg/&gt;&lt;/a&gt;<br /><span className="text-accent-text">name = &ldquo;&rdquo;</span></span></span>
  ),
  'html-has-lang': (
    <span className="font-mono text-[0.8125rem]">&lt;html<span className="bg-on-accent-dim px-1 text-accent-text">&nbsp;lang=?&nbsp;</span>&gt;</span>
  ),
};

const Step = ({ n, title, children, foot, tag }: { n: string; title: string; children: React.ReactNode; foot: string; tag: string }) => (
  <li className="flex min-w-0 flex-col gap-4 bg-paper p-5 text-ink">
    <div className="flex items-baseline justify-between gap-3">
      <h3 className="m-0 text-title">{title}</h3>
      <span className="font-mono text-[0.8125rem] text-accent-text">{n}</span>
    </div>
    {children}
    <p className="m-0 mt-auto text-[0.9375rem]">
      {foot} <span className="font-mono text-[0.8125rem] text-accent-text">{tag}</span>
    </p>
  </li>
);

const versions = [...new Set(LAWS.map((l) => `${l.wcag.version} ${l.wcag.level}`))].sort();

export function Home({ url, jurisdictions, error }: { url?: string; jurisdictions?: Jurisdiction[]; error?: string }) {
  return (
    <>
      <section data-hero className="border-b-2 border-ink" aria-labelledby="intro-title">
        <div className="hero-split lg:min-h-[min(calc(100svh-66px),56rem)]">
        <div className="flex flex-col justify-between gap-12 px-6 py-10 lg:py-12">
          <div className="flex flex-col gap-6">
            <p className="label m-0">Accessibility law checker</p>
            <h1 id="intro-title" className="m-0 text-display">
              Which laws does your site break?
            </h1>
            <p className="m-0 max-w-[38ch] text-xl leading-snug">
              Enter an address. legalized loads the page in a real browser, runs automated WCAG 2.2 checks, and tells you which laws in the EU, US,
              Canada, UK, Australia, Norway, Switzerland and Japan each failure breaches, where it is, and how to fix it.
            </p>
          </div>
          <ScanForm options={jurisdictionOptions()} url={url} checked={toCodes(jurisdictions)} error={error} />
        </div>
        <figure className="field bg-lattice m-0 flex flex-col justify-center gap-6 px-6 py-10 lg:py-12" aria-labelledby="sample-title">
          <p className="label m-0 text-on-accent-dim" id="sample-title">
            Sample report: one low-contrast footer tagline, one law per jurisdiction shown
          </p>
          <ul className="m-0 grid list-none grid-cols-2 border-t-2 border-l-2 border-on-accent p-0 sm:grid-cols-4">
            {JURISDICTION_CODES.map((j) => LAWS.find((l) => l.jurisdiction === j)!).map((l) => (
              <li key={l.id} className="flex flex-col gap-1 border-r-2 border-b-2 border-on-accent p-4">
                <span className="label text-on-accent-dim">{l.region ?? JURISDICTIONS[l.jurisdiction]}</span>
                <span className="text-title">{l.shortName}</span>
                <span className="font-mono text-[0.875rem]">FAIL 1.4.3</span>
              </li>
            ))}
          </ul>
          <div className="well flex flex-col gap-1">
            <span className="font-sans font-bold">Elements must meet minimum color contrast ratio thresholds</span>
            <span>WCAG 1.4.3 Contrast (Minimum), AA · where: .footer__tagline</span>
            <span>Fix: raise the contrast between text and its background to at least 4.5:1.</span>
          </div>
          <figcaption className="text-[0.9375rem] text-on-accent-dim">
            <b className="text-on-accent">One failure, {LAWS.length} laws.</b> Contrast is in every law&rsquo;s target, so a single grey tagline
            breaches all of them.
          </figcaption>
        </figure>
        </div>
      </section>

      <section className="border-b-2 border-ink px-page py-16 lg:py-24" aria-labelledby="uses-title">
        <SectionHead id="uses-title" title="What it’s for">
          Most scanners stop at WCAG rule names. legalized says which law each failure breaches, so a developer gets the fix and a manager gets the
          verdict.
        </SectionHead>
        <ul className="m-0 grid list-none grid-cols-1 gap-[2px] border-2 border-ink bg-ink p-0 md:grid-cols-2 lg:grid-cols-4">
          {USES.map((u, i) => (
            <li key={u.title} className="flex min-w-0 flex-col gap-4 bg-paper p-6">
              {USE_VISUALS[i]}
              <h3 className="m-0 text-title">{u.title}</h3>
              <p className="m-0 text-[0.9375rem]">{u.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="how" className="field bg-lattice border-b-2 border-ink px-page py-16 lg:py-24" aria-labelledby="how-title">
        <SectionHead id="how-title" title="How a scan works" dim>
          Four stages, about ten seconds. The numbers below come from a real scan of the sample shop page in the next section.
        </SectionHead>
        <ol className="m-0 grid list-none grid-cols-1 gap-[2px] border-2 border-ink bg-ink p-0 md:grid-cols-2 lg:grid-cols-4">
          <Step n="01" title="Load" foot="A real Chromium opens the page, waits for it to settle and takes a screenshot." tag="page view">
            <div className="border-2 border-ink bg-white" aria-hidden="true">
              <div className="flex items-center gap-2 border-b-2 border-ink px-2 py-1.5">
                <span className="size-2.5 bg-accent" />
                <span className="size-2.5 bg-ink" />
                <span className="ml-1 flex-1 truncate border-2 border-ink px-2 font-mono text-[0.75rem]">fernway.example/boots</span>
              </div>
              <div className="flex flex-col gap-2 p-3">
                <span className="h-3 w-2/3 bg-ink" />
                <span className="h-14 bg-on-accent-dim" />
                <span className="grid grid-cols-2 gap-2">
                  <span className="h-8 border-2 border-accent" />
                  <span className="h-8 border-2 border-accent" />
                </span>
              </div>
            </div>
          </Step>
          <Step n="02" title="Test" foot="axe-core runs the WCAG 2.2 rules. Heuristics flag what a person must check." tag="issues · alerts">
            <ul className="m-0 flex list-none flex-col gap-[2px] border-2 border-ink bg-ink p-0 font-mono text-[0.8125rem]" aria-hidden="true">
              <li className="flex justify-between bg-white px-3 py-1.5">
                color-contrast<span className="bg-accent px-1.5 text-on-accent">4</span>
              </li>
              <li className="flex justify-between bg-white px-3 py-1.5">
                image-alt<span className="bg-accent px-1.5 text-on-accent">2</span>
              </li>
              <li className="flex justify-between bg-white px-3 py-1.5">
                link-vague<span className="border-2 border-ink px-1">check</span>
              </li>
              <li className="flex justify-between bg-white px-3 py-1.5">
                33 more rules<span className="px-1.5">pass</span>
              </li>
            </ul>
          </Step>
          <Step n="03" title="Map to law" foot="Each failed criterion counts against every law whose WCAG version and level include it." tag="law table">
            <div className="flex flex-col gap-3" aria-hidden="true">
              <span className="self-start bg-ink px-2 py-1 font-mono text-[0.8125rem] text-paper">WCAG 1.4.3 · AA</span>
              <span className="ml-3 h-4 w-0.5 bg-ink" />
              <span className="flex flex-wrap gap-1">
                {LAWS.map((l) => (
                  <span key={l.id} className="border-2 border-accent px-1.5 font-mono text-[0.75rem] text-accent-text">
                    {l.shortName}
                  </span>
                ))}
              </span>
            </div>
          </Step>
          <Step n="04" title="Verdict" foot="A breached or not-breached call per law, with where each failure is and how to fix it." tag="report · JSON">
            <ul className="m-0 grid list-none grid-cols-2 gap-[2px] border-2 border-ink bg-ink p-0" aria-hidden="true">
              {LAWS.map((l) => (
                <li key={l.id} className="flex flex-col gap-1 bg-accent p-1.5 text-on-accent">
                  <span className="truncate text-[0.6875rem] font-bold">{l.shortName}</span>
                  <span className="font-mono text-[0.625rem]">FAIL</span>
                </li>
              ))}
            </ul>
          </Step>
        </ol>
      </section>

      <section id="sample" className="border-b-2 border-ink px-page py-16 lg:py-24" aria-labelledby="sample-report-title">
        <SectionHead id="sample-report-title" title="A real report">
          From a scan of a made-up outdoor shop page with grey prices, pale buttons and images without alt text. Two failures were enough to breach
          every law it was checked against.
        </SectionHead>
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <figure className="m-0 flex min-w-0 flex-col gap-3 lg:col-span-7">
            <img
              className="block h-auto w-full border-2 border-ink"
              src="/report-pageview.webp"
              width={1200}
              height={750}
              alt="The report: a list of findings on the left with the color contrast issue open, and on the right the shop page with numbered red boxes on the product images, the grey prices and the pale Add to cart and Sign up buttons."
              loading="lazy"
            />
            <figcaption className="text-[0.9375rem]">
              <b>The page and its findings, side by side.</b> Pick an issue to see it on the page, or a mark to read its fix.
            </figcaption>
          </figure>
          <figure className="m-0 flex min-w-0 flex-col gap-3 lg:col-span-5">
            <img
              className="block h-auto w-full border-2 border-ink"
              src="/report-verdicts.webp"
              width={700}
              height={542}
              alt="Law verdicts for the United States: ADA Title II, ADA Title III, Section 508, Unruh Act, CA Gov. Code 11546.7 and HB21-1110 are each marked breached for WCAG 1.1.1 and 1.4.3."
              loading="lazy"
            />
            <figcaption className="text-[0.9375rem]">
              <b>Then the verdicts.</b> One cell per law. This scan checked US law.
            </figcaption>
          </figure>
        </div>
      </section>

      <section id="finds" className="border-b-2 border-ink px-page py-16 lg:py-24" aria-labelledby="finds-title">
        <SectionHead id="finds-title" title="What it finds">
          Two kinds of findings. Only issues change a law verdict.
        </SectionHead>
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-7">
            <h3 className="m-0 mb-1 text-title">Issues</h3>
            <p className="m-0 mb-6 text-[0.9375rem]">Proven failures from axe-core and a real keyboard test. Each names the WCAG criterion and every law it breaches.</p>
            <ul className="m-0 grid list-none grid-cols-1 gap-[2px] border-2 border-ink bg-ink p-0 sm:grid-cols-2">
              {ISSUE_EXAMPLES.map((i) => (
                <li key={i.rule} className="flex min-w-0 flex-col gap-3 bg-paper p-4 sm:last:odd:col-span-2">
                  <div className="flex min-h-16 items-center bg-white p-3" aria-hidden="true">
                    {ISSUE_VISUALS[i.rule]}
                  </div>
                  <p className="m-0">{i.what}</p>
                  <p className="m-0 flex justify-between font-mono text-[0.8125rem]">
                    <span className="text-accent-text">{i.rule}</span>
                    <span>WCAG {i.wcag}</span>
                  </p>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-5">
            <h3 className="m-0 mb-1 text-title">Alerts</h3>
            <p className="m-0 mb-6 text-[0.9375rem]">Likely barriers a person must check by hand. Each says how to check it and which laws are at stake.</p>
            <ul className="m-0 list-none border-t-2 border-ink p-0">
              {ALERT_EXAMPLES.map((a) => (
                <li key={a} className="flex items-baseline gap-3 border-b-2 border-ink py-3">
                  <span className="tag">Check</span>
                  {a}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="laws" className="border-b-2 border-ink px-page py-16 lg:py-24" aria-labelledby="laws-title">
        <SectionHead id="laws-title" title="Laws covered">
          A failure counts against a law when its WCAG success criterion is inside the version and level that law requires, minus the law&rsquo;s
          exemptions.
        </SectionHead>
        <div className={`mb-12 grid grid-cols-1 gap-[2px] border-2 border-ink bg-ink ${LAW_COLS[versions.length] ?? LAW_COLS[3]}`}>
          <div className="hidden bg-paper md:block" />
          {versions.map((v) => (
            <div key={v} className="bg-ink px-4 py-3 font-mono font-bold text-paper">
              Asks for WCAG {v}
            </div>
          ))}
          {JURISDICTION_CODES.map((j) => (
            <Fragment key={j}>
              <div className="bg-paper px-4 py-3 text-title">{JURISDICTIONS[j]}</div>
              {versions.map((v) => {
                const laws = LAWS.filter((l) => l.jurisdiction === j && `${l.wcag.version} ${l.wcag.level}` === v);
                return (
                  <div key={v} className="flex min-h-16 flex-wrap content-center gap-2 bg-paper px-4 py-3">
                    {laws.length ? (
                      laws.map((l) => (
                        <span key={l.id} className="field px-2 py-1 font-bold">
                          {l.shortName}
                          {l.region && <> <span className="font-normal text-on-accent-dim">{l.region}</span></>}
                        </span>
                      ))
                    ) : (
                      <span className="font-mono text-[0.8125rem] text-ink/70">none</span>
                    )}
                  </div>
                );
              })}
            </Fragment>
          ))}
        </div>
        <details className="group border-y-2 border-ink">
          <summary className="cursor-pointer py-4 text-title">Who must comply, standards and dates</summary>
        <div className="relative overflow-x-auto pb-6">
          <table className="w-full min-w-[720px] border-collapse text-[0.9375rem]">
            <thead>
              <tr className="border-b-2 border-ink">
                <th scope="col" className="label py-2 pr-4 text-left">Law</th>
                <th scope="col" className="label py-2 pr-4 text-left">Who must comply</th>
                <th scope="col" className="label py-2 pr-4 text-left">Web standard</th>
                <th scope="col" className="label py-2 text-left">Status</th>
              </tr>
            </thead>
            {JURISDICTION_CODES.map((j) => (
              <tbody key={j}>
                <tr>
                  <th scope="rowgroup" colSpan={4} className="pt-8 pb-2 text-left text-title">
                    {JURISDICTIONS[j]}
                  </th>
                </tr>
                {LAWS.filter((l) => l.jurisdiction === j).map((l) => (
                  <tr key={l.id} className="border-t-2 border-ink align-baseline">
                    <th scope="row" className="py-3 pr-4 text-left">
                      <span className="block text-lg font-extrabold">
                        {l.shortName}
                        {l.region && <> <span className="label text-accent-text">{l.region}</span></>}
                      </span>
                      <span className="font-normal">{l.name}</span>
                    </th>
                    <td className="py-3 pr-4">{l.appliesTo}</td>
                    <td className="py-3 pr-4">
                      <span className="block font-mono font-bold">
                        WCAG {l.wcag.version} {l.wcag.level}
                      </span>
                      {l.standard}
                    </td>
                    <td className="py-3">
                      {l.notes}{' '}
                      <a href={l.source} className="font-bold">
                        Source<span className="sr-only"> for {l.shortName}</span>
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
        </details>
      </section>

      <section id="plugins" className="border-b-2 border-ink px-page py-16 lg:py-24" aria-labelledby="plugins-title">
        <SectionHead id="plugins-title" title="Plugins for coding agents">
          One plugin for Claude Code and OpenAI Codex. It gives the agent the scanner as an MCP server, seven skills and three helper agents, so it
          can check, fix and document accessibility while it writes the code.
        </SectionHead>
        <div className="mb-12 grid grid-cols-1 gap-[2px] border-2 border-ink bg-ink lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-4 bg-paper p-6">
            <h3 className="m-0 text-title">Claude Code</h3>
            <pre className="cmd m-0">{`/plugin marketplace add mohofo7/legalized
/plugin install legalized@legalized`}</pre>
            <p className="m-0 text-[0.9375rem]">
              Each skill is a command: <code className="font-mono">/legalized:a11y-audit https://example.com</code>
            </p>
          </div>
          <div className="flex min-w-0 flex-col gap-4 bg-paper p-6">
            <h3 className="m-0 text-title">OpenAI Codex</h3>
            <pre className="cmd m-0">{`codex plugin marketplace add mohofo7/legalized
codex plugin add legalized@legalized`}</pre>
            <p className="m-0 text-[0.9375rem]">
              Call a skill with <code className="font-mono">$legalized:a11y-audit</code>, or just ask. The helper agents are copied in{' '}
              <a href="https://github.com/mohofo7/legalized/tree/main/plugins#openai-codex" className="font-bold">
                one step<span className="sr-only"> (Codex setup guide)</span>
              </a>
              .
            </p>
          </div>
        </div>
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-8">
            <h3 className="m-0 mb-6 text-title">Skills</h3>
            <ul className="m-0 grid list-none grid-cols-1 gap-[2px] border-2 border-ink bg-ink p-0 sm:grid-cols-2">
              {PLUGIN_SKILLS.map((k) => (
                <li key={k.name} className="flex min-w-0 flex-col gap-2 bg-paper p-4 sm:last:odd:col-span-2">
                  <span className="font-mono text-[0.875rem] font-bold text-accent-text">{k.name}</span>
                  <p className="m-0 text-[0.9375rem]">{k.body}</p>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-4">
            <h3 className="m-0 mb-6 text-title">Helper agents</h3>
            <ul className="m-0 list-none border-t-2 border-ink p-0">
              {PLUGIN_AGENTS.map((a) => (
                <li key={a.name} className="flex flex-col gap-1 border-b-2 border-ink py-3 text-[0.9375rem]">
                  <span className="font-mono text-[0.875rem] font-bold">{a.name}</span>
                  {a.body}
                </li>
              ))}
            </ul>
            <p className="m-0 mt-6 text-[0.9375rem]">
              Cursor, VS Code, Windsurf and other MCP clients use the same server:{' '}
              <a href="https://github.com/mohofo7/legalized/tree/main/plugins" className="font-bold">
                setup guides
              </a>
              .
            </p>
          </div>
        </div>
      </section>

      <section className="bg-ink px-page py-16 text-paper lg:py-24" aria-labelledby="run-title">
        <h2 id="run-title" className="m-0 mb-12 text-headline">
          Run it anywhere
        </h2>
        <pre className="cmd m-0">{`pnpm install
pnpm --filter @legalized/core exec playwright install chromium
pnpm build
node packages/cli/dist/index.js scan example.com -j eu,us`}</pre>
        <p className="m-0 mt-8 max-w-[70ch] text-sm text-ink-dim">
          Also as a browser extension for pages behind a login, and as the agent plugins above. Add{' '}
          <code className="font-mono">--json</code> for the full report.
        </p>
      </section>
    </>
  );
}
