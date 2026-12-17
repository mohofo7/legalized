import { DISCLAIMER, LAWS, type Alert, type Issue, type Jurisdiction, type LawResult, type Report } from '@legalized/core';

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
