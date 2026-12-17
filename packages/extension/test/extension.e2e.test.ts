import { createHash } from 'node:crypto';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { chromium, type BrowserContext, type Page } from 'playwright';

// Loads the real unpacked extension into Chromium (new headless supports extensions) and drives it end to end:
// real chrome.scripting, real isolated world, real overlay on a real page served over HTTP.
// The only test-only change: host permission for the fixture server, because a test cannot click the toolbar
// icon that grants activeTab.

const FIXTURE = `<!doctype html><html lang="en"><head><title>Fixture shop</title>
<style>body{font:16px/1.5 sans-serif;margin:0} header,nav,main,footer{padding:16px} .low{color:#aaa}</style></head><body>
<header><a href="/">Home</a> <nav aria-label="Main"><a href="/shop">Shop</a> <a href="/about">About</a></nav></header>
<main>
<h1>Shoes</h1>
<img src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" width="120" height="80">
<p class="low">Low contrast sale text</p>
<p><strong>Our products</strong></p>
<h3>Running</h3>
<p>All prices include tax. <a href="/terms">Read more</a></p>
<button></button>
<input type="text" title="Email">
</main>
<footer><a href="/terms.pdf">Terms (PDF)</a></footer>
</body></html>`;

let ctx: BrowserContext;
let server: Server;
let origin: string;
let dir: string;
let extId: string;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'legalized-ext-'));
  const ext = join(dir, 'ext');
  await cp(join(__dirname, '../dist'), ext, { recursive: true });
  const manifest = JSON.parse(await readFile(join(ext, 'manifest.json'), 'utf8'));
  manifest.host_permissions = ['http://127.0.0.1/*'];
  await writeFile(join(ext, 'manifest.json'), JSON.stringify(manifest));
  // Chrome derives an unpacked extension's ID from its path: sha256, first 32 hex digits mapped 0-f to a-p.
  extId = [...createHash('sha256').update(ext).digest('hex').slice(0, 32)].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('');

  server = createServer((_, res) => res.writeHead(200, { 'content-type': 'text/html' }).end(FIXTURE));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;

  ctx = await chromium.launchPersistentContext(join(dir, 'profile'), {
    // Extensions need full Chromium, not the headless shell. LEGALIZED_CHROME points at one if Playwright's own is missing.
    ...(process.env.LEGALIZED_CHROME ? { executablePath: process.env.LEGALIZED_CHROME } : { channel: 'chromium' }),
    headless: true,
    viewport: { width: 1200, height: 900 },
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  });
}, 60_000);

afterAll(async () => {
  await ctx?.close();
  server?.close();
  if (dir) await rm(dir, { recursive: true, force: true });
});

async function shot(page: Page, name: string) {
  if (process.env.SHOT_DIR) await page.screenshot({ path: join(process.env.SHOT_DIR, `${name}.png`) });
}

it('scans a page, draws inline markers, and switches to structure, order and contrast views', async () => {
  const site = await ctx.newPage();
  await site.goto(`${origin}/shop`);
  const popup = await ctx.newPage();
  await popup.goto(`chrome-extension://${extId}/popup.html`);
  // Point "the active tab" at the site; everything else uses the real extension APIs.
  await popup.evaluate(async (url) => {
    const [tab] = await chrome.tabs.query({ url });
    chrome.tabs.query = (async () => [tab]) as typeof chrome.tabs.query;
  }, `${origin}/*`);
  await popup.click('#scan');
  await popup.waitForSelector('.verdicts', { timeout: 30_000 });
  expect(await popup.locator('#status').textContent()).toMatch(/laws breached, \d+ issues, \d+ alerts to check by hand/);
  expect(await popup.locator('#r-title').textContent()).toMatch(/Alerts: check by hand/);
  await popup.setViewportSize({ width: 440, height: 900 });
  await shot(popup, 'popup');

  await site.bringToFront();
  const overlay = site.locator('legalized-overlay');
  await expect.poll(() => overlay.locator('.m.issue').count()).toBeGreaterThan(3);
  expect(await overlay.locator('.m.alert').count()).toBeGreaterThan(0);
  const img = overlay.locator('.m.issue[aria-label*="alternative text"]').first();
  await expect.poll(() => img.count()).toBe(1);
  await shot(site, 'issues');

  await img.click();
  expect(await overlay.locator('.panel h2').textContent()).toMatch(/alternative text/);
  expect(await overlay.locator('.panel').textContent()).toMatch(/EAA/);
  expect(await overlay.locator('.box.issue').count()).toBe(1);
  await shot(site, 'issue-selected');

  await overlay.locator('.modes button', { hasText: 'Structure' }).click();
  expect(await overlay.locator('.tag.landmark').allTextContents()).toEqual(expect.arrayContaining(['main', 'navigation: Main', 'banner', 'contentinfo']));
  expect(await overlay.locator('.outline li').allTextContents()).toEqual(['H1Shoes', 'H3Running']);
  await shot(site, 'structure');

  await overlay.locator('.modes button', { hasText: 'Order' }).click();
  expect(await overlay.locator('.num').count()).toBe(7);
  await shot(site, 'order');

  await overlay.locator('.modes button', { hasText: 'Contrast' }).click();
  expect(await overlay.locator('.tag.fail').first().textContent()).toMatch(/^\d+(\.\d+)?:1, needs 4\.5:1$/);
  await shot(site, 'contrast');

  await overlay.locator('.close').click();
  expect(await overlay.count()).toBe(0);
}, 60_000);
