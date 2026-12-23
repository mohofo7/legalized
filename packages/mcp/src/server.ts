import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { DEFAULT_MAX_PAGES, JURISDICTION_CODES, PACK_KINDS, blocksToMarkdown, fillBlocks, LAWS, WCAG, inConformanceTarget, lawCovers, lawsForCriterion, regulatorPack, scan, scanSite, toMarkdown, type CrawlProgress, type Jurisdiction, type PackKind, type Report } from '@legalized/core';
import type { RequestHandlerExtra } from '@modelcontextprotocol/sdk/shared/protocol.js';
import type { ServerNotification, ServerRequest } from '@modelcontextprotocol/sdk/types.js';
import { chromium, type Browser } from 'playwright';
import { z } from 'zod';

const Jurisdictions = z
  .array(z.enum(JURISDICTION_CODES as [Jurisdiction, ...Jurisdiction[]]))
  .optional()
  .describe(`Limit to these jurisdictions. Omit for all (${JURISDICTION_CODES.join(', ')}). US includes California and Colorado state laws.`);
const Format = z
  .enum(['markdown', 'json'])
  .optional()
  .describe('markdown (default): compact report to read and act on. json: the full structured report.');

let browser: Promise<Browser> | undefined;
function getBrowser(): Promise<Browser> {
  browser ??= chromium.launch({ executablePath: process.env.LEGALIZED_CHROMIUM }).catch((e: Error) => {
    browser = undefined;
    throw new Error(
      `Could not start Chromium (${e.message.split('\n')[0]}). Run "npx playwright install chromium" or set LEGALIZED_CHROMIUM to a Chrome/Chromium binary.`,
    );
  });
  return browser;
}
export async function closeBrowser(): Promise<void> {
  if (browser) await (await browser).close().catch(() => {});
  browser = undefined;
}

function result(report: Report, format: 'markdown' | 'json' = 'markdown') {
  const summary = {
    url: report.url,
    lawsBreached: report.laws.filter((l) => l.status === 'fail').map((l) => l.shortName),
    legalIssues: report.violations.filter((v) => !v.bestPractice).length,
    failingElements: report.violations.filter((v) => !v.bestPractice).reduce((n, v) => n + v.elements.length, 0),
    alerts: report.summary.alerts,
    ...(report.site && { pagesScanned: report.site.pages.length, pagesFound: report.site.found, pagesNotTested: report.site.skipped.length }),
  };
  return {
    content: [{ type: 'text' as const, text: format === 'json' ? JSON.stringify(report, null, 2) : toMarkdown(report) }],
    structuredContent: summary,
  };
}

const fail = (e: unknown) => ({ content: [{ type: 'text' as const, text: `Scan failed: ${(e as Error).message}` }], isError: true });

/** Clients that ask for progress also use it to keep a long call from timing out. */
const reportProgress =
  ({ _meta, sendNotification }: RequestHandlerExtra<ServerRequest, ServerNotification>) =>
  (p: CrawlProgress) => {
    const progressToken = _meta?.progressToken;
    if (progressToken !== undefined)
      sendNotification({ method: 'notifications/progress', params: { progressToken, progress: p.scanned, total: p.planned, message: p.url } }).catch(() => {});
  };

export function createServer(): McpServer {
  const server = new McpServer({ name: 'legalized', version: '0.4.0' });
  const summarySchema = {
    url: z.string(),
    lawsBreached: z.array(z.string()),
    legalIssues: z.number(),
    failingElements: z.number(),
    alerts: z.number().describe('Items to check by hand: likely barriers no tool can decide. Listed with how to verify in the report.'),
  };

  server.registerTool(
    'scan_url',
    {
      title: 'Scan a web page for accessibility law breaches',
      description:
        'Load a URL in headless Chromium, run axe-core WCAG 2.2 checks, press Tab through the page to find controls the keyboard cannot reach, keyboard traps and invisible focus, and report which accessibility laws each failure breaches in the EU, US (federal, California, Colorado), Canada, UK, Australia, Norway, Switzerland and Japan, with the failing elements and how to fix each, plus alerts: likely barriers a person must check by hand, with how to verify them. For EU laws it also says how ready the page is for the coming standard, EN 301 549 V4.1.1 (WCAG 2.2). Works with localhost dev servers. Automated checks find only part of all barriers.',
      inputSchema: { url: z.string().describe('http(s) URL, e.g. http://localhost:3000/checkout'), jurisdictions: Jurisdictions, format: Format },
      outputSchema: summarySchema,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ url, jurisdictions, format }) => {
      try {
        const u = /^https?:\/\//i.test(url) ? url : `https://${url}`;
        return result(await scan({ url: u, jurisdictions: jurisdictions as Jurisdiction[] | undefined, browser: await getBrowser() }), format);
      } catch (e) {
        return fail(e);
      }
    },
  );

  server.registerTool(
    'scan_site',
    {
      title: 'Scan a whole website for accessibility law breaches',
      description:
        'Find a site\'s pages from its links and sitemap, run the same checks as scan_url on each, and return one merged report: an element that is identical on many pages, such as a shared header, counts once and lists its pages. Takes several seconds per page. Covers one host, not its subdomains or pages behind a login.',
      inputSchema: {
        url: z.string().describe('http(s) URL of the site, e.g. http://localhost:3000'),
        max_pages: z.number().int().min(1).max(200).optional().describe(`Most pages to scan. Default ${DEFAULT_MAX_PAGES}. On larger sites pages are spread over different sections.`),
        jurisdictions: Jurisdictions,
        format: Format,
      },
      outputSchema: { ...summarySchema, pagesScanned: z.number(), pagesFound: z.number(), pagesNotTested: z.number() },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ url, max_pages, jurisdictions, format }, extra) => {
      try {
        return result(
          await scanSite({
            url: /^https?:\/\//i.test(url) ? url : `https://${url}`,
            maxPages: max_pages,
            jurisdictions: jurisdictions as Jurisdiction[] | undefined,
            browser: await getBrowser(),
            signal: extra.signal,
            onProgress: reportProgress(extra),
          }),
          format,
        );
      } catch (e) {
        return fail(e);
      }
    },
  );

  server.registerTool(
    'regulator_pack',
    {
      title: 'Draft the accessibility statement and repair plan for a website',
      description:
        'Scan a site and draft two Markdown documents from the result: an accessibility statement to publish, and a list of problems with their impact and a repair plan, for the regulator. Everything a scan cannot know is a "[TO CONFIRM: ...]" blank: ask the user, never invent it. The drafts never claim full compliance. Not legal advice.',
      inputSchema: {
        url: z.string().describe('http(s) URL of the site, e.g. https://example.com'),
        kind: z
          .enum(Object.keys(PACK_KINDS) as [PackKind, ...PackKind[]])
          .describe(Object.entries(PACK_KINDS).map(([k, v]) => `${k}: ${v.label}.`).join(' ')),
        organization: z.string().optional().describe('Name of the business or public body'),
        contact: z.string().optional().describe('Email, phone or form where people can report a barrier'),
        fix_by: z.string().optional().describe('Date when everything should be fixed, e.g. 1 March 2027. Only a date the user gave.'),
        max_pages: z.number().int().min(1).max(200).optional().describe(`Most pages to scan. Default ${DEFAULT_MAX_PAGES}.`),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ url, kind, organization, contact, fix_by, max_pages }, extra) => {
      try {
        const report = await scanSite({
          url: /^https?:\/\//i.test(url) ? url : `https://${url}`,
          maxPages: max_pages,
          browser: await getBrowser(),
          signal: extra.signal,
          onProgress: reportProgress(extra),
        });
        const { statement, plan } = regulatorPack(report, kind);
        return {
          content: [statement, plan].map((d) => ({ type: 'text' as const, text: blocksToMarkdown(fillBlocks(d, { organization, contact, fixBy: fix_by })) })),
        };
      } catch (e) {
        return fail(e);
      }
    },
  );

  server.registerTool(
    'scan_html',
    {
      title: 'Scan an HTML snippet or page for accessibility law breaches',
      description:
        'Render HTML (a full document or a component fragment) in headless Chromium and run the same checks as scan_url. Use it to check markup you are writing before it ships. Relative assets will not load.',
      inputSchema: { html: z.string().describe('HTML to render and check'), jurisdictions: Jurisdictions, format: Format },
      outputSchema: summarySchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ html, jurisdictions, format }) => {
      try {
        const doc = /<html[\s>]/i.test(html) ? html : `<!doctype html><html lang="en"><head><title>Fragment</title></head><body><main>${html}</main></body></html>`;
        return result(await scan({ html: doc, jurisdictions: jurisdictions as Jurisdiction[] | undefined, browser: await getBrowser() }), format);
      } catch (e) {
        return fail(e);
      }
    },
  );

  server.registerTool(
    'list_laws',
    {
      title: 'List the accessibility laws covered',
      description: 'Each law: who must comply, the technical standard, the WCAG version and level it requires, exemptions, key dates, the source, and the coming standard (next) if one is published.',
      inputSchema: { jurisdiction: z.enum(JURISDICTION_CODES as [Jurisdiction, ...Jurisdiction[]]).optional() },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ jurisdiction }) => ({
      content: [{ type: 'text' as const, text: JSON.stringify(LAWS.filter((l) => !jurisdiction || l.jurisdiction === jurisdiction), null, 2) }],
    }),
  );

  server.registerTool(
    'explain_criterion',
    {
      title: 'Explain a WCAG success criterion and the laws that require it',
      description: 'Given a WCAG 2.x success criterion number like "1.4.3", return its title, level, WCAG version and the laws that require it.',
      inputSchema: { id: z.string().regex(/^\d\.\d\.\d{1,2}$/).describe('Success criterion number, e.g. 2.5.8') },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ id }) => {
      const sc = WCAG[id];
      if (!sc) return { content: [{ type: 'text' as const, text: `Unknown WCAG success criterion: ${id}` }], isError: true };
      const laws = lawsForCriterion(id);
      return {
        content: [
          {
            type: 'text' as const,
            text: [
              `${sc.id} ${sc.title}: Level ${sc.level}, added in WCAG ${sc.since}${sc.removedIn ? `, removed in WCAG ${sc.removedIn}` : ''}.`,
              `Understanding document: ${sc.url}`,
              laws.length
                ? `Required by: ${laws.map((l) => `${l.shortName} (${l.region ?? l.jurisdiction})`).join(', ')}.`
                : 'No covered law requires it today.',
              ...LAWS.filter((l) => l.next && !lawCovers(l, sc) && inConformanceTarget(sc, l.next.wcag.version, l.next.wcag.level)).map(
                (l) => `Coming for ${l.shortName} with ${l.next!.standard}. ${l.next!.status}`,
              ),
            ].join('\n'),
          },
        ],
      };
    },
  );

  return server;
}
