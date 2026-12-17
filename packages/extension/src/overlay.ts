// Injected into the scanned page (isolated world). Draws the inline view: markers on failing elements,
// plus structure, keyboard order and contrast views. Exposes window.__legalized for the popup to drive.
import { mapPage, type Box, type PageMap } from '@legalized/core/page';

export type Kind = 'issue' | 'practice' | 'alert';
export type Mode = 'issues' | 'structure' | 'order' | 'contrast';

export interface OverlayItem {
  /** Label shown on the marker, e.g. "3" or "A2". */
  n: string;
  kind: Kind;
  title: string;
  /** How to fix (issues) or how to check (alerts). */
  fix: string;
  wcag: string;
  laws: string;
  target: string[];
  contrast?: { ratio: number; required: number };
}

const KIND: Record<Kind, { glyph: string; name: string }> = {
  issue: { glyph: '!', name: 'Breaches a law' },
  practice: { glyph: 'i', name: 'Best practice' },
  alert: { glyph: '?', name: 'Check by hand' },
};

const CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
.layer { position: absolute; top: 0; left: 0; pointer-events: none; font: 600 12px/1.2 "Helvetica Neue", Arial, sans-serif; }
.layer svg { position: absolute; top: 0; left: 0; overflow: visible; }
.m { position: absolute; pointer-events: auto; width: 24px; height: 24px; padding: 0; display: grid; place-items: center; cursor: pointer;
  font: 800 14px/1 "Helvetica Neue", Arial, sans-serif; border: 2px solid #fff; box-shadow: 0 0 0 1px #111; color: #fff; }
.m:focus-visible, .m:hover { outline: 3px solid #111; outline-offset: 2px; z-index: 2; }
.m.issue { background: #c8102e; }
.m.alert { background: #111; border-radius: 50% 50% 50% 0; }
.m.practice { background: #fff; color: #111; border-color: #111; box-shadow: 0 0 0 1px #fff; border-radius: 50%; }
.m.sel { outline: 3px solid #111; outline-offset: 2px; }
.box { position: absolute; border: 2px solid #c8102e; }
.box.alert { border-color: #111; border-style: dashed; }
.box.practice { border-color: #111; border-style: dotted; }
.box.landmark { border: 2px dashed #1d4ed8; }
.box.heading { border: 2px solid #111; border-left-width: 6px; }
.tag { position: absolute; padding: 2px 5px; background: #111; color: #fff; white-space: nowrap; max-width: 320px; overflow: hidden; text-overflow: ellipsis; }
.tag.landmark { background: #1d4ed8; }
.tag.fail { background: #c8102e; }
.num { position: absolute; width: 22px; height: 22px; margin: -11px 0 0 -11px; border-radius: 50%; background: #111; color: #fff; display: grid; place-items: center; font-size: 11px; border: 2px solid #fff; }
.panel { position: fixed; right: 16px; bottom: 16px; width: 340px; max-height: min(70vh, 560px); overflow: auto; pointer-events: auto; background: #fff; color: #111;
  border-top: 4px solid #111; box-shadow: 0 0 0 1px #111, 0 8px 24px rgba(0,0,0,.25); font: 400 13px/1.45 "Helvetica Neue", Arial, sans-serif; }
.panel header { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-bottom: 1px solid #111; }
.panel header strong { font-size: 15px; letter-spacing: -0.02em; flex: 1; display: flex; align-items: center; gap: 6px; }
.panel header strong::before { content: ""; width: 10px; height: 10px; background: #c8102e; }
.panel button { font: inherit; cursor: pointer; border-radius: 0; color: #111; }
.close { background: none; border: 0; width: 28px; height: 28px; font-size: 18px !important; line-height: 1; }
.modes { display: grid; grid-template-columns: repeat(4, 1fr); border-bottom: 1px solid #111; }
.modes button { padding: 8px 4px; background: #fff; border: 0; border-left: 1px solid #c9c9c6; font-weight: 600; font-size: 12px; min-height: 36px; }
.modes button:first-child { border-left: 0; }
.modes button[aria-pressed=true] { background: #111; color: #fff; }
.panel :focus-visible { outline: 3px solid #111; outline-offset: -3px; }
.modes button[aria-pressed=true]:focus-visible { outline-color: #c8102e; }
.body { padding: 10px; }
.body h2 { font-size: 14px; margin: 0 0 4px; }
.body p { margin: 0 0 6px; }
.body dl { display: grid; grid-template-columns: 64px 1fr; gap: 2px 8px; margin: 6px 0 0; font-size: 12px; }
.body dt { font-weight: 700; } .body dd { margin: 0; }
.legend { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.legend li { display: flex; align-items: center; gap: 8px; }
.legend .m { position: static; width: 20px; height: 20px; font-size: 12px; pointer-events: none; }
.outline { list-style: none; margin: 4px 0 0; padding: 0; font-size: 12px; }
.outline li { padding: 1px 0; } .outline .lv { display: inline-block; min-width: 24px; font-weight: 800; }
.muted { color: #4a4a4a; font-size: 12px; }
`;

let host: HTMLElement | null = null;
let state: { items: OverlayItem[]; mode: Mode; selected: number } = { items: [], mode: 'issues', selected: -1 };
let frame = 0;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const place = (e: HTMLElement, b: Box, pad = 0) => {
  e.style.left = `${b.x - pad}px`;
  e.style.top = `${b.y - pad}px`;
  e.style.width = `${b.width + pad * 2}px`;
  e.style.height = `${b.height + pad * 2}px`;
};
const at = (e: HTMLElement, x: number, y: number) => {
  e.style.left = `${Math.max(0, x)}px`;
  e.style.top = `${Math.max(0, y)}px`;
};

function render(): void {
  if (!host) return;
  const root = host.shadowRoot!;
  const map: PageMap = mapPage(state.items.map((i) => i.target));
  const layer = el('div', 'layer');
  layer.style.width = `${map.width}px`;
  layer.style.height = `${map.height}px`;
  const { mode, items } = state;

  if (mode === 'issues') {
    // Stack markers that land on the same spot so none hides another.
    const seen = new Map<string, number>();
    items.forEach((it, i) => {
      const b = map.boxes[i];
      if (!b) return;
      if (i === state.selected) {
        const x = el('div', `box ${it.kind}`);
        place(x, b, 2);
        layer.append(x);
      }
      const key = `${Math.round(b.x / 8)}:${Math.round(b.y / 8)}`;
      const k = seen.get(key) ?? 0;
      seen.set(key, k + 1);
      const m = el('button', `m ${it.kind}${i === state.selected ? ' sel' : ''}`, KIND[it.kind].glyph);
      m.type = 'button';
      m.setAttribute('aria-label', `${KIND[it.kind].name} ${it.n}: ${it.title}`);
      m.title = `${it.n}. ${it.title}`;
      at(m, b.x - 4 + k * 26, b.y - 14);
      m.addEventListener('click', () => select(i));
      layer.append(m);
    });
  } else if (mode === 'structure') {
    for (const l of map.landmarks) {
      const b = el('div', 'box landmark');
      place(b, l.box);
      const t = el('div', 'tag landmark', l.label ? `${l.role}: ${l.label}` : l.role);
      at(t, l.box.x, l.box.y);
      layer.append(b, t);
    }
    for (const h of map.headings) {
      const b = el('div', 'box heading');
      place(b, h.box, 2);
      const t = el('div', 'tag', `H${h.level}`);
      at(t, h.box.x - 2, h.box.y - 20);
      layer.append(b, t);
    }
  } else if (mode === 'order') {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', String(map.width));
    svg.setAttribute('height', String(map.height));
    const line = document.createElementNS(ns, 'polyline');
    line.setAttribute('points', map.focusOrder.map((f) => `${f.box.x + 2},${f.box.y + f.box.height / 2}`).join(' '));
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', '#c8102e');
    line.setAttribute('stroke-width', '2');
    line.setAttribute('stroke-dasharray', '6 4');
    svg.append(line);
    layer.append(svg);
    map.focusOrder.forEach((f, i) => {
      const n = el('div', 'num', String(i + 1));
      at(n, f.box.x + 2, f.box.y + f.box.height / 2);
      layer.append(n);
    });
  } else {
    items.forEach((it, i) => {
      const b = map.boxes[i];
      if (!b || !it.contrast) return;
      const x = el('div', `box ${it.kind}`);
      place(x, b, 1);
      const t = el('div', `tag${it.kind === 'issue' ? ' fail' : ''}`, `${it.contrast.ratio}:1, needs ${it.contrast.required}:1`);
      at(t, b.x, b.y - 20);
      layer.append(x, t);
    });
    items.forEach((it, i) => {
      if (it.contrast || !/contrast/i.test(it.title) || !map.boxes[i]) return;
      const b = map.boxes[i]!;
      const x = el('div', 'box alert');
      place(x, b, 1);
      const t = el('div', 'tag', '? check contrast by hand');
      at(t, b.x, b.y - 20);
      layer.append(x, t);
    });
  }

  root.querySelector('.layer')?.replaceWith(layer);
  renderPanel(root, map);
}

function renderPanel(root: ShadowRoot, map: PageMap): void {
  const old = root.querySelector('.panel');
  const focusedMode = (root.activeElement as HTMLElement | null)?.dataset.mode;
  const panel = el('section', 'panel');
  panel.setAttribute('aria-label', 'legalized page view');
  const head = el('header');
  head.append(el('strong', '', 'legalized'));
  const close = el('button', 'close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close page view');
  close.addEventListener('click', () => hide());
  head.append(close);
  const modes = el('div', 'modes');
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', 'View');
  const LABEL: Record<Mode, string> = { issues: 'Issues', structure: 'Structure', order: 'Order', contrast: 'Contrast' };
  for (const m of Object.keys(LABEL) as Mode[]) {
    const b = el('button', '', LABEL[m]);
    b.type = 'button';
    b.dataset.mode = m;
    b.setAttribute('aria-pressed', String(state.mode === m));
    b.addEventListener('click', () => setMode(m));
    modes.append(b);
  }
  const body = el('div', 'body');
  body.setAttribute('aria-live', 'polite');
  const { items, mode } = state;
  const it = items[state.selected];
  if (mode === 'issues' && it) {
    const h2 = el('h2', '', it.title);
    h2.tabIndex = -1;
    body.append(el('p', 'muted', `${KIND[it.kind].name} · ${it.n}`), h2, el('p', '', it.fix));
    const dl = el('dl');
    if (it.wcag) dl.append(el('dt', '', 'WCAG'), el('dd', '', it.wcag));
    if (it.laws) dl.append(el('dt', '', it.kind === 'alert' ? 'At stake' : 'Laws'), el('dd', '', it.laws));
    body.append(dl);
  } else if (mode === 'issues') {
    const count = (k: Kind) => items.filter((i) => i.kind === k).length;
    const legend = el('ul', 'legend');
    for (const k of ['issue', 'alert', 'practice'] as Kind[]) {
      const li = el('li');
      li.append(el('span', `m ${k}`, KIND[k].glyph), `${KIND[k].name} (${count(k)})`);
      legend.append(li);
    }
    const off = items.filter((_, i) => !map.boxes[i]).length;
    body.append(legend, el('p', 'muted', `Select a marker to see what failed and how to fix it.${off ? ` ${off} items are hidden or off-page.` : ''}`));
  } else if (mode === 'structure') {
    body.append(el('p', 'muted', `${map.landmarks.length} landmarks (blue, dashed), ${map.headings.length} headings. Headings in page order:`));
    const ol = el('ol', 'outline');
    for (const h of map.headings) {
      const li = el('li');
      li.style.paddingLeft = `${(h.level - 1) * 12}px`;
      li.append(el('span', 'lv', `H${h.level}`), h.text || '(empty heading)');
      ol.append(li);
    }
    if (!map.headings.length) ol.append(el('li', '', 'No headings found.'));
    body.append(ol);
  } else if (mode === 'order') {
    body.append(
      el('p', '', `${map.focusOrder.length} elements receive keyboard focus, numbered in Tab order.`),
      el('p', 'muted', 'Check the order follows the visual layout and that every number has a visible focus style when you press Tab.'),
    );
  } else {
    const fails = items.filter((i) => i.contrast && i.kind === 'issue').length;
    const check = items.filter((i) => /contrast/i.test(i.title) && i.kind === 'alert').length;
    body.append(
      el('p', '', `${fails} text elements fail contrast. ${check ? `${check} need checking by hand (text over images or gradients).` : ''}`),
      el('p', 'muted', 'Normal text needs 4.5:1, large text (24px, or 18.66px bold) 3:1.'),
    );
  }
  panel.append(head, modes, body);
  if (old) old.replaceWith(panel);
  else root.append(panel);
  if (focusedMode) (panel.querySelector(`[data-mode="${focusedMode}"]`) as HTMLElement | null)?.focus();
}

function schedule(): void {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(render);
}

function select(i: number): void {
  state.selected = i;
  render();
  host?.shadowRoot?.querySelector<HTMLElement>('.panel h2')?.focus?.();
}

function setMode(m: Mode): void {
  state.mode = m;
  render();
}

export function show(items: OverlayItem[], mode: Mode = 'issues'): void {
  state = { items, mode, selected: -1 };
  if (!host) {
    host = document.createElement('legalized-overlay');
    host.style.cssText = 'position:absolute;top:0;left:0;width:0;height:0;z-index:2147483647;';
    const root = host.attachShadow({ mode: 'open' });
    // Constructed stylesheets are not blocked by a page's style-src CSP, unlike <style> elements.
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    root.adoptedStyleSheets = [sheet];
    root.append(el('div', 'layer'));
    document.documentElement.append(host);
    addEventListener('resize', schedule);
    addEventListener('scroll', schedule, { capture: true, passive: true });
    addEventListener('keydown', onKey, true);
  }
  render();
}

/** Select the marker for an element and scroll to it. */
export function focusItem(n: string): void {
  const i = state.items.findIndex((it) => it.n === n);
  if (i < 0) return;
  state.mode = 'issues';
  select(i);
  host?.shadowRoot?.querySelector<HTMLElement>('.m.sel')?.scrollIntoView({ block: 'center' });
}

function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape' && host && document.activeElement === host) hide();
}

export function hide(): void {
  host?.remove();
  host = null;
  removeEventListener('resize', schedule);
  removeEventListener('scroll', schedule, { capture: true });
  removeEventListener('keydown', onKey, true);
}

export const isShown = () => host !== null;

(window as unknown as { __legalized: unknown }).__legalized = { show, hide, focusItem, isShown };
