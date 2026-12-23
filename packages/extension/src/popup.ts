import type { Issue, Report } from '@legalized/core/report';
import type { OverlayItem } from './overlay.js';
import { toMarkdown } from '@legalized/core/markdown';
import { getJourney, plural, sitePattern, type ToBackground } from './journey.js';
import { h, renderReport } from './render.js';
import { scanTab } from './scan-tab.js';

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
    const report = await scanTab(tab.id!);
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

// Checkout check. The background script runs it, because this popup closes as soon as the person clicks the page.
const box = $('journey');

async function ask(msg: ToBackground): Promise<void> {
  const res = (await chrome.runtime.sendMessage(msg)) as { error?: string } | undefined;
  if (res?.error) status.textContent = res.error;
}

/** Start or go on in the open tab, and ask for access to its site so the check survives moves between its subdomains. */
async function run(type: 'start' | 'check'): Promise<void> {
  try {
    const tab = await activeTab();
    status.textContent = '';
    // The browser may close this popup to ask the question, so the work is handed over first.
    const done = ask({ type, tabId: tab.id! });
    // Without the permission the check still follows the tab on this address.
    if (/^https?:/.test(tab.url!)) await chrome.permissions.request({ origins: [sitePattern(tab.url!)] }).catch(() => false);
    await done;
  } catch (e) {
    status.textContent = (e as Error).message;
  }
}

const action = (label: string, cls: string, onClick: () => void) => {
  const b = h('button', { type: 'button', class: cls }, label);
  b.addEventListener('click', onClick);
  return b;
};

async function renderJourney(): Promise<void> {
  const j = await getJourney();
  const title = h('h2', { id: 'j-title' }, 'Check a whole checkout');
  if (!j || j.done) {
    box.replaceChildren(
      title,
      h('p', {}, 'Go through a purchase as a customer would. Every page, pop-up and form step is checked, also behind a login, and you get one report.'),
      h('p', { class: 'muted small' }, 'Use a test order, or stop before you pay. The check never clicks or types for you.'),
      h(
        'div',
        { class: 'actions' },
        action('Start checkout check', 'secondary', () => void run('start')),
        j?.steps.length ? action('Open last report', 'link', () => void chrome.tabs.create({ url: chrome.runtime.getURL('journey.html') })) : null,
      ),
    );
    return;
  }
  const blocked = j.skipped.some((s) => s.blockedTab !== undefined);
  box.replaceChildren(
    h('h2', { id: 'j-title' }, `Checkout check running: ${plural(j.steps.length, 'step')} checked`),
    blocked
      ? h('p', { class: 'fix' }, 'The purchase moved to a page this extension may not read yet. Select “Check this step” to allow it.')
      : h('p', {}, 'Go on with the purchase. If a step is missing below, show it on the page and select “Check this step”.'),
    h('ol', { class: 'steps' }, ...j.steps.map((s) => h('li', {}, s.name, h('span', { class: 'muted' }, ` ${plural(s.report.violations.filter((v) => !v.bestPractice).length, 'legal issue')}`)))),
    h('p', { class: 'muted small' }, j.skipped.length ? `Not checked: ${j.skipped.length}. The report lists them.` : ''),
    h(
      'div',
      { class: 'actions' },
      action('Check this step', 'secondary', () => void run('check')),
      j.steps.length ? action('Finish and see report', 'primary', () => void ask({ type: 'finish' })) : null,
      action('Discard', 'link', () => void ask({ type: 'discard' })),
    ),
  );
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'session' && changes.journey) void renderJourney();
});
void renderJourney();
