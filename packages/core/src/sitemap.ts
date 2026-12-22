import { gunzipSync } from 'node:zlib';
import { hostIsPrivate } from './network.js';

const MAX_BYTES = 10_000_000;
const MAX_FILES = 10;
const MAX_URLS = 5_000;

interface SitemapOptions {
  /** Refuse private addresses, on every redirect. Turn on for URLs from untrusted users. */
  blockPrivateNetwork?: boolean;
}

/** Fetch a small text file, or null for anything unexpected. Redirects are followed by hand so each host is checked. */
async function fetchText(url: string, opts: SitemapOptions): Promise<string | null> {
  try {
    const signal = AbortSignal.timeout(10_000);
    for (let hop = 0; hop < 5; hop++) {
      const u = new URL(url);
      if (!/^https?:$/.test(u.protocol) || (opts.blockPrivateNetwork && (await hostIsPrivate(u.hostname)))) return null;
      const res = await fetch(u, { redirect: 'manual', signal });
      const to = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && to) {
        await res.body?.cancel();
        url = new URL(to, u).href;
        continue;
      }
      if (!res.ok || !res.body) {
        await res.body?.cancel();
        return null;
      }
      const chunks: Uint8Array[] = [];
      let size = 0;
      for await (const c of res.body as unknown as AsyncIterable<Uint8Array>) {
        if ((size += c.length) > MAX_BYTES) return null;
        chunks.push(c);
      }
      const buf = Buffer.concat(chunks);
      return (buf[0] === 0x1f && buf[1] === 0x8b ? gunzipSync(buf, { maxOutputLength: MAX_BYTES }) : buf).toString('utf8');
    }
  } catch {}
  return null;
}

const unescape = (s: string) =>
  s.replace(/^<!\[CDATA\[|\]\]>$/g, '').replace(/&(amp|lt|gt|quot|apos);/g, (_, e: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[e]!);

/** Page URLs from the sitemaps named in robots.txt, or from /sitemap.xml. Empty if there are none. */
export async function sitemapUrls(url: string, opts: SitemapOptions = {}): Promise<string[]> {
  const robots = await fetchText(new URL('/robots.txt', url).href, opts);
  const named = [...(robots ?? '').matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1]!);
  const files = named.length ? named : [new URL('/sitemap.xml', url).href];
  const pages: string[] = [];
  for (let i = 0; i < files.length && i < MAX_FILES && pages.length < MAX_URLS; i++) {
    const xml = await fetchText(files[i]!, opts);
    if (!xml) continue;
    const locs = [...xml.matchAll(/<loc>\s*([^\s<]+|<!\[CDATA\[[^\]]*\]\]>)\s*<\/loc>/g)].map((m) => unescape(m[1]!.trim()));
    (/<sitemapindex[\s>]/.test(xml) ? files : pages).push(...locs.slice(0, MAX_URLS));
  }
  return pages.slice(0, MAX_URLS);
}
