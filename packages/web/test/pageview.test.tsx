import { afterAll, beforeAll, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { mergeReports, scan } from '@legalized/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { Report } from '../src/components/Report';

const PAGE = `<!doctype html><html><head><title>Shop</title></head><body>
<header><nav aria-label="Main"><a href="/a">A</a></nav></header>
<main><h1>Shoes</h1><img src="x.png" width="80" height="40"><p><a href="/t">Read more</a></p></main></body></html>`;

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch({ executablePath: process.env.LEGALIZED_CHROMIUM });
});
afterAll(() => browser?.close());

it('renders the page view with issue and alert markers, structure and order layers, and the alerts section', async () => {
  const html = renderToStaticMarkup(<Report report={await scan({ html: PAGE, browser, pageView: true })} />);
  expect(html).toContain('<image href="data:image/jpeg;base64,');
  expect(html).toMatch(/<a href="#issue-\d+" class="pv-mark pv-issue"/);
  expect(html).toMatch(/<a href="#alert-\d+" class="pv-mark pv-alert" aria-label="Alert A\d+: Link text does not say where it goes"/);
  expect(html).toContain('class="pv-landmark"');
  expect(html).toContain('<span class="lv">H1</span> Shoes');
  expect(html).toContain('class="pv-dot"');
  expect(html).toContain('Ready for EN\u00a0301\u00a0549\u00a0V4.1.1?');
  expect(html).toMatch(/<h2 id="alerts-title"[^>]*>Alerts: check by hand<\/h2>/);
  expect(html).toMatch(/<dt[^>]*>How to check<\/dt>/);
  // Strict CSP: no inline styles or scripts.
  expect(html).not.toMatch(/\sstyle=|<style|<script(?! src)/);
});

it('renders a whole-site report: pages, where each element is, and what was not tested', async () => {
  const one = await scan({ html: PAGE, browser });
  const site = mergeReports(
    [{ ...one, url: 'https://shop.com/' }, { ...one, url: 'https://shop.com/sale' }],
    { skipped: [{ url: 'https://shop.com/gone', reason: 'HTTP 404' }], found: 9 },
  );
  const html = renderToStaticMarkup(<Report report={site} jurisdictions={['EU']} json="blob:x" />);
  expect(html).toContain('2 of 9 pages found were scanned');
  expect(html).toContain('href="/report?url=https%3A%2F%2Fshop.com%2Fsale&amp;j=eu"');
  expect(html).toMatch(/<summary[^>]*>On 2 pages<\/summary>/);
  expect(html).toMatch(/shop\.com\/gone.*HTTP 404/);
  expect(html).toContain('href="blob:x"');
  expect(html).not.toMatch(/\sstyle=/);
});
