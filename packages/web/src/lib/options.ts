import { JURISDICTIONS, JURISDICTION_CODES, type Jurisdiction } from '@legalized/core';

/** Jurisdiction choices for the scan form, in display order. */
export const jurisdictionOptions = (): [string, string][] => JURISDICTION_CODES.map((j) => [j.toLowerCase(), JURISDICTIONS[j]]);

export const toCodes = (js?: Jurisdiction[]) => js?.map((j) => j.toLowerCase());
