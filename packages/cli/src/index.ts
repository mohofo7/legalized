#!/usr/bin/env node
import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { DEFAULT_MAX_PAGES, JURISDICTION_CODES, READINESS_LABEL, keyboardSummary, onPages, readinessSummary, scan, scanSite, type FailingElement, type Jurisdiction, type Report } from '@legalized/core';

const HELP = `Usage: legalized scan <url> [options]

Scan a web page for accessibility failures and the laws they breach in the EU, US (incl. California
and Colorado), Canada, UK, Australia, Norway, Switzerland and Japan.

Options:
      --site                 Scan the whole site: find its pages from links and the sitemap, and
                             give one report where a shared element counts once
      --max-pages <n>        Most pages to scan with --site (default ${DEFAULT_MAX_PAGES})
  -j, --jurisdiction <list>  Comma-separated: eu,us,ca,uk,au,no,ch,jp (default: all)
      --json                 Print the full report as JSON
  -o, --out <file>           Also write the JSON report to a file
      --timeout <ms>         Page load timeout (default 30000)
  -h, --help                 Show this help

Exit code: 0 if no law is breached by automated checks, 1 if one is, 2 on error.
Set LEGALIZED_CHROMIUM to use a specific Chromium binary.`;

const IMPACT_MARK: Record<string, string> = { critical: '!!!', serious: '!! ', moderate: '!  ', minor: '.  ' };

const where = (e: FailingElement) => `       - ${e.target.join(' > ')}${e.pages ? `\n         ${onPages(e)}` : ''}`;

function printText(r: Report): void {
  const out: string[] = [];
  out.push(`\n${r.title || r.url}\n${r.url}\nScanned ${r.scannedAt} with axe-core ${r.engine.version}\n`);
  const s = r.summary;
  out.push(
    `${s.violations} issues on ${s.failingElements} elements ` +
      `(critical ${s.byImpact.critical}, serious ${s.byImpact.serious}, moderate ${s.byImpact.moderate}, minor ${s.byImpact.minor}). ` +
      `${s.alerts} alerts to check by hand.\n`,
  );

  if (r.keyboard) out.push(`Keyboard test: ${keyboardSummary(r.keyboard, !!r.site)}\n`);

  if (r.site) {
    out.push(`PAGES (${r.site.pages.length} of ${r.site.found} found)`);
    for (const p of r.site.pages) out.push(`  ${String(p.legalIssues).padStart(3)} legal issues  ${p.url}`);
    for (const p of r.site.skipped) out.push(`  not tested        ${p.url} (${p.reason})`);
    out.push('');
  }

  out.push('LAWS');
  for (const l of r.laws) {
    const where = l.region ? `${l.jurisdiction}/${l.region}` : l.jurisdiction;
    const status = l.status === 'fail' ? `FAIL  ${l.failingCriteria.join(', ')}` : 'no automated failures';
    out.push(`  [${where.padEnd(10)}] ${l.shortName.padEnd(14)} ${status}`);
  }

  if (r.readiness) {
    out.push(`\nREADY FOR ${r.readiness.standard}? (does not change the verdicts above)`);
    out.push(`  ${readinessSummary(r.readiness)}\n  ${r.readiness.status}`);
    for (const i of r.readiness.items) {
      out.push(`  ${i.id.padEnd(7)}${i.title}: ${READINESS_LABEL[i.status]}${i.ruleIds.length ? `  [${i.ruleIds.join(', ')}]` : ''}`);
      out.push(`         ${i.verify}`);
    }
  }

  out.push('\nISSUES');
  r.violations.forEach((v, i) => {
    const sc = v.wcag.map((c) => `${c.id} ${c.title} (${c.level})`).join('; ') || 'best practice';
    out.push(`\n${IMPACT_MARK[v.impact ?? ''] ?? '   '} ${i + 1}. ${v.title}  [${v.ruleId}]`);
    out.push(`     WCAG:  ${sc}`);
    out.push(`     Laws:  ${v.laws.map((l) => l.shortName).join(', ') || 'none, not a legal requirement today'}`);
    out.push(`     Fix:   ${v.fix}`);
    out.push(`     Where (${v.elements.length}):`);
    for (const e of v.elements.slice(0, 3)) out.push(where(e));
    if (v.elements.length > 3) out.push(`       … and ${v.elements.length - 3} more`);
    out.push(`     More:  ${v.helpUrl}`);
  });

  if (r.alerts.length) {
    out.push('\nALERTS: check by hand (not proven failures; if confirmed, they breach the laws listed)');
    r.alerts.forEach((a, i) => {
      out.push(`\n ?  A${i + 1}. ${a.title}  [${a.ruleId}]`);
      if (a.wcag.length) out.push(`     WCAG:  ${a.wcag.map((c) => `${c.id} ${c.title} (${c.level})`).join('; ')}`);
      if (a.laws.length) out.push(`     Laws:  ${a.laws.map((l) => l.shortName).join(', ')}`);
      out.push(`     Check: ${a.verify}`);
      out.push(`     Where (${a.elements.length}):`);
      for (const e of a.elements.slice(0, 3)) out.push(where(e));
      if (a.elements.length > 3) out.push(`       … and ${a.elements.length - 3} more`);
    });
  }

  out.push(`\n${r.disclaimer}\n`);
  console.log(out.join('\n'));
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      jurisdiction: { type: 'string', short: 'j' },
      json: { type: 'boolean' },
      out: { type: 'string', short: 'o' },
      timeout: { type: 'string' },
      site: { type: 'boolean' },
      'max-pages': { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const [cmd, url] = positionals;
  if (values.help || cmd !== 'scan' || !url) {
    console.log(HELP);
    return values.help ? 0 : 2;
  }

  let jurisdictions: Jurisdiction[] | undefined;
  if (values.jurisdiction) {
    jurisdictions = values.jurisdiction.split(',').map((j) => j.trim().toUpperCase()) as Jurisdiction[];
    const bad = jurisdictions.filter((j) => !JURISDICTION_CODES.includes(j));
    if (bad.length) throw new Error(`Unknown jurisdiction: ${bad.join(', ')} (use ${JURISDICTION_CODES.join(', ').toLowerCase()})`);
  }

  if (values['max-pages'] && !values.site) throw new Error('--max-pages only works with --site');

  const opts = {
    url: /^https?:\/\//i.test(url) ? url : `https://${url}`,
    jurisdictions,
    timeout: values.timeout ? Number(values.timeout) : undefined,
  };
  const report = values.site
    ? await scanSite({
        ...opts,
        maxPages: values['max-pages'] ? Number(values['max-pages']) : undefined,
        // stderr, so --json output stays clean.
        onProgress: (p) => console.error(`[${p.scanned}/${p.planned}] ${p.url}`),
      })
    : await scan(opts);
  if (values.out) await writeFile(values.out, JSON.stringify(report, null, 2));
  if (values.json) console.log(JSON.stringify(report, null, 2));
  else printText(report);
  return report.summary.lawsFailed > 0 ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (err: Error) => {
    console.error(`legalized: ${err.message}`);
    process.exit(2);
  },
);
