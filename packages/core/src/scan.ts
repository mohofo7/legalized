import axe from 'axe-core';
import type { AxeResults } from 'axe-core';
import { chromium, type Browser } from 'playwright';
import { testKeyboard } from './keyboard.js';
import { hostIsPrivate } from './network.js';
import { ScanBlockedError, blockedMessage, detectBlock } from './blocked.js';
import { collectAlerts, mapPage, type Box } from './page.js';
import { buildReport, type PageView, type Report, type ReportOptions } from './report.js';
import { crawlSite, type CrawlOptions, type SiteReport } from './site.js';
import { sitemapUrls } from './sitemap.js';

export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

export interface ScanOptions extends ReportOptions {
  /** Page to load. Give either url or html. */
  url?: string;
  /** Raw HTML to scan instead of a URL (e.g. for editors or tests). */
  html?: string;
  /** Reuse a browser across scans. If omitted, one is launched and closed. */
  browser?: Browser;
  /** Path to a Chromium binary. Defaults to env LEGALIZED_CHROMIUM, then Playwright's own. */
  executablePath?: string;
  /** Navigation timeout in ms. Default 30000. */
  timeout?: number;
  viewport?: { width: number; height: number };
  /**
   * Refuse to load the page, or any request it makes, from loopback/private/link-local addresses.
   * Turn on when scanning URLs from untrusted users (e.g. a public web service) to prevent SSRF.
   */
  blockPrivateNetwork?: boolean;
  /**
   * Also capture a page view: a full-page screenshot (JPEG data URL, cut at 8000px), the position of every
   * failing element, headings, landmarks and keyboard focus order. Adds a few hundred KB to the report.
   */
  pageView?: boolean;
  /** Also list where the page's links point (report.links), so a crawler can go on from here. */
  links?: boolean;
}

export interface SiteScanOptions extends Omit<ScanOptions, 'url' | 'html' | 'pageView' | 'links'>, Omit<CrawlOptions, 'scanPage' | 'sitemap'> {
  /** Page to start from. The scan covers its whole host, with and without "www.", but not other subdomains. */
  url: string;
}

const MAX_SHOT_HEIGHT = 8000;

/** Run axe-core on a page that is already open in Playwright. Lets other tools (extension tests, crawlers) reuse the engine. */
export async function runAxe(page: import('playwright').Page): Promise<AxeResults> {
  await page.addScriptTag({ content: axe.source });
  return page.evaluate(
    (tags) => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: 'tag', values: tags } }),
    AXE_TAGS,
  );
}

const BLOCK_WAIT_MS = 12_000;

/** Refuse to report on a bot check, block page or HTTP error page: a scan of it would look like a clean pass. */
async function assertRealPage(page: import('playwright').Page, host: string, doc: () => { status: number; challenge: boolean } | undefined) {
  // The page can navigate away (challenge solved) while we look, which throws inside evaluate: treat that as "check again".
  const blockedBy = async () => (doc()?.challenge ? 'Cloudflare' : await page.evaluate(detectBlock).catch(() => 'navigating'));
  let by = await blockedBy();
  // Automatic (non-interactive) checks often clear by themselves in a few seconds.
  for (const end = Date.now() + BLOCK_WAIT_MS; by && Date.now() < end; by = await blockedBy()) {
    await page.waitForTimeout(1_000);
    await page.waitForLoadState('load').catch(() => {});
  }
  if (by) throw new ScanBlockedError(blockedMessage(host, by === 'navigating' ? 'bot protection' : by), by);
  const status = doc()?.status ?? 200;
  if (status >= 400) throw new ScanBlockedError(blockedMessage(host, `HTTP ${status}`), `HTTP ${status}`);
}

export async function scan(opts: ScanOptions): Promise<Report> {
  if (!opts.url === !opts.html) throw new Error('Give exactly one of url or html');
  if (opts.url && !/^https?:\/\//i.test(opts.url)) throw new Error(`Only http(s) URLs can be scanned: ${opts.url}`);
  if (opts.url && opts.blockPrivateNetwork && (await hostIsPrivate(new URL(opts.url).hostname)))
    throw new Error('That address points to a private network and cannot be scanned');

  const browser =
    opts.browser ??
    (await chromium.launch({ executablePath: opts.executablePath ?? process.env.LEGALIZED_CHROMIUM }));
  // bypassCSP: sites with a strict CSP would otherwise block the injected axe script.
  const context = await browser.newContext({ viewport: opts.viewport ?? { width: 1280, height: 800 }, bypassCSP: true });
  try {
    const page = await context.newPage();
    if (opts.blockPrivateNetwork) {
      // shortcut: checks DNS per host, not per connection, so DNS rebinding can slip through; pin resolved IPs via a proxy if this runs somewhere sensitive.
      await page.route('**/*', async (route) => {
        const u = new URL(route.request().url());
        if (!/^(https?|wss?):$/.test(u.protocol)) return u.protocol === 'data:' || u.protocol === 'blob:' ? route.continue() : route.abort();
        return (await hostIsPrivate(u.hostname)) ? route.abort('blockedbyclient') : route.continue();
      });
    }
    const timeout = opts.timeout ?? 30_000;
    if (opts.url) {
      // Track the latest main-document response: a bot check that clears navigates to the real page.
      let doc: { status: number; challenge: boolean; type: string } | undefined;
      page.on('response', (r) => {
        if (r.request().isNavigationRequest() && r.frame() === page.mainFrame())
          doc = { status: r.status(), challenge: r.headers()['cf-mitigated'] === 'challenge', type: r.headers()['content-type'] ?? '' };
      });
      await page.goto(opts.url, { waitUntil: 'load', timeout }).catch((e: Error) => {
        if (/Download is starting/.test(e.message)) throw new ScanBlockedError(`${opts.url} is a file download, not a web page.`, 'application/octet-stream');
        throw e;
      });
      // Give client-rendered apps a moment to settle; don't fail if the network never goes idle.
      await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {});
      await assertRealPage(page, new URL(opts.url).host, () => doc);
      const type = doc?.type.split(';')[0];
      if (type && !/html/i.test(type)) throw new ScanBlockedError(`${opts.url} is a file (${type}), not a web page.`, type);
    } else {
      await page.setContent(opts.html!, { waitUntil: 'load', timeout });
    }
    const results = await runAxe(page);
    const alerts = await page.evaluate(collectAlerts);
    const title = await page.title();
    const links =
      opts.links &&
      (await page.evaluate(() => [
        ...new Set([...document.querySelectorAll<HTMLAnchorElement>('a[href]:not([rel~="nofollow"])')].map((a) => a.href).filter((h) => /^https?:/.test(h))),
      ]));
    // The keyboard test scrolls and can open menus, so everything else about the page is recorded first.
    const boxes = new Map<string, Box>();
    let view: PageView | undefined;
    if (opts.pageView) {
      const targets = [...[...results.violations, ...results.incomplete].flatMap((r) => r.nodes.map((n) => n.target.map(String))), ...alerts.flatMap((a) => a.nodes.map((n) => n.target))];
      const { boxes: found, ...map } = await page.evaluate(mapPage, targets);
      targets.forEach((t, i) => found[i] && boxes.set(JSON.stringify(t), found[i]!));
      const width = page.viewportSize()!.width;
      const height = Math.min(map.height, MAX_SHOT_HEIGHT);
      await page.evaluate(() => scrollTo(0, 0));
      const shot = await page.screenshot({ type: 'jpeg', quality: 55, fullPage: true, clip: { x: 0, y: 0, width, height } });
      view = { ...map, width, height, screenshot: `data:image/jpeg;base64,${shot.toString('base64')}` };
    }
    const keyboard = await testKeyboard(page);
    const report = buildReport(results, { title, alerts, keyboard, page: view }, opts);
    if (links) report.links = links;
    for (const e of [...report.violations, ...report.alerts].flatMap((i) => i.elements)) {
      const box = view && (boxes.get(JSON.stringify(e.target)) ?? e.box);
      if (box) e.box = box;
      else delete e.box;
    }
    return report;
  } finally {
    await context.close();
    if (!opts.browser) await browser.close();
  }
}

/** Find a site's pages from its sitemap and links, scan them, and merge the results into one report. */
export async function scanSite({ url, maxPages, concurrency, onProgress, signal, ...page }: SiteScanOptions): Promise<SiteReport> {
  const browser =
    page.browser ?? (await chromium.launch({ executablePath: page.executablePath ?? process.env.LEGALIZED_CHROMIUM }));
  try {
    return await crawlSite(url, {
      maxPages,
      concurrency,
      onProgress,
      signal,
      scanPage: (u) => scan({ ...page, browser, url: u, links: true }),
      sitemap: (u) => sitemapUrls(u, page),
    });
  } finally {
    if (!page.browser) await browser.close();
  }
}
