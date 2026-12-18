import { DISCLAIMER, JURISDICTIONS, JURISDICTION_CODES, LAWS, type Alert, type Issue, type Jurisdiction, type LawResult, type Report } from '@legalized/core';

const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const JURISDICTION_NAME = JURISDICTIONS;
const IMPACT_LABEL: Record<string, string> = { critical: 'Critical', serious: 'Serious', moderate: 'Moderate', minor: 'Minor' };
const nf = new Intl.NumberFormat('en');

function layout(title: string, body: string, opts: { scripts?: boolean } = {}): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="Scan a website and see which accessibility laws in the EU, US, Canada, UK, Australia, Norway, Switzerland and Japan it breaches, what failed, and how to fix it.">
<link rel="preload" href="/fonts/archivo-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/styles.css">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${opts.scripts ? '<script src="/app.js" defer></script>' : ''}
</head>
<body>
<a class="skip" href="#main">Skip to main content</a>
<header class="masthead">
  <a class="wordmark" href="/" aria-label="legalized, home">legalized</a>
  <nav aria-label="Site">
    <a href="/#laws">Laws covered</a>
    <a href="https://github.com/mohofo7/legalized">Source code</a>
  </nav>
</header>
<main id="main" tabindex="-1">
${body}
</main>
<footer class="colophon">
  <p>${esc(DISCLAIMER)}</p>
  <p>legalized is open source under the MIT license.</p>
</footer>
</body>
</html>`;
}

function scanForm(opts: { url?: string; jurisdictions?: Jurisdiction[]; error?: string; prefix?: string } = {}): string {
  const p = opts.prefix ?? '';
  const checked = (j: Jurisdiction) => (!opts.jurisdictions || opts.jurisdictions.includes(j) ? ' checked' : '');
  const err = opts.error
    ? `<p class="field-error" id="${p}url-error"><strong>Could not scan.</strong> ${esc(opts.error)}</p>`
    : '';
  return `<form class="scan" action="/report" method="get" data-scan-form>
  <div class="scan-row">
    <label for="${p}url">Website address</label>
    <input id="${p}url" name="url" type="text" inputmode="url" autocomplete="url" spellcheck="false" required
      placeholder="example.com" value="${esc(opts.url)}"${opts.error ? ` aria-invalid="true" aria-describedby="${p}url-error"` : ''}>
    <button type="submit">Scan</button>
  </div>
  ${err}
  <fieldset class="jurisdictions">
    <legend>Check against the law of</legend>
    ${JURISDICTION_CODES
      .map((j) => `<label><input type="checkbox" name="j" value="${j.toLowerCase()}"${checked(j)}> ${JURISDICTION_NAME[j]}</label>`)
      .join('\n    ')}
  </fieldset>
  <p class="scan-status" role="status" aria-live="polite" data-scan-status></p>
</form>`;
}

// The home page uses the shared poster theme (public/home.css, built from src/home.css with Tailwind).
function homeLayout(title: string, body: string): string {
  return `<!doctype html>
<html lang="en" data-accent="forest">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="Scan a website and see which accessibility laws in the EU, US, Canada, UK, Australia, Norway, Switzerland and Japan it breaches, what failed, and how to fix it.">
<link rel="preload" href="/fonts/archivo-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/home.css">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<script src="/app.js" defer></script>
</head>
<body>
<a class="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-20 focus:bg-paper focus:p-2" href="#main">Skip to main content</a>
<header class="sticky top-0 z-10 flex items-center justify-between border-b-2 border-ink bg-paper px-page py-4">
  <a class="text-xl font-black tracking-tight no-underline" href="/" aria-label="legalized, home">legalized</a>
  <nav aria-label="Site" class="flex gap-6 text-[0.9375rem] font-semibold">
    <a class="hidden no-underline hover:underline sm:inline" href="#finds">What it finds</a>
    <a class="no-underline hover:underline" href="#laws">Laws covered</a>
    <a class="no-underline hover:underline" href="https://github.com/mohofo7/legalized">Source code</a>
  </nav>
</header>
<main id="main" tabindex="-1">
${body}
</main>
<footer class="field flex flex-col gap-2 px-page py-6 text-[0.9375rem] lg:flex-row lg:justify-between lg:gap-8">
  <p class="m-0 max-w-[80ch]">${esc(DISCLAIMER)}</p>
  <p class="m-0 font-bold">legalized is open source under the MIT license.</p>
</footer>
</body>
</html>`;
}

function homeScanForm(opts: { url?: string; jurisdictions?: Jurisdiction[]; error?: string }): string {
  const checked = (j: Jurisdiction) => (!opts.jurisdictions || opts.jurisdictions.includes(j) ? ' checked' : '');
  const err = opts.error
    ? `<p class="m-0 border-l-4 border-accent pl-3 text-accent-text" id="url-error"><strong>Could not scan.</strong> ${esc(opts.error)}</p>`
    : '';
  return `<form class="flex flex-col gap-4" action="/report" method="get" data-scan-form>
  <div class="flex flex-col gap-2">
    <label for="url" class="label">Website address</label>
    <div class="flex">
      <input id="url" name="url" type="text" inputmode="url" autocomplete="url" spellcheck="false" required
        class="min-w-0 flex-1 border-2 border-r-0 border-ink bg-white px-4 py-3 text-lg" placeholder="example.com" value="${esc(opts.url)}"${opts.error ? ` aria-invalid="true" aria-describedby="url-error"` : ''}>
      <button type="submit" class="btn-action cursor-pointer px-6 py-3">Scan</button>
    </div>
  </div>
  ${err}
  <fieldset class="m-0 flex flex-wrap gap-x-6 gap-y-2 border-0 p-0">
    <legend class="label mb-2">Check against the law of</legend>
    ${JURISDICTION_CODES
      .map((j) => `<label class="flex items-center gap-2"><input class="size-5 accent-ink" type="checkbox" name="j" value="${j.toLowerCase()}"${checked(j)}> ${JURISDICTION_NAME[j]}</label>`)
      .join('\n    ')}
  </fieldset>
  <p class="m-0 min-h-[1.5em] text-[0.9375rem]" role="status" aria-live="polite" data-scan-status></p>
</form>`;
}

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
  { title: 'Before a launch', body: 'Scan the pages that matter and fix what breaks the law before anyone else finds it.' },
  { title: 'After a demand letter', body: 'See which laws a page breaches, with the WCAG criterion and the element for each failure.' },
  { title: 'In CI', body: 'The CLI exits with 1 when any law is breached, so a build can fail on it.' },
  { title: 'Behind a login', body: 'The browser extension checks the open tab, and the MCP server hands reports to coding agents.' },
];

// Grid columns for the law matrix, by how many WCAG versions the laws ask for (literal for Tailwind).
const LAW_COLS = ['', 'md:grid-cols-[10rem_1fr]', 'md:grid-cols-[10rem_1fr_1fr]', 'md:grid-cols-[10rem_1fr_1fr_1fr]'];

// Small pictures for the "What it's for" cards. Decorative: the card text says the same.
const USE_VISUALS = [
  `<div class="flex min-h-32 flex-col justify-center gap-2 border-2 border-ink bg-white p-3 font-mono text-[0.75rem]" aria-hidden="true"><span class="flex items-center gap-2"><span class="block h-2 w-1/2 bg-ink"></span><span class="ml-auto bg-accent px-1.5 text-on-accent">3</span></span><span class="flex items-center gap-2"><span class="block h-2 w-2/3 bg-ink/30"></span><span class="ml-auto bg-accent px-1.5 text-on-accent">1</span></span><span class="flex items-center gap-2"><span class="block h-2 w-2/5 bg-ink/30"></span><span class="ml-auto border-2 border-ink px-1">0</span></span><span class="mt-1 self-start bg-ink px-1.5 text-paper">fix before launch</span></div>`,
  `<div class="flex min-h-32 flex-col justify-center gap-2 border-2 border-ink bg-white p-3 font-mono text-[0.75rem]" aria-hidden="true"><span class="border-l-4 border-ink pl-2 font-sans text-[0.8125rem] italic">&ldquo;&hellip;your website is not accessible under the ADA&hellip;&rdquo;</span><span class="grid grid-cols-3 gap-[2px] bg-ink p-[2px]"><span class="bg-accent px-1 text-on-accent">ADA III</span><span class="bg-accent px-1 text-on-accent">1.4.3</span><span class="bg-accent px-1 text-on-accent">.price</span></span></div>`,
  `<div class="flex min-h-32 flex-col justify-center gap-1 bg-ink p-3 font-mono text-[0.75rem] text-paper" aria-hidden="true"><span class="text-ink-dim">$ legalized scan shop.example</span><span>EAA&nbsp;&nbsp;&nbsp;&nbsp;breached</span><span>ADA&nbsp;&nbsp;&nbsp;&nbsp;breached</span><span class="mt-1 self-start bg-accent px-1.5 text-on-accent">exit 1 &middot; build failed</span></div>`,
  `<div class="flex min-h-32 flex-col justify-center gap-2 border-2 border-ink bg-white p-3 font-mono text-[0.75rem]" aria-hidden="true"><span class="flex items-center gap-2 border-2 border-ink px-2 py-1"><span class="size-2.5 bg-ink"></span>account.example/orders<span class="ml-auto size-4 bg-accent"></span></span><span class="ml-auto w-3/4 border-2 border-ink bg-paper p-2 font-sans"><b class="block text-[0.8125rem]">legalized</b><span class="text-[0.75rem]">This tab: 2 issues, 4 laws</span></span></div>`,
];

// One tiny broken example per issue rule, for the "What it finds" cards.
const ISSUE_VISUALS: Record<string, string> = {
  'color-contrast': `<span class="flex items-center gap-3"><span class="text-3xl font-bold text-[#c8c8c8]">Aa</span><span class="font-mono text-[0.75rem]">1.6 : 1</span><span class="text-3xl font-bold text-ink">Aa</span><span class="font-mono text-[0.75rem]">18 : 1</span></span>`,
  'image-alt': `<span class="flex items-center gap-3"><span class="block h-10 w-16 bg-on-accent-dim"></span><span class="font-mono text-[0.75rem]">&lt;img src="boot.jpg"&gt;<br><span class="text-accent-text">alt = ?</span></span></span>`,
  label: `<span class="flex w-full flex-col gap-1"><span class="block h-7 w-full border-2 border-ink/40"></span><span class="font-mono text-[0.75rem] text-accent-text">no &lt;label&gt;, only a placeholder</span></span>`,
  'link-name': `<span class="flex items-center gap-3"><span class="flex size-9 items-center justify-center border-2 border-ink text-lg">&rarr;</span><span class="font-mono text-[0.75rem]">&lt;a href="/next"&gt;&lt;svg/&gt;&lt;/a&gt;<br><span class="text-accent-text">name = &ldquo;&rdquo;</span></span></span>`,
  'html-has-lang': `<span class="font-mono text-[0.8125rem]">&lt;html<span class="bg-on-accent-dim px-1 text-accent-text">&nbsp;lang=?&nbsp;</span>&gt;</span>`,
};

export function renderHome(opts: { url?: string; jurisdictions?: Jurisdiction[]; error?: string } = {}): string {
  const byJ = (j: Jurisdiction) => LAWS.filter((l) => l.jurisdiction === j);
  const versions = [...new Set(LAWS.map((l) => `${l.wcag.version} ${l.wcag.level}`))].sort();
  return homeLayout(
    opts.error ? 'Scan failed · legalized' : 'legalized · Accessibility law checker',
    `<section class="border-b-2 border-ink" aria-labelledby="intro-title">
 <div class="mx-auto grid max-w-page grid-cols-1 lg:min-h-[min(calc(100svh-66px),56rem)] lg:grid-cols-12 min-[90rem]:border-x-2 min-[90rem]:border-ink">
  <div class="flex flex-col justify-between gap-12 px-6 py-10 lg:col-span-5 lg:px-8 lg:py-12">
    <div class="flex flex-col gap-6">
      <p class="label m-0">Accessibility law checker</p>
      <h1 id="intro-title" class="m-0 text-display lg:text-[clamp(3.5rem,5.6vw,6rem)]">Which laws does your site break?</h1>
      <p class="m-0 max-w-[38ch] text-xl leading-snug">Enter an address. legalized loads the page in a real browser, runs automated WCAG 2.2 checks, and tells you which laws in the EU, US, Canada, UK, Australia, Norway, Switzerland and Japan each failure breaches, where it is, and how to fix it.</p>
    </div>
    ${homeScanForm(opts)}
  </div>
  <figure class="field bg-lattice m-0 flex flex-col justify-center gap-6 px-6 py-10 lg:col-span-7 lg:px-10 lg:py-12" aria-labelledby="sample-title">
    <p class="label m-0 text-on-accent-dim" id="sample-title">Sample report: one low-contrast footer tagline, one law per jurisdiction shown</p>
    <ul class="m-0 grid list-none grid-cols-2 border-t-2 border-l-2 border-on-accent p-0 sm:grid-cols-4">
      ${JURISDICTION_CODES.map((j) => LAWS.find((l) => l.jurisdiction === j)!).map(
        (l) => `<li class="flex flex-col gap-1 border-r-2 border-b-2 border-on-accent p-4">
        <span class="label text-on-accent-dim">${esc(l.region ?? JURISDICTION_NAME[l.jurisdiction])}</span>
        <span class="text-title">${esc(l.shortName)}</span>
        <span class="font-mono text-[0.875rem]">FAIL 1.4.3</span>
      </li>`,
      ).join('')}
    </ul>
    <div class="well flex flex-col gap-1">
      <span class="font-sans font-bold">Elements must meet minimum color contrast ratio thresholds</span>
      <span>WCAG 1.4.3 Contrast (Minimum), AA · where: .footer__tagline</span>
      <span>Fix: raise the contrast between text and its background to at least 4.5:1.</span>
    </div>
    <figcaption class="text-[0.9375rem] text-on-accent-dim"><b class="text-on-accent">One failure, ${LAWS.length} laws.</b> Contrast is in every law's target, so a single grey tagline breaches all of them.</figcaption>
  </figure>
 </div>
</section>

<section class="border-b-2 border-ink px-page py-16 lg:py-24" aria-labelledby="uses-title">
  <div class="mb-12 grid items-end gap-4 lg:grid-cols-12 lg:gap-8">
    <h2 id="uses-title" class="m-0 text-headline lg:col-span-7">What it&rsquo;s for</h2>
    <p class="m-0 max-w-[46ch] lg:col-span-5">Most scanners stop at WCAG rule names. legalized says which law each failure breaches, so a developer gets the fix and a manager gets the verdict.</p>
  </div>
  <ul class="m-0 grid list-none grid-cols-1 gap-[2px] border-2 border-ink bg-ink p-0 md:grid-cols-2 lg:grid-cols-4">
    ${USES.map(
      (u, i) => `<li class="flex min-w-0 flex-col gap-4 bg-paper p-6">
      ${USE_VISUALS[i]}
      <h3 class="m-0 text-title">${u.title}</h3>
      <p class="m-0 text-[0.9375rem]">${u.body}</p>
    </li>`,
    ).join('')}
  </ul>
</section>

<section id="how" class="field bg-lattice border-b-2 border-ink px-page py-16 lg:py-24" aria-labelledby="how-title">
  <div class="mb-12 grid items-end gap-4 lg:grid-cols-12 lg:gap-8">
    <h2 id="how-title" class="m-0 text-headline lg:col-span-7">How a scan works</h2>
    <p class="m-0 max-w-[46ch] text-on-accent-dim lg:col-span-5">Four stages, about ten seconds. The numbers below come from a real scan of the sample shop page in the next section.</p>
  </div>
  <ol class="m-0 grid list-none grid-cols-1 gap-[2px] border-2 border-ink bg-ink p-0 md:grid-cols-2 lg:grid-cols-4">
    <li class="flex min-w-0 flex-col gap-4 bg-paper p-5 text-ink">
      <div class="flex items-baseline justify-between gap-3"><h3 class="m-0 text-title">Load</h3><span class="font-mono text-[0.8125rem] text-accent-text">01</span></div>
      <div class="border-2 border-ink bg-white" aria-hidden="true">
        <div class="flex items-center gap-2 border-b-2 border-ink px-2 py-1.5"><span class="size-2.5 bg-accent"></span><span class="size-2.5 bg-ink"></span><span class="ml-1 flex-1 truncate border-2 border-ink px-2 font-mono text-[0.75rem]">fernway.example/boots</span></div>
        <div class="flex flex-col gap-2 p-3"><span class="h-3 w-2/3 bg-ink"></span><span class="h-14 bg-on-accent-dim"></span><span class="grid grid-cols-2 gap-2"><span class="h-8 border-2 border-accent"></span><span class="h-8 border-2 border-accent"></span></span></div>
      </div>
      <p class="m-0 mt-auto text-[0.9375rem]">A real Chromium opens the page, waits for it to settle and takes a screenshot. <span class="font-mono text-[0.8125rem] text-accent-text">page view</span></p>
    </li>
    <li class="flex min-w-0 flex-col gap-4 bg-paper p-5 text-ink">
      <div class="flex items-baseline justify-between gap-3"><h3 class="m-0 text-title">Test</h3><span class="font-mono text-[0.8125rem] text-accent-text">02</span></div>
      <ul class="m-0 flex list-none flex-col gap-[2px] border-2 border-ink bg-ink p-0 font-mono text-[0.8125rem]" aria-hidden="true">
        <li class="flex justify-between bg-white px-3 py-1.5">color-contrast<span class="bg-accent px-1.5 text-on-accent">5</span></li>
        <li class="flex justify-between bg-white px-3 py-1.5">image-alt<span class="bg-accent px-1.5 text-on-accent">2</span></li>
        <li class="flex justify-between bg-white px-3 py-1.5">link-purpose<span class="border-2 border-ink px-1">check</span></li>
        <li class="flex justify-between bg-white px-3 py-1.5">31 more rules<span class="px-1.5">pass</span></li>
      </ul>
      <p class="m-0 mt-auto text-[0.9375rem]">axe-core runs the WCAG 2.2 rules. Heuristics flag what a person must check. <span class="font-mono text-[0.8125rem] text-accent-text">issues · alerts</span></p>
    </li>
    <li class="flex min-w-0 flex-col gap-4 bg-paper p-5 text-ink">
      <div class="flex items-baseline justify-between gap-3"><h3 class="m-0 text-title">Map to law</h3><span class="font-mono text-[0.8125rem] text-accent-text">03</span></div>
      <div class="flex flex-col gap-3" aria-hidden="true">
        <span class="self-start bg-ink px-2 py-1 font-mono text-[0.8125rem] text-paper">WCAG 1.4.3 · AA</span>
        <span class="ml-3 h-4 w-0.5 bg-ink"></span>
        <span class="flex flex-wrap gap-1">${LAWS.map((l) => `<span class="border-2 border-accent px-1.5 font-mono text-[0.75rem] text-accent-text">${esc(l.shortName)}</span>`).join('')}</span>
      </div>
      <p class="m-0 mt-auto text-[0.9375rem]">Each failed criterion counts against every law whose WCAG version and level include it. <span class="font-mono text-[0.8125rem] text-accent-text">law table</span></p>
    </li>
    <li class="flex min-w-0 flex-col gap-4 bg-paper p-5 text-ink">
      <div class="flex items-baseline justify-between gap-3"><h3 class="m-0 text-title">Verdict</h3><span class="font-mono text-[0.8125rem] text-accent-text">04</span></div>
      <ul class="m-0 grid list-none grid-cols-2 gap-[2px] border-2 border-ink bg-ink p-0" aria-hidden="true">
        ${LAWS.map((l) => `<li class="flex flex-col gap-1 bg-accent p-1.5 text-on-accent"><span class="truncate text-[0.6875rem] font-bold">${esc(l.shortName)}</span><span class="font-mono text-[0.625rem]">FAIL</span></li>`).join('')}
      </ul>
      <p class="m-0 mt-auto text-[0.9375rem]">A breached or not-breached call per law, with where each failure is and how to fix it. <span class="font-mono text-[0.8125rem] text-accent-text">report · JSON</span></p>
    </li>
  </ol>
</section>

<section id="sample" class="border-b-2 border-ink px-page py-16 lg:py-24" aria-labelledby="sample-report-title">
  <div class="mb-12 grid items-end gap-4 lg:grid-cols-12 lg:gap-8">
    <h2 id="sample-report-title" class="m-0 text-headline lg:col-span-7">A real report</h2>
    <p class="m-0 max-w-[46ch] lg:col-span-5">From a scan of a made-up outdoor shop page with grey prices, pale buttons and images without alt text. Two failures were enough to breach all eight laws.</p>
  </div>
  <div class="grid grid-cols-1 gap-8 lg:grid-cols-12">
    <figure class="m-0 flex min-w-0 flex-col gap-3 lg:col-span-12">
      <img class="block h-auto w-full border-2 border-ink" src="/report-verdicts.webp" width="1280" height="525" alt="Law verdicts: all eight laws, EAA, WAD, ADA Title II, ADA Title III, Section 508, ACA, AODA and SGQRI 008, are marked breached for WCAG 1.1.1 and 1.4.3. Below, 2 legal issues, 7 failing elements, 2 alerts to check and 31 checks passed." loading="lazy">
      <figcaption class="text-[0.9375rem]"><b>Verdicts first.</b> One cell per law, then the counts.</figcaption>
    </figure>
    <figure class="m-0 flex min-w-0 flex-col gap-3 lg:col-span-8 lg:col-start-3">
      <img class="block h-auto w-full border-2 border-ink" src="/report-pageview.webp" width="1236" height="768" alt="Page view: a screenshot of the shop page with numbered red boxes on the two product images, the grey prices and the pale Add to cart and Sign up buttons." loading="lazy">
      <figcaption class="text-[0.9375rem]"><b>Then the page view.</b> Each numbered box links to its issue and the fix.</figcaption>
    </figure>
  </div>
</section>

<section id="finds" class="border-b-2 border-ink px-page py-16 lg:py-24" aria-labelledby="finds-title">
  <div class="mb-12 grid items-end gap-4 lg:grid-cols-12 lg:gap-8">
    <h2 id="finds-title" class="m-0 text-headline lg:col-span-7">What it finds</h2>
    <p class="m-0 max-w-[46ch] lg:col-span-5">Two kinds of findings. Only issues change a law verdict.</p>
  </div>
  <div class="grid gap-12 lg:grid-cols-12 lg:gap-8">
    <div class="lg:col-span-7">
      <h3 class="m-0 mb-1 text-title">Issues</h3>
      <p class="m-0 mb-6 text-[0.9375rem]">Proven failures from axe-core. Each names the WCAG criterion and every law it breaches.</p>
      <ul class="m-0 grid list-none grid-cols-1 gap-[2px] border-2 border-ink bg-ink p-0 sm:grid-cols-2">
        ${ISSUE_EXAMPLES.map(
          (i) => `<li class="flex min-w-0 flex-col gap-3 bg-paper p-4 sm:last:odd:col-span-2">
          <div class="flex min-h-16 items-center bg-white p-3" aria-hidden="true">${ISSUE_VISUALS[i.rule]}</div>
          <p class="m-0">${i.what}</p>
          <p class="m-0 flex justify-between font-mono text-[0.8125rem]"><span class="text-accent-text">${i.rule}</span><span>WCAG ${i.wcag}</span></p>
        </li>`,
        ).join('')}
      </ul>
    </div>
    <div class="lg:col-span-5">
      <h3 class="m-0 mb-1 text-title">Alerts</h3>
      <p class="m-0 mb-6 text-[0.9375rem]">Likely barriers a person must check by hand. Each says how to check it and which laws are at stake.</p>
      <ul class="m-0 list-none border-t-2 border-ink p-0">
        ${ALERT_EXAMPLES.map((a) => `<li class="flex items-baseline gap-3 border-b-2 border-ink py-3"><span class="tag">Check</span>${a}</li>`).join('')}
      </ul>
    </div>
  </div>
</section>

<section id="laws" class="border-b-2 border-ink px-page py-16 lg:py-24" aria-labelledby="laws-title">
  <div class="mb-12 grid items-end gap-4 lg:grid-cols-12 lg:gap-8">
    <h2 id="laws-title" class="m-0 text-headline lg:col-span-7">Laws covered</h2>
    <p class="m-0 max-w-[46ch] lg:col-span-5">A failure counts against a law when its WCAG success criterion is inside the version and level that law requires, minus the law's exemptions.</p>
  </div>
  <div class="mb-12 grid grid-cols-1 gap-[2px] border-2 border-ink bg-ink ${LAW_COLS[versions.length] ?? LAW_COLS[3]}">
    <div class="hidden bg-paper md:block"></div>
    ${versions.map((v) => `<div class="bg-ink px-4 py-3 font-mono font-bold text-paper">Asks for WCAG ${v}</div>`).join('')}
    ${(['EU', 'US', 'CA'] as Jurisdiction[])
      .map(
        (j) => `<div class="bg-paper px-4 py-3 text-title">${JURISDICTION_NAME[j]}</div>
    ${versions
      .map(
        (v) => `<div class="flex min-h-16 flex-wrap content-center gap-2 bg-paper px-4 py-3">${byJ(j)
          .filter((l) => `${l.wcag.version} ${l.wcag.level}` === v)
          .map((l) => `<span class="field px-2 py-1 font-bold">${esc(l.shortName)}${l.region ? ` <span class="font-normal text-on-accent-dim">${esc(l.region)}</span>` : ''}</span>`)
          .join('') || '<span class="font-mono text-[0.8125rem] text-ink/50">none</span>'}</div>`,
      )
      .join('')}`,
      )
      .join('')}
  </div>
  <details class="group border-y-2 border-ink">
  <summary class="cursor-pointer py-4 text-title">Who must comply, standards and dates</summary>
  <div class="relative overflow-x-auto pb-6">
  <table class="w-full min-w-[720px] border-collapse text-[0.9375rem]">
    <thead><tr class="border-b-2 border-ink"><th scope="col" class="label py-2 pr-4 text-left">Law</th><th scope="col" class="label py-2 pr-4 text-left">Who must comply</th><th scope="col" class="label py-2 pr-4 text-left">Web standard</th><th scope="col" class="label py-2 text-left">Status</th></tr></thead>
    ${JURISDICTION_CODES
      .map(
        (j) => `<tbody>
      <tr><th scope="rowgroup" colspan="4" class="pt-8 pb-2 text-left text-title">${JURISDICTION_NAME[j]}</th></tr>
      ${byJ(j)
        .map(
          (l) => `<tr class="border-t-2 border-ink align-baseline">
        <th scope="row" class="py-3 pr-4 text-left"><span class="block text-lg font-extrabold">${esc(l.shortName)}${l.region ? ` <span class="label text-accent-text">${esc(l.region)}</span>` : ''}</span><span class="font-normal">${esc(l.name)}</span></th>
        <td class="py-3 pr-4">${esc(l.appliesTo)}</td>
        <td class="py-3 pr-4"><span class="block font-mono font-bold">WCAG ${l.wcag.version} ${l.wcag.level}</span>${esc(l.standard)}</td>
        <td class="py-3">${esc(l.notes)} <a href="${esc(l.source)}" class="font-bold">Source<span class="sr-only"> for ${esc(l.shortName)}</span></a></td>
      </tr>`,
        )
        .join('')}
    </tbody>`,
      )
      .join('')}
  </table>
  </div>
  </details>
</section>

<section class="bg-ink px-page py-16 text-paper lg:py-24" aria-labelledby="run-title">
  <h2 id="run-title" class="m-0 mb-12 text-headline">Run it anywhere</h2>
  <pre class="cmd m-0">pnpm install
pnpm --filter @legalized/core exec playwright install chromium
pnpm build
node packages/cli/dist/index.js scan example.com -j eu,us</pre>
  <p class="m-0 mt-8 max-w-[70ch] text-sm text-ink-dim">Also as a browser extension for pages behind a login, and an MCP server for Claude Code, Cursor, VS Code and Codex. Add <code class="font-mono">--json</code> for the full report.</p>
</section>`,
  );
}

function verdictCell(l: LawResult): string {
  const fail = l.status === 'fail';
  return `<li class="verdict${fail ? ' is-fail' : ''}">
    <a href="#law-${esc(l.id)}">
      <span class="verdict-law">${esc(l.shortName)}</span>
      <span class="verdict-region">${esc(l.region ?? JURISDICTION_NAME[l.jurisdiction])}</span>
      <span class="verdict-state">${fail ? 'Breached' : 'No automated failures'}</span>
      ${fail ? `<span class="verdict-sc"><span class="visually-hidden">WCAG criteria: </span>${l.failingCriteria.map(esc).join(' ')}</span>` : ''}
    </a>
  </li>`;
}

function issueBlock(v: Issue | Alert, n: number, idPrefix: string): string {
  const id = `${idPrefix}-${n}`;
  const alert = 'verify' in v;
  const heuristic = alert && v.source === 'heuristic';
  const shown = v.elements.slice(0, 5);
  const rest = v.elements.slice(5);
  const el = (e: Issue['elements'][number]) => `<li>
        <code class="selector">${esc(e.target.join(' › '))}</code>
        <pre class="snippet"><code>${esc(e.html)}</code></pre>
        ${e.contrast ? `<p class="node-contrast">Contrast <strong>${esc(e.contrast.ratio)}:1</strong>, needs ${esc(e.contrast.required)}:1</p>` : ''}
        ${e.failureSummary ? `<p class="node-summary">${esc(e.failureSummary)}</p>` : ''}
      </li>`;
  return `<li class="issue" id="${id}" data-laws="${esc(v.laws.map((l) => l.id).join(' '))}">
  <article aria-labelledby="${id}-t">
    <div class="issue-meta">
      ${
        alert
          ? `<span class="impact impact-alert">Check</span><span class="mark-n mark-alert" aria-hidden="true">A${n}</span>`
          : `<span class="impact impact-${esc(v.impact ?? 'none')}">${esc(IMPACT_LABEL[v.impact ?? ''] ?? 'Unrated')}</span>${idPrefix === 'issue' ? `<span class="mark-n" aria-hidden="true">${n}</span>` : ''}`
      }
      <span class="count">${nf.format(v.elements.length)} element${v.elements.length === 1 ? '' : 's'}</span>
    </div>
    <div class="issue-body">
      <h3 id="${id}-t">${esc(v.title)}</h3>
      <dl class="issue-facts">
        <dt>${alert ? 'Why flagged' : 'What failed'}</dt><dd>${esc(v.description)}</dd>
        ${alert ? `<dt>How to check</dt><dd class="fix">${esc(v.verify)}</dd>` : ''}
        ${
          heuristic
            ? ''
            : `<dt>How to fix</dt><dd class="fix">${esc(v.fix)} <a href="${esc(v.helpUrl)}">Rule details<span class="visually-hidden">: ${esc(v.ruleId)}</span></a></dd>`
        }
        <dt>WCAG</dt><dd>${
          v.wcag.length
            ? v.wcag.map((c) => `<a href="${esc(c.url)}">${esc(c.id)} ${esc(c.title)}</a> <span class="level">Level ${c.level}, WCAG ${c.since}</span>`).join('<br>')
            : alert
              ? 'Not mapped to a success criterion'
              : 'Best practice, not mapped to a success criterion'
        }</dd>
        ${v.laws.length ? `<dt>${alert ? 'Laws at stake' : 'Laws breached'}</dt><dd><ul class="law-tags">${v.laws.map((l) => `<li>${esc(l.shortName)}</li>`).join('')}</ul></dd>` : ''}
      </dl>
      <details class="where">
        <summary>Where on the page <span class="count">(${nf.format(v.elements.length)})</span></summary>
        <ol class="nodes">${shown.map(el).join('')}</ol>
        ${rest.length ? `<details class="more"><summary>Show ${nf.format(rest.length)} more</summary><ol class="nodes" start="6">${rest.map(el).join('')}</ol></details>` : ''}
      </details>
    </div>
  </article>
</li>`;
}

const n0 = (x: number) => Math.round(x);

/** Annotated screenshot with switchable layers. Pure HTML/SVG + CSS (:has on radio buttons), no JS or inline styles (CSP). */
function pageView(r: Report, legal: Issue[]): string {
  const p = r.page;
  if (!p) return '';
  const H = p.height;
  const marker = (href: string, label: string, text: string, kind: 'issue' | 'alert', b: { x: number; y: number; width: number; height: number }) => {
    const w = Math.max(24, text.length * 9 + 10);
    const mx = Math.max(0, b.x - 6);
    const my = Math.max(0, b.y - 26);
    // Page-level findings (e.g. missing lang) cover the whole shot: a frame round everything adds nothing.
    const whole = b.width >= p.width * 0.9 && b.height >= H * 0.9;
    return `<a href="#${href}" class="pv-mark pv-${kind}" aria-label="${esc(label)}">
      ${whole ? '' : `<rect class="pv-box" x="${n0(b.x)}" y="${n0(b.y)}" width="${n0(Math.max(b.width, 4))}" height="${n0(Math.max(b.height, 4))}"/>`}
      <rect class="pv-tag" x="${n0(mx)}" y="${n0(my)}" width="${w}" height="24"/>
      <text x="${n0(mx + w / 2)}" y="${n0(my + 17)}">${esc(text)}</text>
    </a>`;
  };
  const inShot = (b?: { y: number }) => b && b.y < H;
  const issueMarks = legal.flatMap((v, i) =>
    v.elements.filter((e) => inShot(e.box)).map((e) => marker(`issue-${i + 1}`, `Issue ${i + 1}: ${v.title}`, String(i + 1), 'issue', e.box!)),
  );
  const alertMarks = r.alerts.flatMap((a, i) =>
    a.elements.filter((e) => inShot(e.box)).map((e) => marker(`alert-${i + 1}`, `Alert A${i + 1}: ${a.title}`, `A${i + 1}`, 'alert', e.box!)),
  );
  const landmarks = p.landmarks
    .filter((l) => l.box.y < H)
    .map(
      (l) => `<rect class="pv-landmark" x="${l.box.x + 1}" y="${l.box.y + 1}" width="${Math.max(l.box.width - 2, 2)}" height="${Math.max(l.box.height - 2, 2)}"/>
      <rect class="pv-ltag" x="${l.box.x}" y="${l.box.y}" width="${(l.label ? l.role.length + l.label.length + 2 : l.role.length) * 7.5 + 12}" height="20"/>
      <text class="pv-ltext" x="${l.box.x + 6}" y="${l.box.y + 14}">${esc(l.label ? `${l.role}: ${l.label}` : l.role)}</text>`,
    )
    .join('');
  const headings = p.headings
    .filter((h) => h.box.y < H)
    .map(
      (h) => `<rect class="pv-heading" x="${h.box.x - 2}" y="${h.box.y - 2}" width="${h.box.width + 4}" height="${h.box.height + 4}"/>
      <rect class="pv-htag" x="${Math.max(0, h.box.x - 30)}" y="${h.box.y}" width="28" height="20"/>
      <text class="pv-htext" x="${Math.max(0, h.box.x - 30) + 14}" y="${h.box.y + 14}">H${h.level}</text>`,
    )
    .join('');
  const order = p.focusOrder.filter((f) => f.box.y < H);
  const pt = (f: (typeof order)[number]) => `${f.box.x + 2},${f.box.y + f.box.height / 2}`;
  const orderSvg = `<polyline class="pv-path" points="${order.map(pt).join(' ')}"/>${order
    .map((f, i) => `<circle class="pv-dot" cx="${f.box.x + 2}" cy="${f.box.y + f.box.height / 2}" r="12"/><text class="pv-dtext" x="${f.box.x + 2}" y="${f.box.y + f.box.height / 2 + 4}">${i + 1}</text>`)
    .join('')}`;
  const cut = H >= 8000;
  const views: [string, string][] = [
    ['issues', `Issues (${issueMarks.length})`],
    ['alerts', `Alerts (${alertMarks.length})`],
    ['structure', 'Structure'],
    ['order', 'Keyboard order'],
  ];
  return `<section class="pageview" aria-labelledby="pv-title">
  <div class="issues-head">
    <h2 id="pv-title">Page view</h2>
    <fieldset class="pv-switch">
      <legend class="visually-hidden">Show on the screenshot</legend>
      ${views
        .map(([k, label], i) => `<label><input type="radio" name="pv" value="${k}" id="pv-${k}"${i === 0 ? ' checked' : ''}><span>${label}</span></label>`)
        .join('')}
    </fieldset>
  </div>
  <p class="section-note pv-note pv-note-issues">Each red number marks an element that breaches a law. Select it to jump to the issue and its fix.</p>
  <p class="section-note pv-note pv-note-alerts">Each outlined label marks something to check by hand. Select it to see how.</p>
  <p class="section-note pv-note pv-note-structure">Landmarks are outlined in blue, headings in black with their level. The outline below is what screen reader users navigate by.</p>
  <p class="section-note pv-note pv-note-order">${nf.format(p.focusOrder.length)} elements receive keyboard focus, numbered in Tab order. Check the order follows the visual layout.</p>
  <div class="pv-frame" tabindex="0" role="group" aria-label="Screenshot of ${esc(r.title || r.url)}, ${nf.format(p.width)} pixels wide">
    <svg class="pv-svg" viewBox="0 0 ${p.width} ${H}" width="${p.width}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <image href="${esc(p.screenshot)}" x="0" y="0" width="${p.width}" height="${H}"/>
      <g class="pv-layer pv-layer-issues">${issueMarks.join('')}</g>
      <g class="pv-layer pv-layer-alerts">${alertMarks.join('')}</g>
      <g class="pv-layer pv-layer-structure" aria-hidden="true">${landmarks}${headings}</g>
      <g class="pv-layer pv-layer-order" aria-hidden="true">${orderSvg}</g>
    </svg>
  </div>
  ${cut ? '<p class="pv-cut">The screenshot stops at 8,000 pixels. Elements further down are listed below but not marked.</p>' : ''}
  <div class="pv-outline">
    <h3>Heading outline</h3>
    ${
      p.headings.length
        ? `<ol>${p.headings.map((h) => `<li class="lv-${h.level}"><span class="lv">H${h.level}</span> ${esc(h.text) || '<em>(empty heading)</em>'}</li>`).join('')}</ol>`
        : '<p>No headings found. Screen reader users cannot skim this page by section.</p>'
    }
  </div>
</section>`;
}

export function renderReport(r: Report, opts: { jurisdictions?: Jurisdiction[] } = {}): string {
  const legal = r.violations.filter((v) => !v.bestPractice);
  const practice = r.violations.filter((v) => v.bestPractice);
  const s = r.summary;
  const host = (() => {
    try {
      return new URL(r.url).host;
    } catch {
      return r.url;
    }
  })();
  const qs = new URLSearchParams({ url: r.url });
  for (const j of opts.jurisdictions ?? []) qs.append('j', j.toLowerCase());
  const scanned = new Date(r.scannedAt);
  const groups = JURISDICTION_CODES.filter((j) => r.laws.some((l) => l.jurisdiction === j));

  return layout(
    `${s.lawsFailed ? `${s.lawsFailed} laws breached` : 'No automated failures'} · ${host} · legalized`,
    `<section class="report-head" aria-labelledby="report-title">
  <h1 id="report-title"><span class="visually-hidden">Accessibility law report for </span>${esc(r.title || host)}</h1>
  <p class="report-url"><a href="${esc(r.url)}">${esc(r.url)}</a></p>
  <p class="report-when">Scanned <time datetime="${esc(r.scannedAt)}">${esc(scanned.toUTCString().replace(' GMT', ' UTC'))}</time> with axe-core ${esc(r.engine.version)}. <a href="/report?${esc(qs.toString())}" rel="nofollow">Scan again</a> · <a href="/api/scan?${esc(qs.toString())}" download="legalized-${esc(host)}.json">Download JSON</a></p>
</section>

<section class="verdicts" aria-labelledby="verdicts-title">
  <div class="verdicts-head">
    <h2 id="verdicts-title">Law verdicts</h2>
    <p class="tally"><strong>${nf.format(s.lawsFailed)}</strong> of ${nf.format(r.laws.length)} laws breached by automated checks</p>
  </div>
  <div class="verdict-groups">
  ${groups
    .map(
      (j) => `<div class="verdict-group" data-n="${r.laws.filter((l) => l.jurisdiction === j).length}">
    <h3>${JURISDICTION_NAME[j]}</h3>
    <ul>${r.laws.filter((l) => l.jurisdiction === j).map(verdictCell).join('')}</ul>
  </div>`,
    )
    .join('')}
  </div>
  <p class="verdict-note">“No automated failures” is not a pass. Automated checks cover only part of each law; keyboard, screen reader and content review are still needed.</p>
</section>

<section class="summary" aria-labelledby="summary-title">
  <h2 id="summary-title" class="visually-hidden">Summary</h2>
  <dl class="figures">
    <div><dt>Legal issues</dt><dd>${nf.format(legal.length)}</dd></div>
    <div><dt>Failing elements</dt><dd>${nf.format(legal.reduce((n, v) => n + v.elements.length, 0))}</dd></div>
    ${(['critical', 'serious'] as const)
      .map((imp) => {
        const n = legal.filter((v) => v.impact === imp).length;
        return `<div${n ? ' class="fig-alert"' : ''}><dt>${IMPACT_LABEL[imp]}</dt><dd>${nf.format(n)}</dd></div>`;
      })
      .join('')}
    <div><dt><a href="#alerts-title">Alerts to check</a></dt><dd>${nf.format(s.alerts)}</dd></div>
    <div><dt>Checks passed</dt><dd>${nf.format(s.passes)}</dd></div>
  </dl>
</section>

${pageView(r, legal)}

<section class="issues" aria-labelledby="issues-title">
  <div class="issues-head">
    <h2 id="issues-title">Issues that breach a law</h2>
    <div class="filter" data-filter hidden>
      <label for="law-filter">Show issues for</label>
      <select id="law-filter">
        <option value="">All laws</option>
        ${r.laws.map((l) => `<option value="${esc(l.id)}">${esc(l.shortName)}${l.region ? ` (${esc(l.region)})` : ''}</option>`).join('')}
      </select>
      <p class="filter-count" role="status" aria-live="polite" data-filter-count></p>
    </div>
  </div>
  ${
    legal.length
      ? `<ol class="issue-list">${legal.map((v, i) => issueBlock(v, i + 1, 'issue')).join('')}</ol>`
      : `<p class="empty">Automated checks found no failures that breach the selected laws. Work through the alerts to check by hand and test with a keyboard and a screen reader before claiming conformance.</p>`
  }
</section>

${
  practice.length
    ? `<section class="issues" aria-labelledby="bp-title">
  <h2 id="bp-title">Best practices</h2>
  <p class="section-note">Not legal requirements on their own, but they make the page easier to use with assistive technology.</p>
  <ol class="issue-list">${practice.map((v, i) => issueBlock(v, i + 1, 'bp')).join('')}</ol>
</section>`
    : ''
}

${
  r.alerts.length
    ? `<section class="issues" aria-labelledby="alerts-title">
  <h2 id="alerts-title">Alerts: check by hand</h2>
  <p class="section-note">Not proven failures. Each one is a common barrier that no automated tool can decide, such as vague link text, video without checked captions, or text over an image. If a check fails, it breaches the WCAG criteria and laws listed.</p>
  <ol class="issue-list">${r.alerts.map((v, i) => issueBlock(v, i + 1, 'alert')).join('')}</ol>
</section>`
    : ''
}

<section class="law-detail" aria-labelledby="lawd-title">
  <h2 id="lawd-title">About these laws</h2>
  <dl>
  ${r.laws
    .map(
      (l) => `<div id="law-${esc(l.id)}" class="${l.status === 'fail' ? 'is-fail' : ''}">
    <dt>${esc(l.name)}</dt>
    <dd><p><strong>${l.status === 'fail' ? `Breached: WCAG ${l.failingCriteria.map(esc).join(', ')}` : 'No automated failures'}</strong></p>
      <p>${esc(l.appliesTo)}</p><p>Standard: ${esc(l.standard)}. ${esc(l.notes)} <a href="${esc(l.source)}">Source<span class="visually-hidden"> for ${esc(l.shortName)}</span></a></p></dd>
  </div>`,
    )
    .join('')}
  </dl>
</section>

<section class="again" aria-labelledby="again-title">
  <h2 id="again-title">Scan another page</h2>
  ${scanForm({ jurisdictions: opts.jurisdictions, prefix: 'again-' })}
</section>`,
    { scripts: true },
  );
}
