import { JURISDICTIONS, JURISDICTION_CODES, type Jurisdiction } from '@legalized/core/laws';

/** Jurisdiction choices for the scan form, in display order. */
export const jurisdictionOptions = (): [string, string][] => JURISDICTION_CODES.map((j) => [j.toLowerCase(), JURISDICTIONS[j]]);

export const toCodes = (js?: Jurisdiction[]) => js?.map((j) => j.toLowerCase());

/** Query string for /report and /api/scan. */
export function reportQuery(url: string, jurisdictions?: Jurisdiction[]): URLSearchParams {
  const qs = new URLSearchParams({ url });
  for (const j of toCodes(jurisdictions) ?? []) qs.append('j', j);
  return qs;
}
