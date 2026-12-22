import type { Metadata } from 'next';
import { cache } from 'react';
import { Home } from '@/components/Home';
import { Report } from '@/components/Report';
import { SiteScan } from '@/components/SiteScan';
import type { Report as ScanReport } from '@legalized/core';
import { parseQuery, runScan, type Parsed } from '@/lib/scan';

export const maxDuration = 60;

type Search = Promise<Record<string, string | string[] | undefined>>;

const toParams = (sp: Awaited<Search>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) for (const x of [v ?? []].flat()) p.append(k, x);
  return p;
};

/** One scan per request, shared by the title and the page (React cache is scoped to a request). */
type Result = { report: ScanReport; q: Parsed } | { error: string; url: string; q?: Parsed };
const scanQuery = cache(async (query: string): Promise<Result> => {
  const params = new URLSearchParams(query);
  let q: Parsed;
  try {
    q = parseQuery(params);
  } catch (e) {
    return { error: (e as Error).message, url: params.get('url') ?? '' };
  }
  try {
    return { q, report: await runScan(q, { pageView: true }) };
  } catch (e) {
    return { error: (e as Error).message, url: params.get('url') ?? '', q };
  }
});
/** ?scope=site: the browser scans the site page by page, so nothing is scanned here. Bad input falls through to the error page. */
function siteQuery(sp: Awaited<Search>): Parsed | null {
  if (sp.scope !== 'site') return null;
  try {
    return parseQuery(toParams(sp));
  } catch {
    return null;
  }
}
const once = (sp: Awaited<Search>) => scanQuery(toParams(sp).toString());

export async function generateMetadata({ searchParams }: { searchParams: Search }): Promise<Metadata> {
  const site = siteQuery(await searchParams);
  if (site) return { title: `Whole-site scan · ${new URL(site.url).host} · legalized`, robots: { index: false } };
  const r = await once(await searchParams);
  if (!('report' in r)) return { title: 'Scan failed · legalized' };
  const host = new URL(r.report.url).host;
  const n = r.report.summary.lawsFailed;
  return { title: `${n ? `${n} laws breached` : 'No automated failures'} · ${host} · legalized`, robots: { index: false } };
}

export default async function ReportPage({ searchParams }: { searchParams: Search }) {
  const site = siteQuery(await searchParams);
  if (site) return <SiteScan {...site} />;
  const r = await once(await searchParams);
  if (!('report' in r)) return <Home url={r.url} jurisdictions={r.q?.jurisdictions} error={r.error} />;
  return <Report report={r.report} jurisdictions={r.q.jurisdictions} />;
}
