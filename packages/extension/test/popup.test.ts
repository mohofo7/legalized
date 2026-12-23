import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';

// Loads the built popup on a fake origin with a stubbed chrome.* API whose "active tab" is the popup page itself,
// then adds inaccessible markup to that page, so the whole pipeline (inject axe, run, buildReport, render) runs for real.
let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch({ executablePath: process.env.LEGALIZED_CHROMIUM });
});
afterAll(() => browser?.close());

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png' };

it('scans the active tab and renders verdicts, issues and fixes', async () => {
  const page = await browser.newPage();
  await page.route('https://ext.test/**', async (route) => {
    const file = join(__dirname, '../dist', new URL(route.request().url()).pathname);
    const body = await readFile(file).catch(() => null);
    return body ? route.fulfill({ body, contentType: TYPES[extname(file)] }) : route.fulfill({ status: 404 });
  });
  await page.addInitScript(() => {
    const w = window as any;
    w.chrome = {
      storage: { session: { get: async () => ({}) }, onChanged: { addListener() {} } },
      tabs: { query: async () => [{ id: 1, url: 'https://ext.test/popup.html', title: 'Fixture' }] },
      scripting: {
        executeScript: async (o: any) => {
          if (o.files) {
            await new Promise((res) => { const s = document.createElement('script'); s.src = '/' + o.files[0]; s.onload = res; document.head.append(s); });
            return [];
          }
          return [{ result: await o.func(...(o.args ?? [])) }];
        },
      },
    };
  });
  await page.goto('https://ext.test/popup.html');
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<img src="x.png"><button class="icon"></button>'));
  await page.click('#scan');
  await page.waitForSelector('.verdicts');
  expect(await page.locator('.verdict.is-fail').count()).toBe(18);
  const titles = await page.locator('.issue-title').allTextContents();
  expect(titles.join('|')).toMatch(/Images must have alternative text/);
  await page.locator('.issue summary').first().click();
  expect(await page.locator('.fix').first().textContent()).toBeTruthy();
  expect(await page.locator('#status').textContent()).toMatch(/18 of 18 laws breached/);
  expect(await page.locator('.readiness .issue').count()).toBe(7);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true });
});
