'use client';
import type { Jurisdiction, Report as ScanReport } from '@legalized/core';
import { DEFAULT_MAX_PAGES, crawlSite, type SiteReport } from '@legalized/core/site';
import { useEffect, useRef, useState } from 'react';
import { jurisdictionOptions, reportQuery, toCodes } from '@/lib/options';
import { Report } from './Report';
import { ScanForm } from './ScanForm';

/** Each page is its own request, so a long scan never hits the server's time limit. */
async function getJson<T>(path: string, params: URLSearchParams, signal: AbortSignal): Promise<T> {
  const res = await fetch(`${path}?${params}`, { signal });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw Object.assign(new Error(body?.error ?? `The scan did not finish (HTTP ${res.status}).`), { by: body?.blockedBy });
  return body;
}

export function SiteScan({ url, jurisdictions }: { url: string; jurisdictions?: Jurisdiction[] }) {
  const [finished, setFinished] = useState<string[]>([]);
  const [planned, setPlanned] = useState(0);
  const [result, setResult] = useState<{ report: SiteReport; json: string }>();
  const [error, setError] = useState('');
  const stop = useRef<AbortController>(null);
  const host = new URL(url).host;
  const query = reportQuery(url, jurisdictions).toString();

  useEffect(() => {
    const controller = new AbortController();
    stop.current = controller;
    let left = false;
    setFinished([]);
    crawlSite(url, {
      signal: controller.signal,
      concurrency: 2,
      scanPage: (u) => {
        const params = new URLSearchParams(query);
        params.set('url', u);
        params.set('links', '1');
        return getJson<ScanReport>('/api/scan', params, controller.signal);
      },
      sitemap: (u) => getJson<string[]>('/api/sitemap', new URLSearchParams({ url: u }), controller.signal),
      onProgress: (p) => {
        if (left) return;
        setPlanned(p.planned);
        setFinished((f) => [...f, p.url]);
      },
    }).then(
      (report) => {
        if (left) return;
        setResult({ report, json: URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })) });
        document.title = `${report.summary.lawsFailed ? `${report.summary.lawsFailed} laws breached` : 'No automated failures'} · ${host} · legalized`;
      },
      (e: Error) => !left && setError(e.message),
    );
    return () => {
      left = true;
      controller.abort();
    };
  }, [url, host, query]);

  // The progress view is gone: take keyboard and screen reader users to the result.
  useEffect(() => {
    if (result) document.getElementById('report-title')?.focus();
  }, [result]);

  if (result) return <Report report={result.report} jurisdictions={jurisdictions} json={result.json} />;

  return (
    <section className="px-page py-10 lg:py-14" aria-labelledby="scan-title">
      <h1 id="scan-title" className="m-0 text-headline break-words">
        {error ? `${host} was not scanned` : `Scanning ${host}`}
      </h1>
      <div className="mt-8 max-w-[70ch]" role="status" aria-live="polite">
        {!error && (
          <p className="m-0">
            {finished.length ? `${finished.length} of ${planned} pages done.` : 'Loading the first page and looking for more.'}
          </p>
        )}
      </div>
      {error ? (
        <div className="mt-4 max-w-[60rem]">
          <ScanForm options={jurisdictionOptions()} url={url} checked={toCodes(jurisdictions)} error={error} site />
        </div>
      ) : (
        <>
          <noscript>
            <p className="m-0 mt-4 max-w-[70ch] border-2 border-ink p-4 font-bold">
              Whole-site scans need JavaScript. <a className="underline" href={`/report?${query}`}>Scan only this page</a> instead.
            </p>
          </noscript>
          <progress className="site-progress mt-4" aria-label="Pages scanned" max={planned || 1} value={finished.length && Math.min(finished.length, planned)} />
          <p className="m-0 mt-4 max-w-[70ch] text-[0.9375rem]">
            Up to {DEFAULT_MAX_PAGES} pages, a few minutes for a large site. Keep this tab open.
          </p>
          {finished.length > 0 && (
            <button type="button" className="btn mt-6 cursor-pointer px-6 py-3" onClick={() => stop.current?.abort()}>
              Stop and show the report
            </button>
          )}
          {finished.length > 0 && (
            <ol className="m-0 mt-10 list-none border-t-2 border-ink p-0 font-mono text-[0.8125rem]">
              {finished.map((u, i) => (
                <li key={i} className="border-b border-ink/20 py-2 break-all">
                  {u}
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
