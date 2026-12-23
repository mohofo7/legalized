// The report of a checkout check, in its own tab.
import { toMarkdown } from '@legalized/core/markdown';
import { getJourney, journeyReport, plural } from './journey.js';
import { h, renderReport } from './render.js';

const main = document.getElementById('main')!;
const j = await getJourney();

if (!j?.steps.length) {
  main.append(h('h1', {}, 'No checkout report'), h('p', {}, 'Open a shop, select the legalized button and start a checkout check. Reports are deleted when you close the browser.'));
} else {
  const report = journeyReport(j);
  const legal = report.violations.filter((v) => !v.bestPractice).length;
  const file = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
  const host = new URL(report.url).host;
  main.append(
    h('h1', {}, `Checkout report: ${host}`),
    h('p', {}, `${plural(report.site.pages.length, 'step')} checked on ${new Date(report.scannedAt).toLocaleString()}. ${plural(legal, 'legal issue')}, ${plural(report.alerts.length, 'alert')} to check by hand.`),
    h('p', { class: 'note' }, 'This report is deleted when you close the browser, so download it to keep it. Form entries, emails and long numbers are removed. Before you share it, check it for other personal details shown on the pages, such as a name.'),
    h('p', { class: 'actions' }, h('a', { class: 'secondary', href: file, download: `checkout-report-${host.replace(/[^\w.-]/g, '-')}.json` }, 'Download report as JSON')),
    renderReport(report, { markdown: () => toMarkdown(report), copy: (t) => navigator.clipboard.writeText(t) }),
  );
}
