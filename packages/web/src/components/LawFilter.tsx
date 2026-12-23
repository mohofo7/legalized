'use client';
import { useState } from 'react';

/** Needs JS, so it is hidden without it. */
export const LawSelect = ({ laws, value, onChange, children }: { laws: [string, string][]; value: string; onChange: (law: string) => void; children: React.ReactNode }) => (
  <div className="js-only mb-4 flex flex-wrap items-center gap-x-3 gap-y-1">
    <label htmlFor="law-filter" className="text-[0.9375rem] font-bold">
      Show issues for
    </label>
    <select id="law-filter" className="min-w-0 max-w-full border-2 border-ink bg-white px-2 py-1.5 text-[0.9375rem]" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">All laws</option>
      {laws.map(([id, name]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
    <p className="m-0 text-[0.9375rem]" role="status" aria-live="polite">
      {children}
    </p>
  </div>
);

/**
 * Narrow the issue list to one law. Without JS every issue shows.
 * Items come pre-rendered from the server with the law ids they breach.
 */
export function LawFilter({ laws, items }: { laws: [string, string][]; items: { laws: string[]; node: React.ReactNode }[] }) {
  const [law, setLaw] = useState('');
  const shown = items.filter((i) => !law || i.laws.includes(law));
  return (
    <>
      <LawSelect laws={laws} value={law} onChange={setLaw}>
        {law ? `${shown.length} of ${items.length} issues breach ${laws.find(([id]) => id === law)?.[1]}` : ''}
      </LawSelect>
      <ol className="m-0 list-none border-t-2 border-ink p-0">{shown.map((i) => i.node)}</ol>
    </>
  );
}
