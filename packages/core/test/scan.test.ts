import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { scan } from '../src/index.js';

const BAD = `<!doctype html><html><head><title>Bad</title></head><body>
<main><h1>Shop</h1>
<img src="x.png">
<p style="color:#aaa;background:#fff">Low contrast text</p>
<button></button>
<input type="text">
</main></body></html>`;

const GOOD = `<!doctype html><html lang="en"><head><title>Good</title></head><body>
<main><h1>Shop</h1><img src="x.png" alt="Red shoes"><label for="q">Search</label><input id="q" type="text">
<button>Buy</button></main></body></html>`;

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch({ executablePath: process.env.LEGALIZED_CHROMIUM });
});
afterAll(() => browser?.close());

describe('scan', () => {
  it('reports what failed, how to fix it, and which laws it breaches', async () => {
    const r = await scan({ html: BAD, browser });
    const rules = r.violations.map((v) => v.ruleId);
    expect(rules).toEqual(expect.arrayContaining(['image-alt', 'color-contrast', 'button-name', 'label', 'html-has-lang']));

    const img = r.violations.find((v) => v.ruleId === 'image-alt')!;
    expect(img.fix).toMatch(/alt attribute/);
    expect(img.wcag.map((c) => c.id)).toContain('1.1.1');
    expect(img.laws.map((l) => l.id)).toEqual(expect.arrayContaining(['eu-eaa', 'us-ada-title-iii', 'ca-on-aoda']));
    expect(img.elements[0]!.html).toContain('<img');

    expect(r.laws.every((l) => l.status === 'fail')).toBe(true);
    expect(r.summary.lawsFailed).toBe(r.laws.length);
  });

  it('filters by jurisdiction', async () => {
    const r = await scan({ html: BAD, browser, jurisdictions: ['CA'] });
    expect(r.laws.map((l) => l.jurisdiction)).toEqual(['CA', 'CA', 'CA']);
  });

  it('passes a clean page', async () => {
    const r = await scan({ html: GOOD, browser });
    expect(r.violations.filter((v) => !v.bestPractice)).toEqual([]);
    expect(r.summary.lawsFailed).toBe(0);
  });

  it('rejects non-http URLs', async () => {
    await expect(scan({ url: 'file:///etc/passwd', browser })).rejects.toThrow(/http/);
  });
});

describe('blockPrivateNetwork', () => {
  it('refuses private hosts', async () => {
    await expect(scan({ url: 'http://127.0.0.1:9/', browser, blockPrivateNetwork: true })).rejects.toThrow(/private network/);
    await expect(scan({ url: 'http://169.254.169.254/', browser, blockPrivateNetwork: true })).rejects.toThrow(/private network/);
  });
});
