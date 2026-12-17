#!/usr/bin/env node
import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { JURISDICTION_CODES, scan, type Jurisdiction, type Report } from '@legalized/core';

const HELP = `Usage: legalized scan <url> [options]

Scan a web page for accessibility failures and the laws they breach in the EU, US (incl. California
and Colorado), Canada, UK, Australia, Norway, Switzerland and Japan.

Options:
  -j, --jurisdiction <list>  Comma-separated: eu,us,ca,uk,au,no,ch,jp (default: all)
      --json                 Print the full report as JSON
  -o, --out <file>           Also write the JSON report to a file
      --timeout <ms>         Page load timeout (default 30000)
  -h, --help                 Show this help

Exit code: 0 if no law is breached by automated checks, 1 if one is, 2 on error.
Set LEGALIZED_CHROMIUM to use a specific Chromium binary.`;

const IMPACT_MARK: Record<string, string> = { critical: '!!!', serious: '!! ', moderate: '!  ', minor: '.  ' };

function printText(r: Report): void {
  const out: string[] = [];
  out.push(`\n${r.title || r.url}\n${r.url}\nScanned ${r.scannedAt} with axe-core ${r.engine.version}\n`);
  const s = r.summary;
  out.push(
    `${s.violations} issues on ${s.failingElements} elements ` +
      `(critical ${s.byImpact.critical}, serious ${s.byImpact.serious}, moderate ${s.byImpact.moderate}, minor ${s.byImpact.minor}). ` +
      `${s.alerts} alerts to check by hand.\n`,
  );

  out.push('LAWS');
  for (const l of r.laws) {
    const where = l.region ? `${l.jurisdiction}/${l.region}` : l.jurisdiction;
    const status = l.status === 'fail' ? `FAIL  ${l.failingCriteria.join(', ')}` : 'no automated failures';
    out.push(`  [${where.padEnd(10)}] ${l.shortName.padEnd(14)} ${status}`);
  }

  out.push('\nISSUES');
  r.violations.forEach((v, i) => {
    const sc = v.wcag.map((c) => `${c.id} ${c.title} (${c.level})`).join('; ') || 'best practice, not a legal requirement';
    out.push(`\n${IMPACT_MARK[v.impact ?? ''] ?? '   '} ${i + 1}. ${v.title}  [${v.ruleId}]`);
    out.push(`     WCAG:  ${sc}`);
    if (v.laws.length) out.push(`     Laws:  ${v.laws.map((l) => l.shortName).join(', ')}`);
    out.push(`     Fix:   ${v.fix}`);
    out.push(`     Where (${v.elements.length}):`);
    for (const e of v.elements.slice(0, 3)) out.push(`       - ${e.target.join(' > ')}`);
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
      for (const e of a.elements.slice(0, 3)) out.push(`       - ${e.target.join(' > ')}`);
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

  const report = await scan({
    url: /^https?:\/\//i.test(url) ? url : `https://${url}`,
    jurisdictions,
    timeout: values.timeout ? Number(values.timeout) : undefined,
  });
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
