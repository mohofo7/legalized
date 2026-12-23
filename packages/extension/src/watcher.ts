// Injected into each page of a checkout check (isolated world). Notices when the page shows a new step
// (new address, pop-up, form fields or error messages), tells the background script, and shows a small status bar.
import type { StepInfo, ToBackground, ToPage } from './journey.js';

const QUIET_MS = 600;
const MAX_WAIT_MS = 3000;

const w = window as unknown as { __legalizedJourney?: boolean };

const CSS = `
:host { all: initial; }
.bar { position: fixed; left: 12px; bottom: 12px; z-index: 2147483647; box-sizing: border-box; width: min(320px, calc(100vw - 24px)); padding: 10px 12px;
  font: 400 14px/1.4 "Helvetica Neue", Arial, sans-serif; color: #111; background: #fff; border: 2px solid #111; }
.bar strong { font-weight: 800; }
.bar p { margin: 2px 0 8px; }
button { font: inherit; font-weight: 600; min-height: 32px; padding: 4px 10px; margin-right: 6px; color: #111; background: #fff; border: 2px solid #111; cursor: pointer; }
.go { background: #111; color: #fff; }
button:hover { background: #c8102e; border-color: #c8102e; color: #fff; }
button:focus-visible { outline: 3px solid #111; outline-offset: 2px; }
[hidden] { display: none; }
`;

const text = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
const visible = (e: Element) => {
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && e.checkVisibility({ visibilityProperty: true });
};
const HEADING = 'h1,h2,h3,h4,h5,h6,[role=heading]';

function nameOf(e: Element): string {
  const by = e.getAttribute('aria-labelledby')?.split(/\s+/).map((id) => text(document.getElementById(id))).join(' ').trim();
  return by || e.getAttribute('aria-label')?.trim() || text(e.querySelector(HEADING));
}

/** Pop-ups: marked as dialogs, or a fixed box over the page that nobody marked as one. */
function popups(): Element[] {
  const found = [...document.querySelectorAll('dialog[open],[role=dialog],[role=alertdialog],[aria-modal=true]')].filter(visible);
  for (const x of [0.5, 0.12, 0.88]) {
    let e = document.elementFromPoint(innerWidth * x, innerHeight / 2);
    while (e && getComputedStyle(e).position !== 'fixed') e = e.parentElement;
    const r = e?.getBoundingClientRect();
    if (e && e !== host && r!.width >= 200 && r!.height >= 100) found.push(e);
  }
  return found;
}

/** What makes this step different from others. Numbers are dropped so a longer product list is not a new step. */
function look() {
  const id = (e: Element, name = '') => (name || e.getAttribute('name') || e.id || e.className.toString() || e.tagName).replace(/\d+/g, '#');
  const hash = location.hash.slice(1);
  // A hash that names an element is a jump within the page, not a new step.
  const address = location.pathname + (hash && !document.getElementById(hash) ? location.hash : '');
  const signs = new Map<string, { kind: 'page' | 'popup' | 'fields' | 'error'; el?: Element }>([[`page ${address}`, { kind: 'page' }]]);
  for (const el of popups()) signs.set(`popup ${id(el, nameOf(el))}`, { kind: 'popup', el });
  for (const el of document.querySelectorAll('input:not([type=hidden]),select,textarea')) {
    if (!visible(el)) continue;
    signs.set(`field ${id(el)}`, { kind: 'fields', el });
    if (el.getAttribute('aria-invalid') === 'true') signs.set(`error ${id(el)}`, { kind: 'error', el });
  }
  return signs;
}

/** The heading a field sits under. */
function headingBefore(field: Element): string {
  const group = field.closest('fieldset')?.querySelector('legend');
  if (group && text(group)) return text(group);
  return text([...document.querySelectorAll(HEADING)].filter((h) => visible(h) && h.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).pop());
}

const seen = new Set<string>();
let fresh = true;
let host: HTMLElement | null = null;
let timer = 0;
let since = 0;

const send = (msg: ToBackground) => void chrome.runtime.sendMessage(msg).catch(() => {});

async function detect(): Promise<void> {
  timer = since = 0;
  if (document.readyState !== 'complete' && performance.now() < 10_000) return schedule();
  // Text that is still fading in would look like a contrast failure.
  const moving = document.getAnimations().filter((a) => a.playState === 'running' && Number.isFinite(Number(a.effect?.getComputedTiming().endTime)));
  await Promise.race([Promise.allSettled(moving.map((a) => a.finished)), new Promise((r) => setTimeout(r, 1500))]);
  if (!w.__legalizedJourney) return;

  const signs = look();
  const added = [...signs].filter(([k]) => !seen.has(k));
  if (!added.length) return;
  for (const [k] of added) seen.add(k);

  const title = document.title.trim() || location.pathname;
  const is = (kind: string) => added.find(([, s]) => s.kind === kind)?.[1];
  const popup = is('popup');
  const fields = is('fields');
  const name =
    fresh || is('page')
      ? is('error') ? `Error messages: ${title}` : title
      : popup ? `Pop-up: ${nameOf(popup.el!) || 'no name'}`
      : is('error') ? `Error messages: ${title}`
      : `New fields: ${headingBefore(fields!.el!) || title}`;
  const frames = [...document.querySelectorAll('iframe')].filter((f) => {
    const r = f.getBoundingClientRect();
    return visible(f) && r.width > 20 && r.height > 20 && /^https?:/.test(f.src) && new URL(f.src).origin !== location.origin;
  });
  const step: StepInfo = {
    key: `${location.origin}${location.pathname}${location.search} ${[...signs.keys()].sort().join('|')}`,
    name,
    url: location.href,
    frames: [...new Set(frames.map((f) => new URL(f.src).host))],
    fresh,
  };
  fresh = false;
  status('Checking this step. Wait a moment…', false);
  send({ type: 'step', step });
}

function schedule(): void {
  since ||= performance.now();
  clearTimeout(timer);
  // Pages that never stop changing (carousels, countdowns) still get a look now and then.
  timer = window.setTimeout(() => void detect(), Math.max(0, Math.min(QUIET_MS, since + MAX_WAIT_MS - performance.now())));
}

function status(message: string, canFinish: boolean): void {
  if (!host) {
    host = document.createElement('legalized-journey');
    const root = host.attachShadow({ mode: 'open' });
    // Constructed stylesheets are not blocked by a page's style-src CSP, unlike <style> elements.
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    root.adoptedStyleSheets = [sheet];
    const bar = document.createElement('section');
    bar.className = 'bar';
    bar.setAttribute('aria-label', 'legalized checkout check');
    const head = document.createElement('strong');
    head.textContent = 'legalized checkout check';
    const p = document.createElement('p');
    p.setAttribute('role', 'status');
    const finish = document.createElement('button');
    finish.type = 'button';
    finish.className = 'go';
    finish.textContent = 'Finish and see report';
    finish.addEventListener('click', () => send({ type: 'finish' }));
    const hide = document.createElement('button');
    hide.type = 'button';
    hide.className = 'hide';
    hide.textContent = 'Hide';
    hide.addEventListener('click', () => (bar.hidden = true));
    bar.append(head, p, finish, hide);
    root.append(bar);
    document.documentElement.append(host);
  }
  host.shadowRoot!.querySelector('p')!.textContent = message;
  host.shadowRoot!.querySelector<HTMLElement>('.go')!.hidden = !canFinish;
}

const observer = new MutationObserver(schedule);

function missed(): void {
  // Left before the page was looked at. Pages that never finished loading are redirects, not steps.
  if (timer && fresh && document.readyState === 'complete') send({ type: 'missed', url: location.href });
}

function onMessage(msg: ToPage): void {
  if (msg.type === 'status') return status(msg.text, msg.canFinish);
  observer.disconnect();
  clearTimeout(timer);
  removeEventListener('pagehide', missed);
  chrome.runtime.onMessage.removeListener(onMessage);
  host?.remove();
  w.__legalizedJourney = false;
}

if (!w.__legalizedJourney) {
  w.__legalizedJourney = true;
  chrome.runtime.onMessage.addListener(onMessage);
  addEventListener('pagehide', missed);
  observer.observe(document, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style', 'hidden', 'open', 'aria-hidden', 'aria-invalid', 'aria-modal'],
  });
  schedule();
}
