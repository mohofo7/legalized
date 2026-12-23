import type { Page } from 'playwright';
import type { KeyboardRun } from './keyboard-rules.js';
import type { Box, RawAlert } from './page.js';

/** Some fields take several Tab presses: a date has day, month and year, a video its player buttons. */
const SAME_ELEMENT_PRESSES = 15;
const MAX_STOPS = 300;
const TIME_LIMIT_MS = 8_000;
/** One cookie banner can hide every link on a page. */
const MAX_COVERED = 25;

interface Probe {
  /** Which element has focus now: an index, "body", or "frame". */
  step(): number | 'body' | 'frame';
  /** Is this group an open dialog or a fixed panel, and does it have buttons or links that may close it? */
  group(ids: number[]): { dialog: boolean; buttons: boolean };
  /** Take a group out of the tab order and put the focus position right after it. */
  release(ids: number[]): void;
  covered(): number[];
  unclear(): number[];
  blurred(id: number): boolean;
  focused(id: number): boolean;
  unreached(listeners: ((el: Element) => Record<string, unknown>) | null, finished: boolean): { rule: string; id: number; note: string }[];
  node(id: number): { target: string[]; html: string; box?: Box };
}
type ProbeWindow = Window & { __legalizedKeyboard: Probe; axe?: { setup(d: Document): void; utils: { getSelector(el: Element): string | string[] } } };

/** Runs in the page, so it must be self-contained. Expects axe to be loaded, for its selectors. */
function installProbe(): void {
  const w = window as unknown as ProbeWindow;
  // Not finding a selector is better than failing the test: axe throws if it is already set up.
  try {
    w.axe!.setup(document);
  } catch {}
  scrollTo(0, 0);
  // Smooth scrolling would still be under way when we look at what is on screen.
  document.documentElement.style.setProperty('scroll-behavior', 'auto', 'important');

  const parent = (n: Node): Element | null => n.parentElement ?? ((n.getRootNode() as ShadowRoot).host ?? null);
  const up = (el: Element | null, test: (e: Element) => boolean): Element | null => {
    for (let e = el; e; e = parent(e)) if (test(e)) return e;
    return null;
  };
  const inside = (el: Element | null, outer: Element) => !!up(el, (e) => e === outer);
  const everything = (root: Document | ShadowRoot = document): HTMLElement[] =>
    [...root.querySelectorAll<HTMLElement>('*')].flatMap((e) => (e.shadowRoot ? [e, ...everything(e.shadowRoot)] : [e]));
  const active = () => {
    let a = document.activeElement;
    while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
    return a as HTMLElement | null;
  };
  const at = (x: number, y: number) => {
    let e = document.elementFromPoint(x, y);
    for (;;) {
      const deeper: Element | null = e?.shadowRoot?.elementFromPoint(x, y) ?? null;
      if (!deeper || deeper === e) return e;
      e = deeper;
    }
  };
  const shown = (el: Element) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const onScreen = (r: DOMRect) => r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
  const pinned = (e: Element) => /fixed|sticky/.test(getComputedStyle(e).position);
  /** Entirely behind a bar or banner that stays put while the page scrolls. */
  const isCovered = (el: Element) => {
    const r = el.getBoundingClientRect();
    const points = [
      [0.5, 0.5],
      [0.05, 0.1],
      [0.95, 0.1],
      [0.05, 0.9],
      [0.95, 0.9],
    ]
      .map(([x, y]) => [r.left + r.width * x!, r.top + r.height * y!] as const)
      .filter(([x, y]) => x >= 0 && y >= 0 && x < innerWidth && y < innerHeight);
    return (
      points.length > 0 &&
      points.every(([x, y]) => {
        const hit = at(x, y);
        return !!hit && !inside(hit, el) && !inside(el, hit) && !!up(hit, (e) => pinned(e) && !inside(el, e));
      })
    );
  };

  const els: HTMLElement[] = [];
  const ids = new Map<Element, number>();
  const boxes = new Map<Element, Box>();
  const boxOf = (el: Element): Box => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), width: Math.round(r.width), height: Math.round(r.height) };
  };
  // Positions before anything moves, to match the screenshot.
  /** Usable before the walk. One that appears or is enabled later was not skipped by Tab. */
  const shownFirst = new Set<Element>();
  for (const el of everything()) {
    boxes.set(el, boxOf(el));
    if (shown(el) && !el.matches(':disabled')) shownFirst.add(el);
  }
  const idOf = (el: HTMLElement) => {
    if (!ids.has(el)) ids.set(el, els.push(el) - 1);
    return ids.get(el)!;
  };
  const reached = new Set<Element>();
  const covered = new Set<number>();
  const unclear = new Set<number>();

  const TEXT_FIELD = 'textarea, [contenteditable=""], [contenteditable=true], input:not([type=button], [type=submit], [type=reset], [type=image], [type=checkbox], [type=radio], [type=range], [type=color], [type=file])';
  const NATIVE = 'a[href], button, input:not([type=hidden]), select, textarea, summary';
  const DIALOG = 'dialog, [role=dialog], [role=alertdialog], [aria-modal=true]';
  const ROLES = ['button', 'link', 'checkbox', 'switch', 'textbox', 'searchbox', 'combobox', 'spinbutton', 'slider'];
  /** Tab enters these once; arrow keys move inside. */
  const COMPOSITE = '[role=tablist], [role=menu], [role=menubar], [role=toolbar], [role=listbox], [role=radiogroup], [role=grid], [role=tree], [role=treegrid], [role=combobox], [aria-activedescendant]';

  w.__legalizedKeyboard = {
    step() {
      const el = active();
      if (!el || el === document.body || el === document.documentElement) return 'body';
      if (el.tagName === 'IFRAME' || el.tagName === 'FRAME') {
        // shortcut: frames are skipped, not walked; add it when embedded players or payment forms must be tested.
        el.inert = true;
        return 'frame';
      }
      const id = idOf(el);
      if (reached.has(el)) return id;
      reached.add(el);
      const r = el.getBoundingClientRect();
      const real = shown(el) && r.width > 4 && r.height > 4 && onScreen(r);
      if (real && isCovered(el)) covered.add(id);
      const s = getComputedStyle(el);
      // shortcut: trusts an outline without looking at pixels, which is much faster; one clipped by overflow: hidden, or in the background color, is missed.
      const outline = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 && !/, 0\)$|\/ 0\)$/.test(s.outlineColor);
      const empty = !r.width && !r.height && !el.textContent?.trim();
      if (!empty && !covered.has(id) && !(real && (outline || el.matches(TEXT_FIELD)))) unclear.add(id);
      return id;
    },
    group: (list) => ({
      dialog: list.every((i) => !!up(els[i]!, (e) => e.matches(DIALOG) || getComputedStyle(e).position === 'fixed')),
      buttons: list.some((i) => els[i]!.matches('button, a[href], summary, [role=button], [role=link], input[type=button], input[type=submit]')),
    }),
    release(list) {
      els[list[list.length - 1]!]!.focus();
      for (const i of list) els[i]!.inert = true;
    },
    covered: () => [...covered],
    unclear: () => [...unclear],
    blurred(id) {
      const el = els[id]!;
      active()?.blur();
      el.inert = false;
      if (!el.isConnected || !el.checkVisibility({ checkVisibilityCSS: true })) return false;
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      return true;
    },
    focused(id) {
      const el = els[id]!;
      el.focus({ preventScroll: true });
      // Screenshots reset endless animations, so an animated focus style would look like none.
      return active() === el && el.matches(':focus-visible') && !isCovered(el) && !el.getAnimations({ subtree: true }).length;
    },
    unreached(listeners, finished) {
      const out: { rule: string; id: number; note: string }[] = [];
      const add = (rule: string, el: HTMLElement, note: string) => out.push({ rule, id: idOf(el), note });
      const hrefs = new Set([...reached].map((e) => (e as HTMLAnchorElement).href).filter(Boolean));
      const covers = new Set<Element>();
      for (const r of reached) for (let e: Element | null = r; e; e = parent(e)) covers.add(e);
      const clickable = (el: HTMLElement) => (listeners ? !!listeners(el).click : !!el.onclick);
      /** A sighted mouse user can click it right now. */
      const usable = (el: HTMLElement) => {
        if (!shown(el)) return false;
        scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight / 2);
        const r = el.getBoundingClientRect();
        return r.width > 2 && r.height > 2 && onScreen(r) && inside(at(r.left + r.width / 2, r.top + r.height / 2), el);
      };
      const keepsFocus = (el: HTMLElement) => {
        let got = false;
        el.addEventListener('focus', () => (got = true), { once: true, capture: true });
        el.focus();
        return !got || active() === el;
      };
      const flagged = new Set<Element>();
      for (const el of everything()) {
        // Reached, contains something reached, or sits inside something reached.
        if (covers.has(el) || up(el, (e) => reached.has(e) || flagged.has(e))) continue;
        const role = el.getAttribute('role');
        const native = el.matches(NATIVE);
        if (role ? ROLES.includes(role) : native) {
          if (up(el, (e) => e.matches(':disabled, [inert], [aria-hidden=true], [aria-disabled=true]') || e.matches(COMPOSITE))) continue;
          if (el.matches('input[type=radio]') || hrefs.has((el as HTMLAnchorElement).href)) continue;
          const label = el.closest('label')?.control;
          if ((label && reached.has(label)) || (el.tabIndex >= 0 && !(finished && shownFirst.has(el))) || !usable(el)) continue;
          if (el.tabIndex < 0) {
            const attr = el.hasAttribute('tabindex');
            if (native && !attr) continue;
            if (!attr && clickable(el)) add('keyboard-unreachable', el, `It has role="${role}" and a click handler, but no tabindex.`);
            else add('keyboard-skipped', el, attr ? `tabindex="${el.getAttribute('tabindex')}" takes it out of the tab order.` : `It has role="${role}" but no tabindex.`);
          } else if (keepsFocus(el)) add('keyboard-skipped', el, 'Tab went through the whole page without landing on it.');
          else add('keyboard-unreachable', el, 'The page moves focus away as soon as this control gets it.');
          flagged.add(el);
        } else if (
          !role &&
          !el.hasAttribute('onclick') && // Already covered by collectAlerts.
          !el.matches('html, body, label, option, iframe') &&
          getComputedStyle(el).cursor === 'pointer' &&
          clickable(el) &&
          (el.textContent?.trim() || el.matches('img, svg') || el.querySelector('img, svg')) &&
          !el.querySelector(NATIVE + ', [tabindex], [role]') &&
          !up(el, (e) => e.matches('[inert], [aria-hidden=true], label, [tabindex]') || e.matches(NATIVE)) &&
          usable(el)
        ) {
          add('click-not-keyboard', el, 'Tab went past it.');
          flagged.add(el);
        }
      }
      return out;
    },
    node(id) {
      const el = els[id]!;
      const h = el.outerHTML;
      let target: string[] = [el.tagName.toLowerCase()];
      try {
        target = [w.axe!.utils.getSelector(el)].flat();
      } catch {}
      return { target, html: h.length > 300 ? h.slice(0, Math.max(h.indexOf('>') + 1, 300)) + '…' : h, box: boxes.get(el) };
    },
  };
}

/**
 * Press Tab through a page like a keyboard user, and find controls Tab cannot reach, places where focus gets
 * stuck, and focus that cannot be seen. Moves focus and scrolls, so run it last. Never activates anything.
 */
export async function testKeyboard(page: Page): Promise<KeyboardRun> {
  const end = Date.now() + TIME_LIMIT_MS;
  const found: { rule: string; id: number; note: string }[] = [];
  const nodes = new Map<string, RawAlert['nodes']>();
  let stops = 0;
  let stoppedBy: KeyboardRun['stoppedBy'];
  const step = () => page.evaluate(() => (window as unknown as ProbeWindow).__legalizedKeyboard.step());
  const press = async (key: string) => {
    await page.keyboard.press(key);
    return step();
  };

  /** The key that moves focus out of a group that Tab does not leave, if there is one. */
  const wayOut = async (group: number[], keys: string[]) => {
    const out = (at: Awaited<ReturnType<typeof step>>) => at === 'body' || (typeof at === 'number' && !group.includes(at));
    for (const key of keys) {
      const repeat = key === 'Shift+Tab' ? Math.max(group.length + 1, 8) : 1;
      for (let i = 0; i < repeat; i++) if (out(await press(key))) return key;
      // Escape often only arms the next Tab, or closes something with an animation.
      if (key === 'Escape') {
        await page.waitForTimeout(300);
        for (let i = 0; i <= group.length; i++) if (out(await press('Tab'))) return key;
      }
    }
  };

  const walk = async (): Promise<KeyboardRun['stoppedBy']> => {
    const order: number[] = [];
    const seen = new Map<number, number>();
    let lastBody = -1;
    let same = 0;
    let groups = 0;
    for (let i = 0; ; i++) {
      if (order.length >= MAX_STOPS || Date.now() > end) return 'limit';
      const at = await press('Tab');
      if (at === 'frame') continue;
      if (at === 'body') {
        // Nothing takes focus at all, or the walk has gone round.
        if (lastBody === i - 1 && lastBody >= 0) return undefined;
        lastBody = i;
        continue;
      }
      const before = seen.get(at);
      if (before === undefined) {
        order.push(at);
        stops = order.length;
        seen.set(at, i);
        same = 0;
        continue;
      }
      if (before < lastBody) return undefined;
      if (order.at(-1) === at) {
        seen.set(at, i);
        if (++same < SAME_ELEMENT_PRESSES) continue;
      }
      // Tab came back without passing the end of the page: focus is held in this group.
      if (++groups > 5) return 'limit';
      const group = order.slice(order.indexOf(at));
      const { dialog, buttons } = await page.evaluate((g) => (window as unknown as ProbeWindow).__legalizedKeyboard.group(g), group);
      same = 0;
      if (dialog) {
        if (await wayOut(group, ['Escape'])) continue;
        return 'dialog';
      }
      const key = await wayOut(group, ['Shift+Tab', 'Escape', 'ArrowDown', 'ArrowRight']);
      if (key) found.push({ rule: 'keyboard-trap-exit', id: group[0]!, note: `Tab does not leave it, but ${key} does.` });
      else if (buttons) found.push({ rule: 'keyboard-trap-exit', id: group[0]!, note: `Tab goes round ${group.length} element${group.length === 1 ? '' : 's'} and no key leaves them. A button here may.` });
      else found.push({ rule: 'keyboard-trap', id: group[0]!, note: group.length === 1 ? 'Focus stays on this element.' : `Focus goes round ${group.length} elements, starting with this one.` });
      await page.evaluate((g) => (window as unknown as ProbeWindow).__legalizedKeyboard.release(g), group);
    }
  };

  /** Compare what is on screen with and without focus on each stop. */
  const look = async (): Promise<KeyboardRun['stoppedBy']> => {
    const shot = () => page.screenshot({ animations: 'disabled', timeout: 3_000 });
    for (const id of await page.evaluate(() => (window as unknown as ProbeWindow).__legalizedKeyboard.unclear())) {
      if (Date.now() > end) return 'limit';
      if (!(await page.evaluate((i) => (window as unknown as ProbeWindow).__legalizedKeyboard.blurred(i), id))) continue;
      const without = await shot();
      const focused = () => page.evaluate((i) => (window as unknown as ProbeWindow).__legalizedKeyboard.focused(i), id);
      if (!(await focused()) || !without.equals(await shot())) continue;
      // Scripts may draw their focus style a moment later.
      await page.waitForTimeout(150);
      if ((await focused()) && without.equals(await shot())) found.push({ rule: 'focus-not-visible', id, note: 'Screenshots with and without focus are identical.' });
    }
  };

  try {
    await page.evaluate(installProbe);
    stoppedBy = await walk();
    for (const id of await page.evaluate(() => (window as unknown as ProbeWindow).__legalizedKeyboard.covered()).then((c) => c.slice(0, MAX_COVERED)))
      found.push({ rule: 'focus-obscured', id, note: 'A bar or banner that stays on screen covers it when it gets focus.' });
    const finished = !stoppedBy;
    // A screenshot that hangs must not cost the findings so far.
    stoppedBy ??= await look().catch(() => 'limit' as const);
    // Only the DevTools command line API can list click listeners.
    const listed = await page
      .context()
      .newCDPSession(page)
      .then((cdp) =>
        cdp.send('Runtime.evaluate', { expression: `__legalizedKeyboard.unreached(getEventListeners, ${finished})`, includeCommandLineAPI: true, returnByValue: true }),
      )
      .catch(() => undefined);
    found.push(
      ...((listed?.result.value as typeof found | undefined) ??
        (await page.evaluate((f) => (window as unknown as ProbeWindow).__legalizedKeyboard.unreached(null, f), finished))),
    );
    for (const { rule, id, note } of found) {
      const node = await page.evaluate((i) => (window as unknown as ProbeWindow).__legalizedKeyboard.node(i), id);
      nodes.set(rule, [...(nodes.get(rule) ?? []), { ...node, note }]);
    }
  } catch {
    // The page navigated or closed. Findings already described still stand.
    stoppedBy = 'error';
  }
  return { stops, finished: !stoppedBy, ...(stoppedBy && { stoppedBy }), findings: [...nodes].map(([id, n]) => ({ id, nodes: n })) };
}
