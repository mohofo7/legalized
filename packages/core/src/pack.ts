import { LAWS } from './laws.js';
import type { Issue, Report } from './report.js';
import { WCAG } from './wcag.js';

// Pure: runs in Node and in the browser.

/** Who the documents are for. Each has its own statement format. */
export type PackKind = 'eaa' | 'wad' | 'psbar' | 'general';

export const PACK_KINDS: Record<PackKind, { label: string; /** The law whose failures count. Absent: every selected law. */ law?: string; about: string }> = {
  eaa: {
    label: 'EU online shops, services (EAA)',
    law: 'eu-eaa',
    about:
      'The European Accessibility Act asks for public information on how your service meets the rules, and for a report to the regulator of each EU country you sell in when it does not. Service businesses with fewer than 10 staff and at most €2 million turnover or balance sheet total are exempt.',
  },
  wad: {
    label: 'EU public sector (WAD)',
    law: 'eu-wad',
    about: 'Follows the EU model statement, Implementing Decision (EU) 2018/1523. Your country may ask for more, or have its own form.',
  },
  psbar: {
    label: 'UK public sector (PSBAR)',
    law: 'uk-psbar',
    about: 'Follows the GOV.UK model accessibility statement.',
  },
  general: {
    label: 'Other countries, voluntary',
    about:
      'A general statement. The ADA does not require one. It does not replace the accessibility plans and progress reports of the Accessible Canada Act, or Ontario’s compliance report.',
  },
};

/** One piece of a document. "note" is an instruction to the owner, not part of the published text. */
export type Block = { note: string } | { h: 1 | 2; text: string } | { p: string } | { list: string[] } | { table: string[][] };

export interface PackDetails {
  /** Name of the business or public body. */
  organization?: string;
  /** Email, phone or address people can use to report a barrier. */
  contact?: string;
  /** Date by which everything should be fixed. */
  fixBy?: string;
}

export interface Pack {
  /** For the public: goes on the website. */
  statement: Block[];
  /** For the regulator and your own team: what is inaccessible, how serious it is and when it will be fixed. */
  plan: Block[];
}

const todo = (what: string) => `[TO CONFIRM: ${what}]`;
const BLANK: Record<keyof PackDetails, string> = {
  organization: todo('organization name'),
  contact: todo('email, phone or contact form'),
  fixBy: todo('date when everything is fixed'),
};

/** What a visitor runs into when a criterion fails, in plain words. Every criterion that axe-core and the keyboard test cover at A and AA is here. */
const BARRIERS: Record<string, string> = {
  '1.1.1': 'Some images or icons have no text description, so people who use a screen reader do not know what they show.',
  '1.2.1': 'Some audio has no transcript, so deaf people cannot follow it.',
  '1.2.2': 'Some videos have no captions, so deaf people cannot follow them.',
  '1.3.1': 'Some lists, tables or page sections are not marked up as such, so a screen reader cannot convey how the content is organized.',
  '1.3.4': 'Some pages work in only one screen orientation, which is a barrier for people who cannot turn their device.',
  '1.3.5': 'Some form fields do not tell the browser what they are for, so they cannot be filled in automatically.',
  '1.4.1': 'Some links are recognizable only by their color, so people who do not see that color can miss them.',
  '1.4.2': 'Some audio plays by itself and cannot be stopped easily, which drowns out screen readers.',
  '1.4.3': 'Some text has too little contrast with its background, so people with low vision may not be able to read it.',
  '1.4.4': 'Some pages block zooming, so people with low vision cannot enlarge the text.',
  '1.4.12': 'Some text spacing cannot be changed, which makes reading harder for people with dyslexia or low vision.',
  '2.1.1': 'Some content cannot be reached or operated with a keyboard.',
  '2.1.2': 'In some places keyboard focus gets stuck, so people who use a keyboard cannot reach the rest of the page.',
  '2.2.1': 'Some pages reload or move on by themselves, so people who need more time can lose their place.',
  '2.2.2': 'Some content moves or blinks and cannot be paused, which makes the page hard to use for people with attention difficulties.',
  '2.4.1': 'Some pages have no way to skip repeated content, so keyboard users must step through it on every page.',
  '2.4.2': 'Some pages have no clear title, so people who use a screen reader cannot tell which page they are on.',
  '2.4.4': 'Some links do not say where they go when read out by a screen reader.',
  '2.4.7': 'Some buttons, links or fields do not show when they have keyboard focus, so people who use a keyboard cannot see where they are.',
  '2.5.3': 'Some buttons or links have a different name in the code than on the screen, so people who use voice control cannot activate them by name.',
  '2.5.8': 'Some buttons or links are too small or too close together, so people with limited dexterity may press the wrong one.',
  '3.1.1': 'Some pages do not state their language, so a screen reader may read them with the wrong pronunciation.',
  '3.1.2': 'Some passages in another language are not marked as such, so a screen reader may mispronounce them.',
  '3.3.2': 'Some form fields have missing or confusing labels, so it is unclear what to fill in.',
  '4.1.1': 'Some pages contain code errors that can confuse assistive technology.',
  '4.1.2': 'Some buttons, links, form fields or other controls do not tell a screen reader what they are or what they do.',
};

const IMPACTS = [
  ['critical', 'Makes it impossible for people with disabilities to use the service'],
  ['serious', 'Makes the service partly impossible to use'],
  ['moderate', 'Makes the service difficult, but not impossible, to use'],
  ['minor', 'People can easily work around it'],
] as const;

const date = (iso: string) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(iso));
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * Drafts the documents a law asks for from a scan. The text is a draft: everything a scan cannot know
 * stays a "[TO CONFIRM: …]" blank, and it never claims full compliance.
 */
export function regulatorPack(r: Report, kind: PackKind): Pack {
  const { law: lawId, about } = PACK_KINDS[kind];
  // "general" goes by the strictest standard among the selected laws.
  const law = LAWS.filter((l) => (lawId ? l.id === lawId : r.laws.some((x) => x.id === l.id))).sort((a, b) => b.wcag.version.localeCompare(a.wcag.version))[0];
  if (!law || !r.laws.some((l) => l.id === law.id)) throw new Error(`This report does not cover the law for "${kind}". Scan again with its jurisdiction.`);
  const breaches = <T extends Issue>(list: T[]) => list.filter((v) => (lawId ? v.laws.some((l) => l.id === lawId) : v.laws.length > 0));
  const issues = breaches(r.violations);
  const alerts = breaches(r.alerts);

  const site = /^https?:/.test(r.url) ? new URL(r.url).origin : todo('website address');
  const pages = r.site?.pages.length ?? 1;
  const day = date(r.scannedAt);
  const wcag = `WCAG ${law.wcag.version} Level ${law.wcag.level}`;
  const en = kind === 'general' ? undefined : /EN 301 549 V[\d.]+/.exec(law.standard)?.[0];
  const standard = en ? `${en} (${wcag})` : wcag;
  const method = `an automated scan of ${count(pages, 'page')} on ${day}, made with legalized and axe-core ${r.engine.version}`;
  const limits = 'An automated scan finds only part of all barriers.';
  const manual = todo('describe any testing by hand or with assistive technology, or delete');

  const where = (v: Issue) => {
    const urls = r.site ? [...new Set(v.elements.flatMap((e) => e.pages ?? []))] : [r.url];
    return urls.length > 5 ? `${count(urls.length, 'page')}, including ${urls.slice(0, 3).join(', ')}` : urls.join(', ');
  };

  const covered = r.laws.filter((l) => !lawId || l.id === lawId);
  const criteria = [...new Set(covered.flatMap((l) => l.failingCriteria))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map((id) => WCAG[id]!);

  const status: Block = issues.length
    ? { p: `${site} is partially compliant with ${standard}, due to the non-compliances listed below. ${todo('write "not compliant" if most requirements are not met')}` }
    : { p: `${site} is ${todo('fully, partially or not')} compliant with ${standard}. ${todo('the scan found no failures, but only a full check, including by hand, can support "fully compliant"')}` };

  const heading = (text: string): Block => ({ h: 2, text });
  const barriers: Block[] = [
    heading('Non-accessible content'),
    ...(criteria.length
      ? [
          { p: `The content listed below is not accessible because it does not comply with ${kind === 'psbar' ? 'the accessibility regulations' : standard}:` },
          { list: criteria.map((c) => `${BARRIERS[c.id] ?? `Some content does not meet the requirement “${c.title}”.`} (WCAG ${c.id} ${c.title})`) },
          { p: `We plan to fix these problems by ${BLANK.fixBy}.` },
        ]
      : [{ p: todo('list any barriers you know of. The scan found none.') }]),
    { p: todo('list content you leave out because of a disproportionate burden or because the law does not cover it, with the reason, or delete') },
  ];

  const prepared: Block[] = [
    heading(kind === 'eaa' ? 'How we checked' : 'Preparation of this accessibility statement'),
    { p: `This statement was prepared on ${day}. It is based on ${method}. ${limits} ${manual}` },
    { p: `The statement was last reviewed on ${day}.` },
  ];
  const feedback: Block[] = [
    heading('Feedback and contact information'),
    { p: `Have you found a barrier, or do you need information in another format? Contact ${BLANK.organization}: ${BLANK.contact}. We aim to reply within ${todo('number of working days')}.` },
  ];

  const enforcement: Record<PackKind, string> = {
    eaa: `If you are not satisfied with our answer, you can contact the authority that supervises accessibility in your country: ${todo('name and link of the authority in each EU country you sell in')}`,
    wad: `If you are not satisfied with our answer, you can use the enforcement procedure: ${todo('name, link and contact details of the enforcement body in your country')}`,
    psbar:
      'The Equality and Human Rights Commission (EHRC) is responsible for enforcing the Public Sector Bodies (Websites and Mobile Applications) (No. 2) Accessibility Regulations 2018 (the ‘accessibility regulations’). If you’re not happy with how we respond to your complaint, contact the Equality Advisory and Support Service (EASS): https://www.equalityadvisoryservice.com/ ' +
      todo('in Northern Ireland, name the Equality Commission for Northern Ireland instead of the EHRC and EASS'),
    general: `If you are not satisfied with our answer: ${todo('where people can complain in your country, or delete this section')}`,
  };
  const act: Record<PackKind, string> = {
    eaa: `${todo('the national law that applies the European Accessibility Act')} and Directive (EU) 2019/882`,
    wad: `${todo('the national law that applies the Web Accessibility Directive')} and Directive (EU) 2016/2102`,
    psbar: 'the Public Sector Bodies (Websites and Mobile Applications) (No. 2) Accessibility Regulations 2018',
    general: wcag,
  };

  const statement: Block[] = [
    { note: `Draft, not legal advice. ${about} Complete every [TO CONFIRM] and delete this note before you publish.` },
    ...(kind === 'eaa'
      ? [{ note: 'Publish it in your general terms and conditions or an equivalent document that is easy to find. It must be accessible, and also be available in spoken form, for example as an audio recording.' }]
      : []),
    { h: 1, text: kind === 'eaa' ? 'Accessibility of our service' : 'Accessibility statement' },
    { p: `${BLANK.organization} is committed to making its website accessible, in accordance with ${act[kind]}.` },
    { p: `This accessibility statement applies to ${site}.` },
    // Annex V, point 1 (a) and (b).
    ...(kind === 'eaa'
      ? [
          heading('Our service'),
          { p: todo('describe in a few sentences what the service is and what people can do with it') },
          { p: todo('explain how it works step by step, such as searching, ordering, paying and getting help, and how it works with assistive technology') },
        ]
      : []),
    heading('Compliance status'),
    status,
    ...barriers,
    ...prepared,
    ...feedback,
    heading('Enforcement procedure'),
    { p: enforcement[kind] },
  ];

  const byLevel = IMPACTS.map(([level, meaning]) => [level, meaning, String(issues.filter((v) => v.impact === level).length)]);
  const unrated = issues.filter((v) => !v.impact).length;
  const plan: Block[] = [
    { note: `Draft, not legal advice. Complete every [TO CONFIRM] and delete the notes before you send it.` },
    ...(kind === 'eaa'
      ? [
          {
            note: 'When your service does not meet the rules, the Act says to inform the authority of each EU country you offer it in immediately. The Dutch regulator ACM sets a term: one week for critical and serious problems, unless you fix them within that week, and one month for the others. ACM takes reports through its own form: https://www.acm.nl/en/accessibility/accessibility-e-commerce-services-and-electronic-communications-services',
          },
        ]
      : []),
    ...(issues.length
      ? [{ note: 'The impact levels are general ratings for each kind of problem. Raise a level when the problem blocks a key step, such as paying, and lower it when it does not get in the way.' }]
      : []),
    { h: 1, text: 'Accessibility problems and repair plan' },
    {
      table: [
        ['Subject', 'Details'],
        ['Organization', BLANK.organization],
        ['Contact', BLANK.contact],
        ['Service', site],
        ['Standard', standard],
        ['Tested', `${day}: ${count(pages, 'page')}`],
        ['Expected to be fully accessible', issues.length ? BLANK.fixBy : todo('date, or "now" if a full check found no problems')],
      ],
    },
    heading('Problems by impact'),
    { table: [['Impact', 'Meaning', 'Problems'], ...byLevel, ...(unrated ? [[todo('impact'), 'Not rated by the scan', String(unrated)]] : [])] },
    heading('Problems and repairs'),
    ...(issues.length
      ? [
          {
            table: [
              ['No.', 'Problem', 'Where', 'Impact', 'Requirement', 'Repair', 'Fixed by'],
              ...issues.map((v, i) => [
                String(i + 1),
                `${v.title} (${count(v.elements.length, 'element')})`,
                where(v),
                v.impact ?? todo('impact'),
                v.wcag.map((c) => `WCAG ${c.id}`).join(', '),
                v.fix,
                BLANK.fixBy,
              ]),
            ],
          },
        ]
      : [{ p: 'The automated scan found no failures. Add the problems you found by hand.' }]),
    ...(alerts.length
      ? [
          heading('Still to check by hand'),
          { note: 'These are not proven problems. Check each one, move the real ones to the table above with an impact and a repair, and delete this section before you send the document.' },
          { list: alerts.map((a) => `${a.title} (${count(a.elements.length, 'element')}): ${a.verify}`) },
        ]
      : []),
    heading('Exceptions'),
    { p: todo('if you rely on a disproportionate burden or a fundamental alteration, name the content and keep your written assessment ready, or delete this section') },
    heading('How we checked'),
    { p: `This document is based on ${method}. ${limits} ${manual}` },
    ...(r.site?.skipped.length ? [{ p: 'These pages could not be tested:' }, { list: r.site.skipped.map((s) => `${s.url} (${s.reason})`) }] : []),
  ];
  return { statement, plan };
}

/** Fill in what the owner knows. Empty details stay "[TO CONFIRM: …]" blanks. */
export function fillBlocks(blocks: Block[], details: PackDetails): Block[] {
  const fill = (s: string) => (Object.keys(BLANK) as (keyof PackDetails)[]).reduce((t, k) => t.replaceAll(BLANK[k], () => details[k]?.trim() || BLANK[k]), s);
  return blocks.map((b) => {
    if ('p' in b) return { p: fill(b.p) };
    if ('list' in b) return { list: b.list.map(fill) };
    if ('table' in b) return { table: b.table.map((row) => row.map(fill)) };
    return b;
  });
}

/** Split text into plain parts, web addresses and blanks, for display. */
export function textParts(s: string): { text: string; type: 'text' | 'link' | 'blank' }[] {
  return s
    .split(/(\[TO CONFIRM[^\]]*\]|https?:\/\/[^\s<>"]*[^\s<>".,;:)])/)
    .filter(Boolean)
    .map((text) => ({ text, type: text.startsWith('[TO CONFIRM') ? 'blank' : /^https?:\/\//.test(text) ? 'link' : 'text' }));
}

export function blocksToMarkdown(blocks: Block[]): string {
  // Rule titles and page data can hold HTML such as "<html>", which Markdown would swallow.
  const esc = (s: string) => s.replace(/[<\\]/g, '\\$&');
  const cell = (s: string) => esc(s).replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
  return (
    blocks
      .map((b) => {
        if ('note' in b) return `> **Note:** ${esc(b.note)}`;
        if ('h' in b) return `${'#'.repeat(b.h)} ${esc(b.text)}`;
        if ('p' in b) return esc(b.p);
        if ('list' in b) return b.list.map((i) => `- ${esc(i)}`).join('\n');
        const [head = [], ...rows] = b.table;
        return [head, head.map(() => '---'), ...rows].map((row) => `| ${row.map(cell).join(' | ')} |`).join('\n');
      })
      .join('\n\n') + '\n'
  );
}

/** A complete, accessible HTML page. Opens in a browser and in Word. */
export function blocksToHtml(blocks: Block[]): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const inline = (s: string) =>
    textParts(s)
      .map(({ text, type }) => (type === 'blank' ? `<mark>${esc(text)}</mark>` : type === 'link' ? `<a href="${esc(text)}">${esc(text)}</a>` : esc(text)))
      .join('');
  const body = blocks.map((b) => {
    if ('note' in b) return `<p class="note"><strong>Note:</strong> ${inline(b.note)}</p>`;
    if ('h' in b) return `<h${b.h}>${inline(b.text)}</h${b.h}>`;
    if ('p' in b) return `<p>${inline(b.p)}</p>`;
    if ('list' in b) return `<ul>\n${b.list.map((i) => `<li>${inline(i)}</li>`).join('\n')}\n</ul>`;
    const [head = [], ...rows] = b.table;
    return `<table>\n<thead><tr>${head.map((c) => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead>\n<tbody>\n${rows
      .map((row) => `<tr>${row.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`)
      .join('\n')}\n</tbody>\n</table>`;
  });
  const title = blocks.find((b): b is { h: 1; text: string } => 'h' in b && b.h === 1)?.text ?? '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
body { max-width: 60rem; margin: 2rem auto; padding: 0 1rem; font: 1rem/1.5 sans-serif; color: #111; background: #fff; overflow-wrap: anywhere; }
table { width: 100%; border-collapse: collapse; }
th, td { border: 1px solid #555; padding: 0.4rem; text-align: left; vertical-align: top; }
mark { background: #ffe28a; color: #111; }
.note { border: 2px dashed #555; padding: 0.75rem; }
</style>
</head>
<body>
<main>
${body.join('\n')}
</main>
</body>
</html>
`;
}
