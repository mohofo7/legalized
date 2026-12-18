import type { AxeResults } from 'axe-core';
import { detectBlock } from '@legalized/core/blocked';
import { collectAlerts, type RawAlert } from '@legalized/core/page';
import { buildReport, type Issue, type Report } from '@legalized/core/report';
import type { OverlayItem } from './overlay.js';
import { toMarkdown } from '@legalized/core/markdown';
import { renderReport } from './render.js';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const status = $('status');
const out = $('report');
const button = $<HTMLButtonElement>('scan');

async function activeTab(): Promise<chrome.tabs.Tab> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !/^https?:|^file:/.test(tab.url ?? '')) throw new Error('This page cannot be scanned. Open a website and try again.');
  return tab;
}

async function scan(): Promise<void> {
  button.disabled = true;
  out.replaceChildren();
  status.textContent = 'Scanning this page…';
  try {
    const tab = await activeTab();
    const target = { tabId: tab.id! };
    const [block] = await chrome.scripting.executeScript({ target, func: detectBlock });
    if (block?.result)
      throw new Error(`This tab shows a bot check from ${block.result as string}, not the page. Complete the check, then scan again.`);
    await chrome.scripting.executeScript({ target, files: ['axe.min.js'] });
    const [res] = await chrome.scripting.executeScript({
      target,
      // Runs in the page: plain JS only, no closures over popup scope.
      func: async (tags: string[]) => {
        const axe = (window as unknown as { axe: { run: (ctx: Document, o: object) => Promise<unknown> } }).axe;
        return JSON.parse(JSON.stringify(await axe.run(document, { runOnly: { type: 'tag', values: tags } })));
      },
      args: [['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']],
    });
    const [heur] = await chrome.scripting.executeScript({ target, func: collectAlerts });
    const report: Report = buildReport(res!.result as AxeResults, { title: tab.title, alerts: heur!.result as RawAlert[] });
    const items = overlayItems(report);
    const overlay = async (on: boolean) => {
      if (on) await chrome.scripting.executeScript({ target, files: ['overlay.js'] });
      await chrome.scripting.executeScript({
        target,
        func: (on: boolean, items: OverlayItem[]) => {
          const api = (window as unknown as { __legalized?: { show(i: OverlayItem[]): void; hide(): void } }).__legalized;
          if (on) api?.show(items);
          else api?.hide();
        },
        args: [on, items],
      });
    };
    let overlayOn = true;
    await overlay(true);
    status.textContent = `${report.summary.lawsFailed} of ${report.laws.length} laws breached, ${report.violations.filter((v) => !v.bestPractice).length} issues, ${report.alerts.length} alerts to check by hand. Results below.`;
    out.replaceChildren(
      renderReport(report, {
        markdown: () => toMarkdown(report),
        copy: (t) => navigator.clipboard.writeText(t),
        toggleOverlay: async () => {
          overlayOn = !overlayOn;
          await overlay(overlayOn);
          return overlayOn;
        },
        highlight: (t) =>
          void chrome.scripting.executeScript({
            target,
            func: (path: string[]) => {
              let root: Document | ShadowRoot = document;
              let el: Element | null = null;
              for (const sel of path) {
                el = root.querySelector(sel);
                if (!el) return;
                root = el.shadowRoot ?? (el as HTMLIFrameElement).contentDocument ?? root;
              }
              const node = el as HTMLElement;
              node.scrollIntoView({ block: 'center', behavior: 'smooth' });
              const prev = node.style.outline;
              node.style.outline = '4px solid #c8102e';
              node.style.outlineOffset = '2px';
              setTimeout(() => (node.style.outline = prev), 3000);
            },
            args: [t],
          }),
      }),
    );
  } catch (e) {
    status.textContent = (e as Error).message.includes('Cannot access')
      ? 'The browser does not allow extensions on this page (for example the Web Store or settings pages).'
      : (e as Error).message;
  } finally {
    button.disabled = false;
  }
}

/** One marker per failing element, numbered like the report: 1… for law issues, B1… best practices, A1… alerts. */
function overlayItems(r: Report): OverlayItem[] {
  const out: OverlayItem[] = [];
  const add = (list: Issue[], prefix: string, kind: OverlayItem['kind']) =>
    list.forEach((v, i) => {
      for (const e of v.elements)
        out.push({
          n: `${prefix}${i + 1}`,
          kind,
          title: v.title,
          fix: 'verify' in v ? (v as { verify: string }).verify : v.fix,
          wcag: v.wcag.map((c) => `${c.id} ${c.title}`).join('; '),
          laws: v.laws.map((l) => l.shortName).join(', '),
          target: e.target,
          ...(e.contrast && { contrast: { ratio: e.contrast.ratio, required: e.contrast.required } }),
        });
    });
  add(r.violations.filter((v) => !v.bestPractice), '', 'issue');
  add(r.violations.filter((v) => v.bestPractice), 'B', 'practice');
  add(r.alerts, 'A', 'alert');
  return out;
}

button.addEventListener('click', () => void scan());
