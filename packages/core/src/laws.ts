import { WCAG, inConformanceTarget, type SuccessCriterion, type WcagLevel, type WcagVersion } from './wcag.js';

export type Jurisdiction = 'EU' | 'US' | 'CA';

export interface Law {
  id: string;
  name: string;
  shortName: string;
  jurisdiction: Jurisdiction;
  /** Sub-region, e.g. "Ontario". Omitted for national/EU-wide law. */
  region?: string;
  /** Who must comply, in plain words. */
  appliesTo: string;
  /** The technical standard the law points to. */
  standard: string;
  /** WCAG conformance target the standard maps to for web content. */
  wcag: { version: WcagVersion; level: WcagLevel };
  /** Criteria inside the target that the law exempts. */
  excludes?: string[];
  /** Criteria outside the target that the law adds. */
  includes?: string[];
  /** Key dates and caveats. */
  notes: string;
  source: string;
}

// Legal facts checked December 2026. Each entry cites its source; re-check before relying on it.
export const LAWS: Law[] = [
  {
    id: 'eu-eaa',
    name: 'European Accessibility Act (Directive (EU) 2019/882)',
    shortName: 'EAA',
    jurisdiction: 'EU',
    appliesTo:
      'Private businesses selling covered products and services in the EU (e-commerce, banking, e-books, transport ticketing, electronic communications). Micro-enterprises providing services are exempt.',
    standard: 'EN 301 549 V3.2.1 (harmonised standard)',
    wcag: { version: '2.1', level: 'AA' },
    notes:
      'Applies since 28 June 2025. EN 301 549 V4.1.1 (WCAG 2.2 AA) was published September 2026; it gives presumption of conformity once cited in the Official Journal (expected 2027).',
    source: 'https://eur-lex.europa.eu/eli/dir/2019/882/oj',
  },
  {
    id: 'eu-wad',
    name: 'Web Accessibility Directive (Directive (EU) 2016/2102)',
    shortName: 'WAD',
    jurisdiction: 'EU',
    appliesTo: 'Public sector bodies in EU member states: websites and mobile apps.',
    standard: 'EN 301 549 V3.2.1 (harmonised standard)',
    wcag: { version: '2.1', level: 'AA' },
    notes: 'In force for all public sector websites since 23 September 2020. Requires an accessibility statement.',
    source: 'https://eur-lex.europa.eu/eli/dir/2016/2102/oj',
  },
  {
    id: 'us-ada-title-ii',
    name: 'ADA Title II (28 CFR Part 35, Subpart H)',
    shortName: 'ADA Title II',
    jurisdiction: 'US',
    appliesTo: 'State and local governments, including public schools, universities and transit.',
    standard: 'WCAG 2.1 Level AA (named in the 2024 DOJ rule)',
    wcag: { version: '2.1', level: 'AA' },
    notes:
      'An April 2026 DOJ interim final rule pushed compliance dates back one year: April 2027 for entities serving 50,000+ people, April 2028 for smaller ones and special districts.',
    source: 'https://www.federalregister.gov/documents/2026/04/20/2026-07663',
  },
  {
    id: 'us-ada-title-iii',
    name: 'ADA Title III (public accommodations)',
    shortName: 'ADA Title III',
    jurisdiction: 'US',
    appliesTo: 'Private businesses open to the public (retail, hospitality, healthcare, banking, etc.).',
    standard: 'No regulatory standard; WCAG 2.1 AA is the benchmark used in DOJ settlements and court orders',
    wcag: { version: '2.1', level: 'AA' },
    notes: 'Enforced mainly through private lawsuits. Courts have held websites of businesses with physical locations to be covered.',
    source: 'https://www.ada.gov/resources/web-guidance/',
  },
  {
    id: 'us-section-508',
    name: 'Section 508 of the Rehabilitation Act (36 CFR Part 1194)',
    shortName: 'Section 508',
    jurisdiction: 'US',
    appliesTo: 'US federal agencies, and ICT they buy, build or use (affects federal contractors and vendors).',
    standard: 'Revised 508 Standards (incorporate WCAG 2.0 Level AA)',
    wcag: { version: '2.0', level: 'AA' },
    notes: 'In force since 18 January 2018.',
    source: 'https://www.access-board.gov/ict/',
  },
  {
    id: 'ca-aca',
    name: 'Accessible Canada Act and Accessible Canada Regulations (SOR/2025-255)',
    shortName: 'ACA',
    jurisdiction: 'CA',
    appliesTo:
      'Federal public sector and federally regulated private entities with 100+ employees (banks, telecom, broadcasting, transport, etc.).',
    standard: 'CAN/ASC-EN 301 549:2024',
    wcag: { version: '2.1', level: 'AA' },
    notes:
      'Web requirements apply from 5 December 2027 (federal public sector) and 5 December 2028 (private entities with 100+ employees). Newer EN 301 549 versions are also accepted.',
    source: 'https://gazette.gc.ca/rp-pr/p2/2025/2025-12-17/html/sor-dors255-eng.html',
  },
  {
    id: 'ca-on-aoda',
    name: 'Accessibility for Ontarians with Disabilities Act (O. Reg. 191/11, s. 14)',
    shortName: 'AODA',
    jurisdiction: 'CA',
    region: 'Ontario',
    appliesTo: 'Ontario public sector organizations and private or non-profit organizations with 50+ employees.',
    standard: 'WCAG 2.0 Level AA',
    wcag: { version: '2.0', level: 'AA' },
    excludes: ['1.2.4', '1.2.5'],
    notes: 'In force since 1 January 2021. Live captions (1.2.4) and prerecorded audio description (1.2.5) are exempt.',
    source: 'https://www.ontario.ca/laws/regulation/110191#BK15',
  },
  {
    id: 'ca-qc-sgqri-008',
    name: 'Québec web accessibility standard (SGQRI 008 3.0)',
    shortName: 'SGQRI 008',
    jurisdiction: 'CA',
    region: 'Québec',
    appliesTo: 'Québec public bodies (Act respecting the governance and management of information resources, s. 2).',
    standard: 'SGQRI 008 3.0 (WCAG 2.1 AA plus selected WCAG 2.2 and AAA criteria)',
    wcag: { version: '2.1', level: 'AA' },
    excludes: ['1.2.4', '1.2.5'],
    includes: ['3.2.6', '3.3.7', '2.4.11', '2.5.7', '2.5.8', '3.3.8', '2.3.2', '3.1.4', '2.5.6', '2.4.13'],
    notes: 'Effective 29 April 2024 for new content and major changes to existing content.',
    source: 'https://www.quebec.ca/gouvernement/ministere/cybersecurite-numerique/publications/standard-accessibilite-sites-web',
  },
];

/** True if failing `sc` breaches `law`. */
export function lawCovers(law: Law, sc: SuccessCriterion): boolean {
  if (law.excludes?.includes(sc.id)) return false;
  if (law.includes?.includes(sc.id)) return true;
  return inConformanceTarget(sc, law.wcag.version, law.wcag.level);
}

/** Laws breached when `scId` fails. */
export function lawsForCriterion(scId: string, laws: Law[] = LAWS): Law[] {
  const sc = WCAG[scId];
  return sc ? laws.filter((l) => lawCovers(l, sc)) : [];
}
