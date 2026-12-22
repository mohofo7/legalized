import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { mergeReports, scan, toMarkdown } from '../src/index.js';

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

const ALERTY = `<!doctype html><html lang="en"><head><title>Alerts</title></head><body><main>
<p><strong>Our products</strong></p>
<img src="a.png" alt="IMG_1234.jpg">
<p>Prices are listed below. <a href="/p">Read more</a> <a href="/p">Prices</a></p>
<a href="/terms.pdf">Terms</a>
<a href="https://example.org" target="_blank">Partner site</a>
<input type="text" title="Your email">
<label><input type="radio" name="size" value="s"> S</label><label><input type="radio" name="size" value="m"> M</label>
<table><tr><td>a</td><td>b</td></tr><tr><td>c</td><td>d</td></tr></table>
<div onclick="go()">Open</div>
<video src="v.mp4" autoplay muted></video>
</main></body></html>`;

describe('readiness for a coming standard', () => {
  const SMALL = `<!doctype html><html lang="en"><head><title>Small</title></head><body><main><h1>Small</h1>
<button style="width:12px;height:12px;padding:0;border:0" aria-label="Close"></button><button style="width:12px;height:12px;padding:0;border:0" aria-label="Open"></button></main></body></html>`;

  it('lists what EN 301 549 V4.1.1 adds and leaves today’s EU verdict alone', async () => {
    const r = await scan({ html: SMALL, browser, jurisdictions: ['EU'] });
    expect(r.readiness!.items.map((i) => i.id)).toEqual(['2.4.11', '2.5.7', '2.5.8', '3.2.6', '3.3.7', '3.3.8', '9.7']);
    expect(r.readiness!.items.every((i) => i.verify)).toBe(true);
    expect(r.readiness!.laws.map((l) => l.id)).toEqual(['eu-eaa', 'eu-wad']);
    expect(r.readiness!.items.find((i) => i.id === '2.5.8')).toMatchObject({ status: 'fail', ruleIds: ['target-size'] });
    expect(r.readiness!.items.find((i) => i.id === '2.5.7')!.status).toBe('manual');
    // No EU law requires target size today, so it is not listed as a breach.
    expect(r.summary.lawsFailed).toBe(0);
    expect(r.violations.find((v) => v.ruleId === 'target-size')!.bestPractice).toBe(true);
    expect(toMarkdown(r)).toContain('**2.5.8 Target Size (Minimum):** Fails (`target-size`)');
  });

  it('says a tested criterion with no findings is clean, and flags a CAPTCHA to check', async () => {
    const r = await scan({ html: GOOD.replace('</main>', '<div class="g-recaptcha">Prove you are human</div></main>'), browser });
    expect(r.readiness!.items.find((i) => i.id === '2.5.8')!.status).toBe('no-automated-failures');
    expect(r.readiness!.items.find((i) => i.id === '3.3.8')).toMatchObject({ status: 'check', ruleIds: ['captcha'] });
  });

  it('is left out when no selected law has a coming standard, and kept in a merged site report', async () => {
    expect((await scan({ html: SMALL, browser, jurisdictions: ['US'] })).readiness).toBeUndefined();
    const eu = await scan({ html: SMALL, browser, jurisdictions: ['EU'] });
    expect(mergeReports([eu, { ...eu, url: 'https://a.test/b' }]).readiness!.items.find((i) => i.id === '2.5.8')!.status).toBe('fail');
  });
});

describe('alerts', () => {
  it('flags things to check by hand, with WCAG, laws and how to verify', async () => {
    const r = await scan({ html: ALERTY, browser });
    const ids = r.alerts.map((a) => a.ruleId);
    expect(ids).toEqual(
      expect.arrayContaining([
        'heading-possible', 'alt-suspicious', 'link-vague', 'link-document', 'link-new-window', 'label-title-only',
        'group-no-fieldset', 'table-no-headers', 'click-not-keyboard', 'media-autoplay', 'media-alternatives', 'link-redundant',
      ]),
    );
    expect(r.summary.alerts).toBe(r.alerts.length);
    const alt = r.alerts.find((a) => a.ruleId === 'alt-suspicious')!;
    expect(alt.source).toBe('heuristic');
    expect(alt.verify).toMatch(/alt/);
    expect(alt.wcag.map((c) => c.id)).toEqual(['1.1.1']);
    expect(alt.laws.map((l) => l.id)).toContain('eu-eaa');
    expect(alt.elements[0]!.failureSummary).toContain('IMG_1234.jpg');
    // Alerts are not violations: they never change a law verdict.
    expect(r.violations.map((v) => v.ruleId)).not.toContain('alt-suspicious');
  });

  it('does not flag a clean page', async () => {
    const r = await scan({ html: GOOD, browser });
    expect(r.alerts.filter((a) => a.source === 'heuristic')).toEqual([]);
  });
});

describe('pageView', () => {
  it('captures a screenshot, element positions, headings, landmarks and focus order', async () => {
    const r = await scan({ html: BAD, browser, pageView: true });
    expect(r.page!.screenshot).toMatch(/^data:image\/jpeg;base64,/);
    expect(r.page!.headings).toEqual([expect.objectContaining({ level: 1, text: 'Shop' })]);
    expect(r.page!.landmarks.map((l) => l.role)).toContain('main');
    expect(r.page!.focusOrder.length).toBe(2);
    const img = r.violations.find((v) => v.ruleId === 'image-alt')!.elements[0]!;
    expect(img.box).toEqual(expect.objectContaining({ x: expect.any(Number), width: expect.any(Number) }));
    const contrast = r.violations.find((v) => v.ruleId === 'color-contrast')!.elements[0]!.contrast!;
    expect(contrast.required).toBe(4.5);
    expect(contrast.ratio).toBeLessThan(4.5);
  });
});
