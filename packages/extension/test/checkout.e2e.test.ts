import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { chromium, type BrowserContext, type Page, type Worker } from 'playwright';

// Walks through a purchase in a sample shop with the real extension: a pop-up nobody marked as a dialog, a login,
// a checkout that changes step without a new address, a card frame from another site, and a payment page on
// another site. 127.0.0.1 is the shop; localhost plays the payment provider, which the extension may not read.

const page = (title: string, body: string) => `<!doctype html><html lang="en"><head><title>${title}</title>
<style>body{font:16px/1.5 sans-serif;margin:24px} .low{color:#aaa} .modal{position:fixed;inset:20% 25%;background:#fff;border:2px solid;padding:24px} .fade{animation:f .4s} @keyframes f{from{opacity:0}}</style></head>
<body><header><a href="/"><img src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" width="80" height="30"></a></header><main>${body}</main></body></html>`;

let ctx: BrowserContext;
let server: Server;
let shop: string;
let pay: string;
let dir: string;
let worker: Worker;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'legalized-checkout-'));
  const ext = join(dir, 'ext');
  await cp(join(__dirname, '../dist'), ext, { recursive: true });
  const manifest = JSON.parse(await readFile(join(ext, 'manifest.json'), 'utf8'));
  // Stands in for the toolbar click, which a test cannot make.
  manifest.host_permissions = ['http://127.0.0.1/*'];
  await writeFile(join(ext, 'manifest.json'), JSON.stringify(manifest));

  server = createServer((req, res) => {
    const url = new URL(req.url!, 'http://x');
    const html = (body: string, headers = {}) => res.writeHead(200, { 'content-type': 'text/html', ...headers }).end(body);
    const signedIn = /in=1/.test(req.headers.cookie ?? '');
    if (url.pathname === '/') return html(page('Blue shoes', `<h1>Blue shoes</h1><button id="add" onclick="document.querySelector('main').insertAdjacentHTML('beforeend','<div class=&quot;modal fade&quot;><h2>Added to your bag</h2><button class=&quot;x&quot;></button><a href=&quot;/bag&quot;>Go to bag</a></div>')">Add to bag</button>`));
    if (url.pathname === '/bag') return html(page('Your bag', '<h1>Your bag</h1><p class="low">1 pair of blue shoes</p><a id="next" href="/checkout">Check out</a>'));
    if (url.pathname === '/login') return html('', { 'set-cookie': 'in=1; Path=/' , refresh: '0;url=/checkout?token=SECRET99' });
    if (url.pathname === '/checkout' && !signedIn) return html(page('Sign in', '<h1>Sign in</h1><form action="/login"><input type="email" name="email" placeholder="Email"><button>Sign in</button></form>'));
    if (url.pathname === '/checkout')
      return html(page('Checkout', `<h1>Checkout</h1><div id="step"><h2>Delivery address</h2><label>Street <input name="street"></label>
<button id="pay" onclick="document.getElementById('step').innerHTML='<h2>Payment</h2><input name=&quot;card&quot; value=&quot;4111 1111 1111 1111&quot;><iframe src=&quot;${pay}/frame&quot; width=300 height=80></iframe><a id=&quot;bank&quot; href=&quot;${pay}/bank&quot;>Pay with your bank</a>'">Continue</button></div>`));
    if (url.pathname === '/bank') return html(page('Bank', `<h1>Approve payment</h1><a id="back" href="${shop}/thanks">Approve</a>`));
    if (url.pathname === '/thanks') return html(page('Thank you', '<h1>Thank you</h1><p class="low">Sent to sam@example.com</p>'));
    return html(page('Frame', 'Card number'));
  });
  await new Promise<void>((r) => server.listen(0, r));
  const { port } = server.address() as { port: number };
  shop = `http://127.0.0.1:${port}`;
  pay = `http://localhost:${port}`;

  ctx = await chromium.launchPersistentContext(join(dir, 'profile'), {
    ...(process.env.LEGALIZED_CHROME ? { executablePath: process.env.LEGALIZED_CHROME } : { channel: 'chromium' }),
    headless: true,
    viewport: { width: 1100, height: 800 },
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  });
  worker = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker'));
}, 60_000);

afterAll(async () => {
  await ctx?.close();
  server?.close();
  if (dir) await rm(dir, { recursive: true, force: true });
});

async function shot(p: Page, name: string, fullPage = false) {
  if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, `${name}.png`), fullPage });
}

const names = () => worker.evaluate(async () => ((await chrome.storage.session.get('journey')).journey as any)?.steps.map((s: any) => s.name) as string[]);
const badge = () => worker.evaluate(() => chrome.action.getBadgeText({}));

it('follows a purchase through every step and gives one report', async () => {
  const site = await ctx.newPage();
  await site.goto(shop);
  const popup = await ctx.newPage();
  await popup.setViewportSize({ width: 440, height: 600 });
  await popup.goto(`chrome-extension://${new URL(worker.url()).host}/popup.html`);
  await popup.evaluate(async (url) => {
    const [tab] = await chrome.tabs.query({ url });
    chrome.tabs.query = (async () => [tab]) as typeof chrome.tabs.query;
  }, `${shop.replace(/:\d+$/, '')}/*`);
  await shot(popup, 'popup-start');
  await popup.getByRole('button', { name: 'Start checkout check' }).click();
  const bar = site.locator('legalized-journey [role=status]');
  const checked = async (n: number) => {
    await expect.poll(names, { timeout: 20_000 }).toHaveLength(n);
    await expect.poll(() => bar.textContent(), { timeout: 10_000 }).toMatch(new RegExp(`Step ${n} checked`));
  };

  await site.bringToFront();
  await checked(1);
  await site.click('#add');
  await checked(2);
  await shot(site, 'status-bar');
  await site.click('text=Go to bag');
  await checked(3);
  await site.click('#next');
  await checked(4);
  await site.fill('[name=email]', 'sam@example.com');
  await site.click('form button');
  await checked(5);
  await site.fill('[name=street]', 'Main Street 1');
  await site.click('#pay');
  await checked(6);

  await site.click('#bank');
  await expect.poll(badge).toBe('!');
  expect(await popup.locator('#journey').textContent()).toMatch(/moved to a page this extension may not read/);
  await site.click('#back');
  await checked(7);
  await shot(popup, 'popup-running');

  // Going back to a step that was checked does not add it twice.
  await site.goto(`${shop}/bag`);
  await expect.poll(() => bar.textContent(), { timeout: 10_000 }).toMatch(/Step 3 checked/);
  expect(await names()).toEqual(['Blue shoes', 'Pop-up: Added to your bag', 'Your bag', 'Sign in', 'Checkout', 'New fields: Payment', 'Thank you']);

  const opened = ctx.waitForEvent('page');
  await site.getByRole('button', { name: 'Finish and see report' }).click();
  const report = await opened;
  await report.waitForSelector('.verdicts');
  await shot(report, 'report', true);
  expect(await site.locator('legalized-journey').count()).toBe(0);
  expect(await badge()).toBe('');

  expect(await report.locator('.steps-table tbody tr').count()).toBe(7);
  expect(await report.locator('.skipped li').allTextContents()).toEqual([
    expect.stringMatching(/^Page after step 6 .*another site/),
    expect.stringMatching(/^localhost:\d+ Embedded in “6\. New fields: Payment”/),
  ]);
  // The logo without alt text is on all seven steps but is one element to fix.
  const logo = report.locator('.issue', { hasText: 'Images must have alternative text' });
  expect(await logo.locator('.count').textContent()).toBe('1 element');
  expect(await logo.textContent()).toMatch(/On 7 steps: 1\. Blue shoes, 2\. Pop-up: Added to your bag/);
  expect(await report.locator('.issue', { hasText: 'Buttons must have discernible text' }).textContent()).toMatch(/On 1 step: 2\. Pop-up/);

  const download = report.waitForEvent('download');
  await report.getByRole('link', { name: 'Download report as JSON' }).click();
  const json = await readFile(await (await download).path(), 'utf8');
  expect(JSON.parse(json).site.journey).toBe(true);
  expect(json).toContain('name=\\"card\\"');
  for (const secret of ['4111', 'SECRET99', 'sam@example.com']) expect(json).not.toContain(secret);

  // The report page and the popup hold to the standard they check.
  for (const p of [report, popup]) {
    await p.addScriptTag({ url: 'axe.min.js' });
    const bad = await p.evaluate(async () => (await (window as any).axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] })).violations.map((v: any) => v.id));
    expect(bad).toEqual([]);
  }
}, 120_000);

it('says which step was missed when the shopper leaves too soon', async () => {
  const site = await ctx.newPage();
  await site.goto(`${shop}/bag`);
  const id = await worker.evaluate(async () => (await chrome.tabs.query({ active: true })).map((t) => t.id!).pop()!);
  const popup = await ctx.newPage();
  await popup.goto(`chrome-extension://${new URL(worker.url()).host}/popup.html`);
  await popup.evaluate((tabId) => chrome.runtime.sendMessage({ type: 'start', tabId }), id);
  await expect.poll(names, { timeout: 20_000 }).toHaveLength(1);
  await site.goto(`${shop}/thanks`);
  await site.waitForTimeout(300);
  await site.goto(shop);
  await expect.poll(names, { timeout: 20_000 }).toHaveLength(2);
  const skipped = await worker.evaluate(async () => ((await chrome.storage.session.get('journey')).journey as any).skipped);
  expect(skipped).toEqual([expect.objectContaining({ url: `${shop}/thanks`, reason: expect.stringMatching(/moved on/) })]);
  await popup.evaluate(() => chrome.runtime.sendMessage({ type: 'discard' }));
  expect(await names()).toBeUndefined();
}, 60_000);
