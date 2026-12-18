import { JURISDICTION_CODES, scan, ScanBlockedError, type Jurisdiction, type Report } from '@legalized/core';
import { getBrowser } from './browser.js';
import { renderHome, renderReport } from './render.js';

const html = (body: string, status = 200, cache = 'no-store') =>
  new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': cache } });

interface Parsed {
  url: string;
  jurisdictions?: Jurisdiction[];
}

/** Read and validate ?url=…&j=eu&j=us from a request. Throws a user-facing message on bad input. */
export function parseQuery(params: URLSearchParams): Parsed {
  const raw = (params.get('url') ?? '').trim();
  if (!raw) throw new Error('Enter a website address, for example example.com.');
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new Error(`“${raw}” is not a website address. Try something like example.com.`);
  }
  if (!/^https?:$/.test(u.protocol)) throw new Error('Only http and https addresses can be scanned.');
  if (!u.hostname.includes('.') && !u.hostname.startsWith('[')) throw new Error(`“${raw}” is not a public website address.`);
  const js = params.getAll('j').map((j) => j.toUpperCase());
  const jurisdictions = js.length ? ((js.filter((j) => (JURISDICTION_CODES as string[]).includes(j)) as Jurisdiction[])) : undefined;
  if (jurisdictions && !jurisdictions.length) throw new Error('Choose at least one jurisdiction.');
  return { url: u.href, jurisdictions };
}

async function runScan(q: Parsed, pageView = false): Promise<Report> {
  try {
    return await scan({ url: q.url, jurisdictions: q.jurisdictions, browser: await getBrowser(), blockPrivateNetwork: true, timeout: 25_000, pageView });
  } catch (e) {
    if (e instanceof ScanBlockedError) throw e;
    const m = (e as Error).message;
    if (/private network/.test(m)) throw new Error(m + '.');
    if (/ERR_NAME_NOT_RESOLVED/.test(m)) throw new Error(`No website was found at ${new URL(q.url).host}. Check the spelling.`);
    if (/Timeout|timed out/i.test(m)) throw new Error('The page took longer than 25 seconds to load. Try again, or scan a lighter page.');
    if (/net::ERR_/.test(m)) throw new Error(`The page could not be loaded (${/net::(ERR_\w+)/.exec(m)![1]}).`);
    console.error(e);
    throw new Error('Something went wrong while scanning. Try again in a moment.');
  }
}

/** GET / and GET /report?url=… : server-rendered pages. */
export async function page(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  if (!params.has('url')) return html(renderHome(), 200, 'public, max-age=300');
  let q: Parsed;
  try {
    q = parseQuery(params);
  } catch (e) {
    return html(renderHome({ url: params.get('url') ?? '', error: (e as Error).message }), 400);
  }
  try {
    const report = await runScan(q, true);
    // Cache at the edge briefly so reloads and shared links don't rescan.
    return html(renderReport(report, q), 200, 'public, s-maxage=600, stale-while-revalidate=3600');
  } catch (e) {
    return html(renderHome({ url: params.get('url') ?? '', jurisdictions: q.jurisdictions, error: (e as Error).message }), 502);
  }
}

/** GET /api/scan?url=… : the raw report as JSON (for the extension, MCP server and CI). */
export async function api(request: Request): Promise<Response> {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body, null, 2), {
      status,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'access-control-allow-origin': '*',
        'cache-control': status === 200 ? 'public, s-maxage=600' : 'no-store',
      },
    });
  let q: Parsed;
  try {
    q = parseQuery(new URL(request.url).searchParams);
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
  try {
    return json(await runScan(q));
  } catch (e) {
    return json({ error: (e as Error).message, ...(e instanceof ScanBlockedError && { blockedBy: e.by }) }, 502);
  }
}
