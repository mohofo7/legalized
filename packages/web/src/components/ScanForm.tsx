'use client';
import { DEFAULT_MAX_PAGES } from '@legalized/core/site';
import { useEffect, useState } from 'react';

export interface ScanFormProps {
  /** Jurisdiction codes and names, e.g. ['eu', 'European Union']. */
  options: [string, string][];
  url?: string;
  /** Codes to pre-check; all when absent. */
  checked?: string[];
  error?: string;
  /** Pre-select a whole-site scan. */
  site?: boolean;
  /** Prefix for ids when the form appears twice on a page. */
  idPrefix?: string;
}

/** Plain GET form to /report: works without JS. With JS it blocks double submits and says what is happening. */
export function ScanForm({ options, url, checked, error, site = false, idPrefix = '' }: ScanFormProps) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const id = (s: string) => `${idPrefix}${s}`;

  // Coming back with the Back button restores the page from cache: reset the form.
  useEffect(() => {
    const reset = () => {
      setBusy(false);
      setStatus('');
    };
    addEventListener('pageshow', reset);
    return () => removeEventListener('pageshow', reset);
  }, []);

  return (
    <form
      className="flex flex-col gap-4"
      action="/report"
      method="get"
      onSubmit={(e) => {
        if (!e.currentTarget.querySelector('input[name="j"]:checked')) {
          e.preventDefault();
          setStatus('Choose at least one jurisdiction.');
          return;
        }
        if (busy) return e.preventDefault();
        setBusy(true);
        if (e.currentTarget.querySelector('input[name="scope"][value="site"]:checked')) return setStatus('Starting the whole-site scan.');
        setStatus('Loading the page in a browser and running about 90 checks. This usually takes 10 to 30 seconds.');
      }}
    >
      <div className="flex flex-col gap-2">
        <label htmlFor={id('url')} className="label">
          Website address
        </label>
        <div className="flex">
          <input
            id={id('url')}
            name="url"
            type="text"
            inputMode="url"
            autoComplete="url"
            spellCheck={false}
            required
            className="min-w-0 flex-1 scroll-mt-32 border-2 border-r-0 border-ink bg-white px-4 py-3 text-lg"
            placeholder="example.com"
            defaultValue={url}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? id('url-error') : undefined}
          />
          <button type="submit" className="btn-action cursor-pointer px-6 py-3" aria-disabled={busy || undefined}>
            {busy ? 'Scanning…' : 'Scan'}
          </button>
        </div>
      </div>
      {error && (
        <p className="m-0 border-l-4 border-accent pl-3 text-accent-text" id={id('url-error')}>
          <strong>Could not scan.</strong> {error}
        </p>
      )}
      <fieldset className="m-0 flex flex-wrap gap-x-6 gap-y-2 border-0 p-0">
        <legend className="label mb-2">Scan</legend>
        {[
          ['page', 'This page'],
          ['site', `Whole site, up to ${DEFAULT_MAX_PAGES} pages`],
        ].map(([value, name]) => (
          <label key={value} className="flex items-center gap-2">
            <input className="size-5 accent-ink" type="radio" name="scope" value={value} defaultChecked={site === (value === 'site')} /> {name}
          </label>
        ))}
      </fieldset>
      <fieldset className="m-0 flex flex-wrap gap-x-6 gap-y-2 border-0 p-0">
        <legend className="label mb-2">Check against the law of</legend>
        {options.map(([code, name]) => (
          <label key={code} className="flex items-center gap-2">
            <input className="size-5 accent-ink" type="checkbox" name="j" value={code} defaultChecked={!checked || checked.includes(code)} /> {name}
          </label>
        ))}
      </fieldset>
      <p className="m-0 min-h-[1.5em] text-[0.9375rem]" role="status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}
