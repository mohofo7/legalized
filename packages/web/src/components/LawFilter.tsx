'use client';
import { useEffect, useState } from 'react';

/**
 * Narrow the issue list to one law. The select only appears with JS; without it every issue shows.
 * Items come pre-rendered from the server with the law ids they breach.
 */
export function LawFilter({ laws, items }: { laws: [string, string][]; items: { laws: string[]; node: React.ReactNode }[] }) {
  const [law, setLaw] = useState('');
  const [js, setJs] = useState(false);
  useEffect(() => setJs(true), []);
  const shown = items.filter((i) => !law || i.laws.includes(law));
  return (
    <>
      {js && (
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <label htmlFor="law-filter" className="label">
          Show issues for
        </label>
        <select id="law-filter" className="border-2 border-ink bg-white px-3 py-2" value={law} onChange={(e) => setLaw(e.target.value)}>
          <option value="">All laws</option>
          {laws.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <p className="m-0 text-[0.9375rem]" role="status" aria-live="polite">
          {law ? `${shown.length} of ${items.length} issues breach ${laws.find(([id]) => id === law)?.[1]}` : ''}
        </p>
      </div>
      )}
      <ol className="m-0 list-none border-t-2 border-ink p-0">{shown.map((i) => i.node)}</ol>
    </>
  );
}
