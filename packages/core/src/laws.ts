import { WCAG, inConformanceTarget, type SuccessCriterion, type WcagLevel, type WcagVersion } from './wcag.js';

export type Jurisdiction = 'EU' | 'US' | 'CA' | 'UK' | 'AU' | 'NO' | 'CH' | 'JP';

/** Display names, in display order. */
export const JURISDICTIONS: Record<Jurisdiction, string> = {
  EU: 'European Union',
  US: 'United States',
  CA: 'Canada',
  UK: 'United Kingdom',
  AU: 'Australia',
  NO: 'Norway',
  CH: 'Switzerland',
  JP: 'Japan',
};

export const JURISDICTION_CODES = Object.keys(JURISDICTIONS) as Jurisdiction[];

/** A published standard that will replace the one a law points to today. */
export interface NextStandard {
  standard: string;
  wcag: { version: WcagVersion; level: WcagLevel };
  /** Web requirements it adds that are not WCAG criteria. */
  adds?: { id: string; title: string; url: string }[];
  /** Legal status and expected date, in plain words. */
  status: string;
  source: string;
}

export interface Law {
  id: string;
  name: string;
  shortName: string;
  jurisdiction: Jurisdiction;
  /** Sub-region, e.g. "Ontario" or "California". Omitted for national/EU-wide law. */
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
  /** The standard that will replace today's, once it takes legal effect. */
  next?: NextStandard;
  /** Key dates and caveats. */
  notes: string;
  source: string;
}

const EN_301_549_PDF = 'https://www.etsi.org/deliver/etsi_en/301500_301599/301549/04.01.01_60/en_301549v040101p.pdf';

// When the Official Journal cites it: make this the current standard of both EU laws and delete it.
const EN_301_549_V4: NextStandard = {
  standard: 'EN 301 549 V4.1.1',
  wcag: { version: '2.2', level: 'AA' },
  adds: [{ id: '9.7', title: 'User preferences for web pages', url: EN_301_549_PDF }],
  status:
    'Published in September 2026, not required yet. It takes legal effect once the Official Journal of the EU cites it, expected around 22 January 2027. That date is not confirmed (checked 22 December 2026).',
  source: EN_301_549_PDF,
};

// Legal facts checked December 2026. Each entry cites its source; re-check before relying on it.
export const LAWS: Law[] = [
  {
    id: 'eu-eaa',
    name: 'European Accessibility Act (Directive (EU) 2019/882)',
    shortName: 'EAA',
    jurisdiction: 'EU',
    appliesTo:
      'Private businesses selling covered products and services in the EU (e-commerce, banking, e-books, transport ticketing, electronic communications). Micro-enterprises providing services are exempt.',
    standard: 'EN 301 549 V3.2.1 (the usual benchmark; no standard is cited in the Official Journal for this act yet)',
    wcag: { version: '2.1', level: 'AA' },
    next: EN_301_549_V4,
    notes:
      'Applies since 28 June 2025. EN 301 549 V4.1.1 (WCAG 2.2 AA) was published September 2026; it gives presumption of conformity once cited in the Official Journal (expected early 2027).',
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
    next: EN_301_549_V4,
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
  {
    id: 'us-ca-unruh',
    name: 'California Unruh Civil Rights Act (Civil Code §§ 51, 52)',
    shortName: 'Unruh Act',
    jurisdiction: 'US',
    region: 'California',
    appliesTo: 'Business establishments serving people in California, including online businesses.',
    standard: 'No regulatory standard; any ADA violation is also an Unruh violation (§ 51(f)), so WCAG 2.1 AA is the benchmark',
    wcag: { version: '2.1', level: 'AA' },
    notes:
      'Statutory damages of at least $4,000 per violation plus attorney fees (§ 52(a)). For website-only businesses, Martinez v. Cohen (2023) requires intentional discrimination unless the claim rests on an ADA violation.',
    source: 'https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=51',
  },
  {
    id: 'us-ca-gov-11546-7',
    name: 'California Government Code § 11546.7 (AB 434)',
    shortName: 'CA Gov. Code 11546.7',
    jurisdiction: 'US',
    region: 'California',
    appliesTo: 'California state agencies and state entities: their public websites.',
    standard: 'WCAG 2.0 Level AA or a later version (Gov. Code §§ 7405, 11135 also apply Section 508)',
    wcag: { version: '2.0', level: 'AA' },
    notes:
      'In force since 1 July 2019. The agency director and CIO must certify compliance every two years and post the certification on the home page.',
    source: 'https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=GOV&sectionNum=11546.7',
  },
  {
    id: 'us-co-hb21-1110',
    name: 'Colorado HB21-1110 (C.R.S. 24-85-101 to 104, 24-34-802) and OIT accessibility rules',
    shortName: 'HB21-1110',
    jurisdiction: 'US',
    region: 'Colorado',
    appliesTo: 'Colorado state agencies and local governments (counties, cities, school districts, special districts).',
    standard: 'Colorado OIT Rules (8 CCR 1501-11): WCAG 2.1 Level AA',
    wcag: { version: '2.1', level: 'AA' },
    notes:
      'Compliance was due 1 July 2024; HB24-1454 gave good-faith immunity until 1 July 2025. Enforced in court: injunctive relief and $3,500 per violation or actual damages. Rules amended May 2025.',
    source: 'https://oit.colorado.gov/accessibility-law',
  },
  {
    id: 'uk-psbar',
    name: 'Public Sector Bodies (Websites and Mobile Applications) (No. 2) Accessibility Regulations 2018',
    shortName: 'PSBAR',
    jurisdiction: 'UK',
    appliesTo:
      'UK public sector bodies: central and local government, NHS, universities, and charities that are mostly publicly funded. Schools and nurseries are partly exempt; public service broadcasters are exempt.',
    standard: 'WCAG 2.2 Level AA (GDS guidance; the regulations cite EN 301 549)',
    wcag: { version: '2.2', level: 'AA' },
    notes:
      'In force since 23 September 2018; all websites since 23 September 2020. GDS monitors against WCAG 2.2 AA since October 2024. An accessibility statement is required. Enforced by the EHRC (Great Britain) and ECNI (Northern Ireland).',
    source: 'https://www.gov.uk/guidance/accessibility-requirements-for-public-sector-websites-and-apps',
  },
  {
    id: 'uk-equality-act',
    name: 'Equality Act 2010 (ss. 20, 29: reasonable adjustments for service providers)',
    shortName: 'Equality Act',
    jurisdiction: 'UK',
    appliesTo:
      'Anyone providing services to the public in Great Britain, including private businesses and charities. Northern Ireland uses the Disability Discrimination Act 1995.',
    standard: 'No technical standard; WCAG 2.2 AA (the UK public sector standard) is the usual benchmark',
    wcag: { version: '2.2', level: 'AA' },
    notes:
      'The duty to make reasonable adjustments is anticipatory: providers must remove barriers before a disabled person meets them. Claims go to the county court (sheriff court in Scotland).',
    source: 'https://www.legislation.gov.uk/ukpga/2010/15/section/29',
  },
  {
    id: 'au-dda',
    name: 'Disability Discrimination Act 1992 (Cth), s. 24',
    shortName: 'DDA',
    jurisdiction: 'AU',
    appliesTo: 'Anyone providing goods, services or facilities in Australia, public or private.',
    standard: 'AHRC Guidelines on equal access to digital goods and services (2025): WCAG 2.2 Level AA',
    wcag: { version: '2.2', level: 'AA' },
    notes:
      'Complaints go to the Australian Human Rights Commission, then the Federal Court (Maguire v SOCOG, 2000). Australian Government agencies must also meet the Digital Inclusion Standard (Digital Experience Policy, from 1 January 2025).',
    source: 'https://humanrights.gov.au/our-work/disability-rights/publications/guidelines-equal-access-digital-goods-and-services',
  },
  {
    id: 'no-ikt-public',
    name: 'Equality and Anti-Discrimination Act s. 18 and Regulation on universal design of ICT (FOR-2013-06-21-732), public sector',
    shortName: 'UU (public)',
    jurisdiction: 'NO',
    appliesTo: 'Norwegian public sector bodies: websites and apps.',
    standard: 'WCAG 2.1 Level AA, 47 of 50 criteria (Web Accessibility Directive as adopted in Norway)',
    wcag: { version: '2.1', level: 'AA' },
    excludes: ['1.2.3', '1.2.4', '1.2.5'],
    notes:
      'WCAG 2.1 criteria apply since 1 February 2023, when an accessibility statement also became mandatory. Supervised by Uutilsynet, which can order fixes and impose daily fines.',
    source: 'https://lovdata.no/dokument/SF/forskrift/2013-06-21-732',
  },
  {
    id: 'no-ikt-private',
    name: 'Equality and Anti-Discrimination Act s. 18 and Regulation on universal design of ICT (FOR-2013-06-21-732), private sector',
    shortName: 'UU (private)',
    jurisdiction: 'NO',
    appliesTo: 'Private businesses and organisations in Norway whose websites or self-service machines are aimed at the general public.',
    standard: 'WCAG 2.0 Level AA, 35 of 38 criteria',
    wcag: { version: '2.0', level: 'AA' },
    excludes: ['1.2.3', '1.2.4', '1.2.5'],
    notes:
      'In force since 2014 for new and 2021 for existing solutions. Prerecorded audio description and live captions are exempt. Supervised by Uutilsynet, which can impose daily fines.',
    source: 'https://www.uutilsynet.no/english/regulations/278',
  },
  {
    id: 'ch-behig',
    name: 'Disability Discrimination Act (BehiG, SR 151.3) art. 14 and Ordinance (BehiV) art. 10',
    shortName: 'BehiG',
    jurisdiction: 'CH',
    appliesTo:
      'The Swiss federal administration: its websites, apps and online services. Cantons have their own rules; private service providers are only barred from discriminating (art. 6) with no web standard.',
    standard: 'eCH-0059 Accessibility Standard v3 (WCAG 2.1 Level AA)',
    wcag: { version: '2.1', level: 'AA' },
    notes: 'The Federal Act on Electronic Means for Official Tasks (EMBAG, art. 3(4), 2024) also requires accessible federal services.',
    source: 'https://www.fedlex.admin.ch/eli/cc/2003/667/en',
  },
  {
    id: 'jp-jis-public',
    name: 'JIS X 8341-3:2016 under the MIC Guidelines for public websites (Minna no Kōkyō Site Unyō Guideline, 2024)',
    shortName: 'JIS X 8341-3',
    jurisdiction: 'JP',
    appliesTo: 'National ministries, local governments and other public bodies in Japan.',
    standard: 'JIS X 8341-3:2016 Level AA (identical to WCAG 2.0 / ISO/IEC 40500:2012)',
    wcag: { version: '2.0', level: 'AA' },
    notes:
      'Since 1 April 2024 the Act for Eliminating Discrimination against Persons with Disabilities also makes reasonable accommodation mandatory for private businesses, but web accessibility itself is only a duty to make efforts. A JIS revision identical to WCAG 2.2 (ISO/IEC 40500:2025) is in drafting; promulgation is expected by March 2027.',
    source: 'https://www.soumu.go.jp/main_sosiki/joho_tsusin/b_free/guideline.html',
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
