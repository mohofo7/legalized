import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildReport, crawlSite, mergeReports, scan, scanSite, sitemapUrls, toMarkdown, type Report } from '../src/index.js';

const HEADER = '<header><a href="/"><img src="/logo.png"></a> <a href="/about/">About</a> <a href="/blog/1">Blog</a> <a href="/brochure.pdf">PDF</a></header>';
const page = (title: string, body: string) =>
  `<!doctype html><html lang="en"><head><title>${title}</title></head><body>${HEADER}<main><h1>${title}</h1>${body}</main></body></html>`;

let server: Server;
let base: string;
beforeAll(async () => {
  const routes: Record<string, () => string> = {
    '/': () => page('Home', '<a href="/about#team">Team</a> <a href="/old">Old</a> <a href="/feed">Feed</a> <a href="/gone">Gone</a> <a href="/installer">Get</a> <a href="https://example.org/">Out</a> <a rel="nofollow" href="/logout">Log out</a>'),
    '/about': () => page('About', '<button></button>'),
    '/blog/1': () => page('Post', '<img src="/a.png"><img src="/a.png">'),
    '/hidden': () => page('Hidden', '<p>Only in the sitemap</p>'),
    '/robots.txt': () => `User-agent: *\nSitemap: ${base}/index.xml\n`,
    '/index.xml': () => `<sitemapindex><sitemap><loc>${base}/pages.xml</loc></sitemap></sitemapindex>`,
    '/pages.xml': () => `<urlset><url><loc> ${base}/hidden?a=1&amp;b=2 </loc></url><url><loc><![CDATA[${base}/about]]></loc></url></urlset>`,
    '/feed': () => '<rss/>',
    '/installer': () => 'binary',
  };
  server = createServer((req, res) => {
    const path = req.url!.split('?')[0]!.replace(/(.)\/$/, '$1');
    if (path === '/old') return void res.writeHead(301, { location: '/about' }).end();
    const body = routes[path]?.();
    const type = path === '/installer' ? 'application/octet-stream' : path === '/feed' || path.endsWith('.xml') ? 'application/xml' : path.endsWith('.txt') ? 'text/plain' : 'text/html';
    res.writeHead(body ? 200 : 404, { 'content-type': type }).end(body ?? 'Not found');
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());

describe('sitemapUrls', () => {
  it('follows robots.txt and sitemap indexes', async () => {
    expect(await sitemapUrls(base)).toEqual([`${base}/hidden?a=1&b=2`, `${base}/about`]);
  });
  it('refuses private addresses when asked', async () => {
    expect(await sitemapUrls(base, { blockPrivateNetwork: true })).toEqual([]);
  });
});

describe('scanSite', () => {
  it('scans linked and sitemap pages once and counts a shared element once', async () => {
    const r = await scanSite({ url: base });
    const paths = r.site.pages.map((p) => new URL(p.url).pathname.replace(/(.)\/$/, '$1')).sort();
    expect(paths).toEqual(['/', '/about', '/blog/1', '/hidden']);
    expect(r.site.skipped.map((s) => [new URL(s.url).pathname, s.reason]).sort()).toEqual([
      ['/feed', 'Not a web page (application/xml)'],
      ['/gone', 'HTTP 404'],
      ['/installer', 'Not a web page (application/octet-stream)'],
    ]);

    const img = r.violations.find((v) => v.ruleId === 'image-alt')!;
    // The logo on every page is one element; the two equal images on one page are two.
    expect(img.elements.map((e) => e.pages!.length)).toEqual([4, 1, 1]);
    expect(r.violations.find((v) => v.ruleId === 'button-name')!.elements[0]!.pages).toHaveLength(1);
    expect(r.laws.find((l) => l.id === 'eu-eaa')!.failingCriteria).toEqual(expect.arrayContaining(['1.1.1', '4.1.2']));

    const md = toMarkdown(r);
    expect(md).toContain('Pages scanned (4 of ');
    expect(md).toContain('On 4 pages: ');
    expect(md).toMatch(/\/gone: HTTP 404/);
  }, 60_000);

  it('fails when the start page cannot be scanned', async () => {
    await expect(scanSite({ url: `${base}/gone` })).rejects.toThrow(/404/);
  });
});

describe('crawlSite', () => {
  const fake = (url: string, links: string[] = []): Report => ({
    ...buildReport({ url, timestamp: '', testEngine: { name: 'axe-core', version: '0' }, violations: [], incomplete: [], passes: [], inapplicable: [] } as never),
    links,
  });
  const posts = Array.from({ length: 50 }, (_, i) => `https://a.com/blog/${i}`);

  it('stays under the limit and spreads pages over the site', async () => {
    const seen: string[] = [];
    const r = await crawlSite('https://a.com', {
      maxPages: 4,
      sitemap: async () => [...posts, 'https://a.com/shop/1', 'https://a.com/contact', 'https://a.com/contact?next=%2Fshop&utm_source=x', 'https://sub.a.com/x'],
      scanPage: async (u) => (seen.push(u), fake(new URL(u).href)),
    });
    expect(seen).toEqual(['https://a.com', 'https://a.com/blog/0', 'https://a.com/shop/1', 'https://a.com/contact']);
    expect(r.site).toMatchObject({ found: 53, skipped: [] });
  });

  it('gives up on a site where every page fails', async () => {
    let calls = 0;
    const r = await crawlSite('https://a.com', {
      maxPages: 5,
      scanPage: async (u) => {
        if (calls++) throw Object.assign(new Error('nope'), { by: 'HTTP 500' });
        return fake(u, posts);
      },
    });
    expect(calls).toBe(11);
    expect(r.site.pages).toHaveLength(1);
    expect(r.site.skipped).toHaveLength(10);
  });

  it('leaves a section alone after a bot check, and stops after five', async () => {
    const tried: string[] = [];
    const run = (sitemap: string[]) =>
      crawlSite('https://a.com', {
        sitemap: async () => sitemap,
        scanPage: async (u) => {
          tried.push(new URL(u).pathname);
          if (/blog|wall/.test(u)) throw Object.assign(new Error('blocked'), { by: 'Cloudflare' });
          return fake(new URL(u).href);
        },
        concurrency: 1,
      });
    const r = await run([...posts, 'https://a.com/about']);
    expect(tried).toEqual(['/', '/blog/0', '/about']);
    expect(r.site.skipped).toEqual([{ url: 'https://a.com/blog/0', reason: 'Bot check (Cloudflare)' }]);
    expect((await run(Array.from({ length: 20 }, (_, i) => `https://a.com/wall${i}`))).site.skipped).toHaveLength(5);
  });

  it('reports on finished pages when stopped, without waiting for the rest', async () => {
    const stop = new AbortController();
    let calls = 0;
    const r = await crawlSite('https://a.com', {
      signal: stop.signal,
      scanPage: (u) => (calls++ ? new Promise(() => stop.abort()) : Promise.resolve(fake(u, posts))),
    });
    expect(r.site.pages).toHaveLength(1);
  });
});

it('merges the steps of a journey by step name, because steps can share an address', async () => {
  const cart = { ...(await scan({ html: page('Checkout', '') })), step: '1. Cart' };
  const pay = { ...(await scan({ html: page('Checkout', '<button></button>') })), step: '2. Payment' };
  const r = mergeReports([cart, pay], { journey: true });
  expect(r.site.pages.map((p) => p.step)).toEqual(['1. Cart', '2. Payment']);
  expect(r.violations.find((v) => v.ruleId === 'image-alt')!.elements).toMatchObject([{ pages: ['1. Cart', '2. Payment'] }]);
  const md = toMarkdown(r);
  expect(md).toContain('(journey, 2 steps)');
  expect(md).toContain('## Steps checked (2)');
  expect(md).toContain('On 1 step: 2. Payment');
});
