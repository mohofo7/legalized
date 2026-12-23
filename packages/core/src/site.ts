import { LAWS } from './laws.js';
import { byImpact, byLawsThenImpact, verdicts, type Alert, type FailingElement, type Issue, type Report, type SiteInfo } from './report.js';

// Pure: runs in Node and in the browser, so the website can drive a scan page by page.

export const DEFAULT_MAX_PAGES = 25;

/** Stop the crawl after this many bot checks and timeouts: the site does not want it, or cannot take it. */
const MAX_WALLS = 5;

export type SiteReport = Report & { site: SiteInfo };

export interface CrawlProgress {
  /** Pages tested so far. */
  scanned: number;
  /** Pages this run expects to test. Grows while pages are being discovered. */
  planned: number;
  /** The page that just finished. */
  url: string;
}

export interface CrawlOptions {
  /** Scan one page. Must fill report.links, or only sitemap pages are found. */
  scanPage: (url: string) => Promise<Report>;
  /** List the site's sitemap URLs. */
  sitemap?: (url: string) => Promise<string[]>;
  /** Default 25. */
  maxPages?: number;
  /** Pages scanned at once. Default 3. */
  concurrency?: number;
  onProgress?: (p: CrawlProgress) => void;
  /** Stop early and report on the pages finished so far. */
  signal?: AbortSignal;
}

const NOT_A_PAGE = /\.(pdf|docx?|xlsx?|pptx?|od[tsp]|csv|zip|gz|tar|rar|7z|xz|bz2|dmg|pkg|msi|exe|deb|rpm|iso|apk|jpe?g|png|gif|webp|avif|svg|ico|mp[34]|m4[av]|mov|webm|ogg|wav|css|m?js|json|xml|rss|atom|txt|ics|woff2?)$/i;

const siteHost = (u: URL) => u.host.replace(/^www\./, '');
/** Same page regardless of scheme, "www.", trailing slash or #fragment. */
const pageKey = (u: URL) => siteHost(u) + u.pathname.replace(/\/+$/, '') + u.search;

/** /blog/a and /blog/b likely share a template; /about and /contact likely do not. */
function template(u: URL): string {
  const parts = u.pathname.split('/').filter(Boolean);
  return `${parts[0] ?? ''}/${parts.length}`;
}

/** ScanBlockedError.by in words: "HTTP 404" stays, a content type or a bot-check vendor gets context. */
function skipReason(by?: string): string | undefined {
  if (!by || /^HTTP /.test(by)) return by;
  return by.includes('/') ? `Not a web page (${by})` : `Bot check (${by})`;
}

function parse(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol) || NOT_A_PAGE.test(u.pathname)) return null;
    u.hash = '';
    // Tracking, and "where to go after login" addresses, which make one page look like hundreds.
    for (const [k, v] of [...u.searchParams]) if (/^(utm_\w+|gclid|fbclid)$/i.test(k) || /^(https?:\/)?\//i.test(v)) u.searchParams.delete(k);
    return u;
  } catch {
    return null;
  }
}

/**
 * Discover pages from links and the sitemap, scan up to maxPages of them and merge the results.
 * Over the limit, it spreads the pages over different parts of the site rather than taking the first ones.
 * Leaves alone parts of the site that answer with a bot check, and stops after a few of them.
 * Throws if the start page cannot be scanned; other failures end up in site.skipped.
 */
export async function crawlSite(start: string, opts: CrawlOptions): Promise<SiteReport> {
  const max = opts.maxPages ?? DEFAULT_MAX_PAGES;
  const concurrency = opts.concurrency ?? 3;
  if (!Number.isInteger(max) || max < 1) throw new Error('The page limit must be a whole number of 1 or more');
  const { signal } = opts;
  const aborted = new Promise<void>((resolve) => signal?.addEventListener('abort', () => resolve(), { once: true }));

  const first = await opts.scanPage(start);
  const home = new URL(first.url);
  const host = siteHost(home);
  const reports = [first];
  const skipped: SiteInfo['skipped'] = [];
  const seen = new Set([pageKey(home)]);
  const done = new Set([pageKey(home)]);
  const taken = new Map([[template(home), 1]]);
  const queue: URL[] = [];
  /** Parts of the site that answered with a bot check or timeout, and how often that happened. */
  const walled = new Set<string>();
  let walls = 0;

  const add = (urls: string[] = []) => {
    for (const raw of urls) {
      const u = parse(raw);
      if (!u || siteHost(u) !== host || seen.has(pageKey(u))) continue;
      seen.add(pageKey(u));
      if (!walled.has(template(u))) queue.push(u);
    }
  };
  /** The first queued page from the least-scanned part of the site. */
  const next = (): URL | undefined => {
    let best = -1;
    let bestCount = Infinity;
    for (let i = 0; i < queue.length && bestCount > 0; i++) {
      const n = taken.get(template(queue[i]!)) ?? 0;
      if (n < bestCount) [best, bestCount] = [i, n];
    }
    const [u] = best < 0 ? [] : queue.splice(best, 1);
    if (u) taken.set(template(u), bestCount + 1);
    return u;
  };

  const active = new Set<Promise<void>>();
  const progress = (url: string) =>
    opts.onProgress?.({ scanned: reports.length, planned: Math.min(max, reports.length + active.size + queue.length), url });

  // Links first: pages the home page links to matter more than the sitemap's order.
  add(first.links);
  if (max > 1 && opts.sitemap) await Promise.race([opts.sitemap(first.url).then(add, () => {}), aborted]);
  progress(first.url);

  const visit = async (u: URL) => {
    if (done.has(pageKey(u))) return;
    try {
      const r = await opts.scanPage(u.href);
      if (signal?.aborted) return;
      const final = new URL(r.url);
      // Redirected to another site, or to a page already scanned.
      if (siteHost(final) !== host || done.has(pageKey(final))) return;
      done.add(pageKey(u)).add(pageKey(final));
      seen.add(pageKey(final));
      reports.push(r);
      add(r.links);
    } catch (e) {
      if (signal?.aborted) return;
      const { by, message } = e as Error & { by?: string };
      skipped.push({ url: u.href, reason: skipReason(by) ?? message.split('\n')[0]! });
      // A bot check or timeout, unlike a dead link or a file, will likely hit similar pages too and costs many seconds each.
      if (!/^HTTP |\//.test(by ?? '')) {
        walls++;
        const t = template(u);
        for (let i = queue.length - 1; i >= 0; i--) if (template(queue[i]!) === t) queue.splice(i, 1);
        walled.add(t);
      }
    }
  };
  // Failed and redirected pages do not use up the page limit, but they do use up this one.
  let attempts = max * 2;
  while (!signal?.aborted) {
    while (active.size < concurrency && reports.length + active.size < max && attempts > 0 && walls < MAX_WALLS) {
      const u = next();
      if (!u) break;
      attempts--;
      const p: Promise<void> = visit(u).then(() => {
        active.delete(p);
        if (!signal?.aborted) progress(u.href);
      });
      active.add(p);
    }
    if (!active.size) break;
    await Promise.race([...active, aborted]);
  }
  return mergeReports(reports, { skipped, found: seen.size });
}

/** Merge one kind of finding across pages: one entry per rule, one element per distinct piece of markup. */
function mergeIssues<T extends Issue>(pages: { where: string; issues: T[] }[]): T[] {
  const rules = new Map<string, { issue: T; elements: Map<string, FailingElement & { pages: string[] }> }>();
  for (const { where, issues } of pages) {
    for (const issue of issues) {
      const rule = rules.get(issue.ruleId) ?? { issue, elements: new Map() };
      rules.set(issue.ruleId, rule);
      if (byImpact({ ...issue, elements: [] }, { ...rule.issue, elements: [] }) < 0) rule.issue = issue;
      // Selectors shift between pages, so match on markup. Two identical elements on one page stay two.
      const nth = new Map<string, number>();
      for (const { box: _, ...e } of issue.elements) {
        const n = (nth.get(e.html) ?? 0) + 1;
        nth.set(e.html, n);
        const key = `${n} ${e.html}`;
        const known = rule.elements.get(key);
        if (known) known.pages.push(where);
        else rule.elements.set(key, { ...e, pages: [where] });
      }
    }
  }
  return [...rules.values()].map(({ issue, elements }) => ({
    ...issue,
    elements: [...elements.values()].sort((a, b) => b.pages.length - a.pages.length),
  }));
}

/** Combine page reports from one site or one journey. A law is breached if any page breaches it. */
export function mergeReports(reports: Report[], { skipped = [], found = reports.length, journey }: Partial<Omit<SiteInfo, 'pages'>> = {}): SiteReport {
  const first = reports[0];
  if (!first) throw new Error('No pages to merge');
  const violations = mergeIssues(reports.map((r) => ({ where: r.step ?? r.url, issues: r.violations }))).sort(byImpact);
  const alerts: Alert[] = mergeIssues(reports.map((r) => ({ where: r.step ?? r.url, issues: r.alerts }))).sort(byLawsThenImpact);
  const tested = reports.flatMap((r) => r.keyboard ?? []);
  const stoppedBy = tested.find((k) => k.stoppedBy)?.stoppedBy;
  const laws = LAWS.filter((l) => first.laws.some((x) => x.id === l.id));
  return {
    url: first.url,
    title: first.title,
    scannedAt: first.scannedAt,
    engine: first.engine,
    ...verdicts(laws, violations, alerts, reports.reduce((n, r) => n + r.summary.passes, 0)),
    violations,
    alerts,
    ...(tested.length && { keyboard: { stops: tested.reduce((n, k) => n + k.stops, 0), finished: tested.length === reports.length && !stoppedBy, ...(stoppedBy && { stoppedBy }) } }),
    site: {
      pages: reports.map((r) => ({
        url: r.url,
        title: r.title,
        ...(r.step && { step: r.step }),
        legalIssues: r.violations.filter((v) => !v.bestPractice).length,
        alerts: r.alerts.length,
      })),
      skipped,
      found,
      ...(journey && { journey }),
    },
    disclaimer: first.disclaimer,
  };
}
