import { DISCLAIMER, LAWS, type Issue, type Jurisdiction, type LawResult, type Report } from '@legalized/core';

const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const JURISDICTION_NAME: Record<Jurisdiction, string> = { EU: 'European Union', US: 'United States', CA: 'Canada' };
const IMPACT_LABEL: Record<string, string> = { critical: 'Critical', serious: 'Serious', moderate: 'Moderate', minor: 'Minor' };
const nf = new Intl.NumberFormat('en');

function layout(title: string, body: string, opts: { scripts?: boolean } = {}): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="Scan a website and see which accessibility laws in the EU, US and Canada it breaches, what failed, and how to fix it.">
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
    ${(['EU', 'US', 'CA'] as Jurisdiction[])
      .map((j) => `<label><input type="checkbox" name="j" value="${j.toLowerCase()}"${checked(j)}> ${JURISDICTION_NAME[j]}</label>`)
      .join('\n    ')}
  </fieldset>
  <p class="scan-status" role="status" aria-live="polite" data-scan-status></p>
</form>`;
}

export function renderHome(opts: { url?: string; jurisdictions?: Jurisdiction[]; error?: string } = {}): string {
  const byJ = (j: Jurisdiction) => LAWS.filter((l) => l.jurisdiction === j);
  return layout(
    opts.error ? 'Scan failed · legalized' : 'legalized · Accessibility law checker',
    `<section class="intro" aria-labelledby="intro-title">
  <h1 id="intro-title">Which accessibility laws does your website break?</h1>
  <p class="lede">Enter an address. legalized loads the page in a real browser, runs automated WCAG 2.2 checks, and tells you which laws in the EU, US and Canada each failure breaches, where it is, and how to fix it.</p>
  ${scanForm(opts)}
</section>
<section class="laws" id="laws" aria-labelledby="laws-title">
  <h2 id="laws-title">Laws covered</h2>
  <p class="section-note">A failure counts against a law when its WCAG success criterion is inside the version and level that law requires, minus the law's exemptions.</p>
  <div class="law-table-wrap">
  <table class="law-table">
    <thead><tr><th scope="col">Law</th><th scope="col">Who must comply</th><th scope="col">Web standard</th><th scope="col">Status</th></tr></thead>
    ${(['EU', 'US', 'CA'] as Jurisdiction[])
      .map(
        (j) => `<tbody>
      <tr class="group"><th scope="rowgroup" colspan="4">${JURISDICTION_NAME[j]}</th></tr>
      ${byJ(j)
        .map(
          (l) => `<tr>
        <th scope="row"><span class="law-short">${esc(l.shortName)}</span>${l.region ? ` <span class="region">${esc(l.region)}</span>` : ''}<span class="law-name">${esc(l.name)}</span></th>
        <td>${esc(l.appliesTo)}</td>
        <td><span class="wcag-target">WCAG ${l.wcag.version} ${l.wcag.level}</span>${esc(l.standard)}</td>
        <td>${esc(l.notes)} <a href="${esc(l.source)}">Source<span class="visually-hidden"> for ${esc(l.shortName)}</span></a></td>
      </tr>`,
        )
        .join('')}
    </tbody>`,
      )
      .join('')}
  </table>
  </div>
</section>`,
    { scripts: true },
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

function issueBlock(v: Issue, n: number, idPrefix: string): string {
  const id = `${idPrefix}-${n}`;
  const shown = v.elements.slice(0, 5);
  const rest = v.elements.slice(5);
  const el = (e: Issue['elements'][number]) => `<li>
        <code class="selector">${esc(e.target.join(' › '))}</code>
        <pre class="snippet"><code>${esc(e.html)}</code></pre>
        ${e.failureSummary ? `<p class="node-summary">${esc(e.failureSummary)}</p>` : ''}
      </li>`;
  return `<li class="issue" id="${id}" data-laws="${esc(v.laws.map((l) => l.id).join(' '))}">
  <article aria-labelledby="${id}-t">
    <div class="issue-meta">
      <span class="impact impact-${esc(v.impact ?? 'none')}">${esc(IMPACT_LABEL[v.impact ?? ''] ?? 'Unrated')}</span>
      <span class="count">${nf.format(v.elements.length)} element${v.elements.length === 1 ? '' : 's'}</span>
    </div>
    <div class="issue-body">
      <h3 id="${id}-t">${esc(v.title)}</h3>
      <dl class="issue-facts">
        <dt>What failed</dt><dd>${esc(v.description)}</dd>
        <dt>How to fix</dt><dd class="fix">${esc(v.fix)} <a href="${esc(v.helpUrl)}">Rule details<span class="visually-hidden">: ${esc(v.ruleId)}</span></a></dd>
        <dt>WCAG</dt><dd>${
          v.wcag.length
            ? v.wcag.map((c) => `<a href="${esc(c.url)}">${esc(c.id)} ${esc(c.title)}</a> <span class="level">Level ${c.level}, WCAG ${c.since}</span>`).join('<br>')
            : 'Best practice, not mapped to a success criterion'
        }</dd>
        ${v.laws.length ? `<dt>Laws breached</dt><dd><ul class="law-tags">${v.laws.map((l) => `<li>${esc(l.shortName)}</li>`).join('')}</ul></dd>` : ''}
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
  const groups = (['EU', 'US', 'CA'] as Jurisdiction[]).filter((j) => r.laws.some((l) => l.jurisdiction === j));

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
    <div><dt>Need manual review</dt><dd>${nf.format(s.needsReview)}</dd></div>
    <div><dt>Checks passed</dt><dd>${nf.format(s.passes)}</dd></div>
  </dl>
</section>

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
      : `<p class="empty">Automated checks found no failures that breach the selected laws. Review the items under “Needs manual review” and test with a keyboard and a screen reader before claiming conformance.</p>`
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
  r.needsReview.length
    ? `<section class="issues" aria-labelledby="review-title">
  <h2 id="review-title">Needs manual review</h2>
  <p class="section-note">The checker could not decide these automatically, often because of images behind text or content it cannot see. A person must check each one.</p>
  <ol class="issue-list">${r.needsReview.map((v, i) => issueBlock(v, i + 1, 'review')).join('')}</ol>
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
