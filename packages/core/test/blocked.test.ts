import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { detectBlock, scan, ScanBlockedError } from '../src/index.js';

const CHALLENGE = `<!doctype html><html lang="en"><head><title>Just a moment...</title></head><body>
<h1>shop.test</h1><h2>Performing security verification</h2><p>This website uses a security service to protect against malicious bots.</p>
<script src="/cdn-cgi/challenge-platform/h/b/orchestrate/chl_page/v1"></script></body></html>`;
// Clears itself after a second, like Cloudflare's non-interactive check.
const CLEARING = CHALLENGE.replace('</body>', `<script>setTimeout(() => location.href = '/real', 1000)</script></body>`);
const REAL = `<!doctype html><html lang="en"><head><title>Shop</title></head><body><main><h1>Shop</h1><img src="x.png"></main></body></html>`;

let browser: Browser;
let server: Server;
let origin: string;
beforeAll(async () => {
  browser = await chromium.launch({ executablePath: process.env.LEGALIZED_CHROMIUM });
  server = createServer((req, res) => {
    if (req.url === '/blocked') return res.writeHead(403, { 'content-type': 'text/html', 'cf-mitigated': 'challenge' }).end(CHALLENGE);
    if (req.url === '/clears') return res.writeHead(403, { 'content-type': 'text/html', 'cf-mitigated': 'challenge' }).end(CLEARING);
    if (req.url === '/real') return res.writeHead(200, { 'content-type': 'text/html' }).end(REAL);
    if (req.url === '/text-only') return res.writeHead(200, { 'content-type': 'text/html' }).end(CHALLENGE.replace('<script src', '<x src'));
    res.writeHead(404, { 'content-type': 'text/html' }).end('<!doctype html><title>Not found</title><h1>Not found</h1>');
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

it('refuses to report on a bot check that does not clear', async () => {
  const err = await scan({ url: `${origin}/blocked`, browser }).catch((e) => e);
  expect(err).toBeInstanceOf(ScanBlockedError);
  expect(err.by).toBe('Cloudflare');
  expect(err.message).toMatch(/showed a bot check from Cloudflare instead of the page, so nothing on it was tested\. This is not a pass\./);
  expect(err.message).toMatch(/extension/);
}, 30_000);

it('detects a challenge page from its content alone', async () => {
  const err = await scan({ url: `${origin}/text-only`, browser }).catch((e) => e);
  expect(err.by).toBe('Cloudflare');
}, 30_000);

it('waits for a bot check that clears by itself, then scans the real page', async () => {
  const r = await scan({ url: `${origin}/clears`, browser });
  expect(r.title).toBe('Shop');
  expect(r.violations.map((v) => v.ruleId)).toContain('image-alt');
}, 30_000);

it('refuses to report on an HTTP error page', async () => {
  const err = await scan({ url: `${origin}/missing`, browser }).catch((e) => e);
  expect(err.by).toBe('HTTP 404');
  expect(err.message).toMatch(/answered with HTTP 404 instead of the page/);
});

it('knows the Fastly challenge page', async () => {
  const page = await browser.newPage();
  await page.setContent('<!doctype html><html lang="en"><title>Client Challenge</title><body></body></html>');
  expect(await page.evaluate(detectBlock)).toBe('Fastly');
  await page.close();
});
