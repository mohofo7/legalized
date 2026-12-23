/**
 * Functions that run inside the scanned page (Playwright page.evaluate, or chrome.scripting.executeScript).
 * Each must be self-contained: no imports, no references to module scope, because only its source text is sent.
 */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A finding from collectAlerts or the keyboard test: a rule id and the elements it flagged. */
export interface RawAlert {
  id: string;
  nodes: { target: string[]; html: string; note?: string; box?: Box }[];
}

export interface PageMap {
  /** Document size in CSS px. */
  width: number;
  height: number;
  /** Box for each requested selector path, in document coordinates; null if not found or not visible. */
  boxes: (Box | null)[];
  headings: { level: number; text: string; box: Box }[];
  landmarks: { role: string; label: string; box: Box }[];
  /** Keyboard focus order: positive tabindex first, then DOM order. */
  focusOrder: { name: string; box: Box }[];
}

/**
 * Flag things a person must check by hand: patterns that are often barriers but that no tool can decide.
 * Runs in the page. Returns raw findings; buildReport turns them into alerts with WCAG, laws and how to verify.
 */
export function collectAlerts(): RawAlert[] {
  const MAX = 25;
  const sel = (el: Element): string => {
    if (el.id && document.querySelectorAll('#' + CSS.escape(el.id)).length === 1) return '#' + CSS.escape(el.id);
    const parts: string[] = [];
    let e: Element | null = el;
    while (e && e !== document.documentElement) {
      if (e.id && document.querySelectorAll('#' + CSS.escape(e.id)).length === 1) {
        parts.unshift('#' + CSS.escape(e.id));
        break;
      }
      const tag = e.tagName.toLowerCase();
      const parent: Element | null = e.parentElement;
      const same = parent ? [...parent.children].filter((c) => c.tagName === e!.tagName) : [];
      parts.unshift(same.length > 1 ? `${tag}:nth-of-type(${same.indexOf(e) + 1})` : tag);
      e = parent;
    }
    return parts.join(' > ') || 'html';
  };
  const snip = (el: Element) => {
    const h = el.outerHTML;
    const end = h.indexOf('>') + 1;
    return h.length > 300 ? h.slice(0, Math.max(end, 300)) + '…' : h;
  };
  const visible = (el: Element) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
  };
  const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  const out = new Map<string, RawAlert['nodes']>();
  const add = (id: string, el: Element, note?: string) => {
    const list = out.get(id) ?? [];
    if (list.length < MAX) list.push({ target: [sel(el)], html: snip(el), note });
    out.set(id, list);
  };
  const all = <T extends Element = HTMLElement>(q: string) => [...document.querySelectorAll<T>(q)];

  // Images: alt text that is present but probably useless.
  for (const img of all<HTMLImageElement>('img[alt], input[type=image][alt], area[alt]')) {
    const alt = (img.getAttribute('alt') ?? '').trim();
    if (!alt) continue;
    if (
      /\.(png|jpe?g|gif|svg|webp|avif|bmp)$/i.test(alt) ||
      /^(image|img|photo|picture|graphic|icon|logo|banner|spacer|untitled|dsc_?\d+|img_?\d+)$/i.test(alt) ||
      /^(an? )?(image|picture|photo|graphic) of\b/i.test(alt)
    )
      add('alt-suspicious', img, `alt="${alt}"`);
    else if (alt.length > 150) add('alt-long', img, `${alt.length} characters`);
  }

  // Links.
  const links = all<HTMLAnchorElement>('a[href]').filter(visible);
  const VAGUE = /^(click here|here|click|more|read more|learn more|more info(rmation)?|details|link|this|go|continue|see more|view more)[.…!]*$/i;
  for (const a of links) {
    const name = (a.getAttribute('aria-label') ?? text(a)).trim();
    if (VAGUE.test(name) && !a.getAttribute('aria-labelledby') && !a.getAttribute('aria-describedby')) add('link-vague', a, `“${name}”`);
    if (a.target === '_blank' && !/new (tab|window)|opens|external/i.test(name + ' ' + (a.title ?? ''))) add('link-new-window', a);
    if (/\.(pdf|docx?|xlsx?|pptx?|odt|ods|odp|rtf|epub)(\?|#|$)/i.test(a.getAttribute('href') ?? '')) add('link-document', a);
  }
  for (let i = 1; i < links.length; i++) {
    const a = links[i - 1]!;
    const b = links[i]!;
    if (a.href === b.href && a.parentElement === b.parentElement && !a.href.endsWith('#')) add('link-redundant', b, `Same address as the link before it: ${a.getAttribute('href')}`);
  }

  // Headings.
  const headings = all('h1,h2,h3,h4,h5,h6,[role=heading]').filter(visible);
  if (!headings.length && text(document.body).length > 200) add('heading-none', document.body);
  for (const p of all('p, div')) {
    if (!visible(p) || p.children.length > 1 || p.closest('h1,h2,h3,h4,h5,h6,[role=heading],button,a,label,li,td,th,nav')) continue;
    const t = text(p);
    // Headings are short phrases: skip sentences, labels ("Total: 3") and anything over 8 words.
    if (t.length < 3 || t.length > 60 || /[.:,;!?]$|:\s/.test(t) || t.split(' ').length > 8) continue;
    if (p.tagName === 'DIV' && p.children.length) continue;
    const child = p.children[0] && text(p.children[0]) === t ? p.children[0] : null;
    if (p.children[0] && !child) continue;
    const s = getComputedStyle(child ?? p);
    const base = parseFloat(getComputedStyle(document.body).fontSize) || 16;
    const big = parseFloat(s.fontSize) >= base * 1.25;
    const bold = parseInt(s.fontWeight, 10) >= 600;
    if ((big && bold) || (child && /^(B|STRONG)$/.test(child.tagName))) add('heading-possible', p, `“${t}”`);
  }

  // Media.
  for (const m of all<HTMLMediaElement>('video[autoplay], audio[autoplay]')) add('media-autoplay', m);
  for (const m of all('video, audio, iframe[src*="youtube"], iframe[src*="youtu.be"], iframe[src*="vimeo"], iframe[src*="wistia"], iframe[src*="dailymotion"]')) add('media-alternatives', m);

  // Forms.
  for (const f of all<HTMLInputElement>('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset]):not([type=image]), select, textarea')) {
    if (!f.title || f.getAttribute('aria-label') || f.getAttribute('aria-labelledby') || f.labels?.length) continue;
    add('label-title-only', f, `title="${f.title}"`);
  }
  const radios = new Map<string, HTMLInputElement[]>();
  for (const r of all<HTMLInputElement>('input[type=radio][name], input[type=checkbox][name]')) {
    const k = r.type + ':' + r.name;
    radios.set(k, [...(radios.get(k) ?? []), r]);
  }
  for (const group of radios.values())
    if (group.length > 1 && !group[0]!.closest('fieldset, [role=radiogroup], [role=group]')) add('group-no-fieldset', group[0]!, `${group.length} options named “${group[0]!.name}”`);

  // Tables with no header cells: either a layout table (fine if role=presentation) or a data table missing headers.
  for (const t of all<HTMLTableElement>('table')) {
    if (t.matches('[role=presentation],[role=none]') || t.querySelector('th, [role=columnheader], [role=rowheader]') || t.rows.length < 2) continue;
    add('table-no-headers', t);
  }

  // Mouse-only interaction.
  for (const el of all('[onclick]:not(a):not(button):not(input):not(select):not(textarea):not(summary):not([tabindex]):not([role])')) add('click-not-keyboard', el);
  for (const el of all('[onmouseover]:not([onfocus]), [onmouseenter]:not([onfocus])')) add('hover-not-keyboard', el);

  // CAPTCHA.
  for (const el of all('img, iframe, div')) {
    const hay = `${el.getAttribute('src') ?? ''} ${el.getAttribute('alt') ?? ''} ${el.className}`;
    if (/captcha/i.test(hay) && !el.parentElement?.closest('[class*=captcha i]')) add('captcha', el);
  }

  // Text presentation.
  for (const el of all('p, li, td, div')) {
    if (el.children.length > 3 || !visible(el)) continue;
    const t = text(el);
    const s = getComputedStyle(el);
    if (s.textAlign === 'justify' && t.length > 150) add('text-justified', el);
    if (t.length > 0 && parseFloat(s.fontSize) < 10 && !el.closest('[aria-hidden=true]')) add('text-tiny', el, `${s.fontSize}`);
  }

  return [...out].map(([id, nodes]) => ({ id, nodes }));
}

/**
 * Measure the page for visual overlays: boxes for given elements, headings, landmarks and keyboard focus order.
 * Runs in the page. Coordinates are document coordinates in CSS px.
 */
export function mapPage(targets: string[][]): PageMap {
  const box = (el: Element) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), width: Math.round(r.width), height: Math.round(r.height) };
  };
  const shown = (el: Element) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
  };
  const find = (path: string[]) => {
    let root: Document | ShadowRoot = document;
    let el: Element | null = null;
    for (const s of path) {
      try {
        el = root.querySelector(s);
      } catch {
        return null;
      }
      if (!el) return null;
      root = el.shadowRoot ?? root;
    }
    return el;
  };
  const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const name = (el: Element) =>
    (el.getAttribute('aria-label') ||
      (el.getAttribute('aria-labelledby') ?? '')
        .split(/\s+/)
        .map((id) => (id ? text(document.getElementById(id) ?? document.createElement('i')) : ''))
        .join(' ')
        .trim() ||
      '') as string;

  const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading]')].filter(shown).map((h) => ({
    level: /^H\d$/.test(h.tagName) ? Number(h.tagName[1]) : Number(h.getAttribute('aria-level')) || 2,
    text: name(h) || text(h),
    box: box(h),
  }));

  const LANDMARK: Record<string, string> = { HEADER: 'banner', NAV: 'navigation', MAIN: 'main', FOOTER: 'contentinfo', ASIDE: 'complementary', FORM: 'form', SECTION: 'region', SEARCH: 'search' };
  const landmarks = [...document.querySelectorAll('header,nav,main,footer,aside,form,section,search,[role]')]
    .filter(shown)
    .map((el) => {
      let role = el.getAttribute('role') ?? LANDMARK[el.tagName] ?? '';
      const label = name(el);
      // header/footer are landmarks only at page level; section/form only when named.
      if (!el.getAttribute('role')) {
        if ((el.tagName === 'HEADER' || el.tagName === 'FOOTER') && el.parentElement?.closest('article,aside,main,nav,section')) role = '';
        if ((el.tagName === 'SECTION' || el.tagName === 'FORM') && !label) role = '';
      }
      return { role, label, box: box(el) };
    })
    .filter((l) => ['banner', 'navigation', 'main', 'contentinfo', 'complementary', 'form', 'region', 'search'].includes(l.role));

  const FOCUSABLE = 'a[href],button,input:not([type=hidden]),select,textarea,summary,iframe,[tabindex],[contenteditable=""],[contenteditable=true],audio[controls],video[controls]';
  const focusable = [...document.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled && !el.closest('[inert],[aria-hidden=true]') && shown(el),
  );
  const positive = focusable.filter((el) => el.tabIndex > 0).sort((a, b) => a.tabIndex - b.tabIndex);
  const focusOrder = [...positive, ...focusable.filter((el) => el.tabIndex === 0)].map((el) => ({
    name: name(el) || text(el) || el.getAttribute('alt') || el.getAttribute('title') || (el as HTMLInputElement).placeholder || el.tagName.toLowerCase(),
    box: box(el),
  }));

  return {
    width: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
    boxes: targets.map((t) => {
      const el = find(t);
      return el && getComputedStyle(el).display !== 'none' ? box(el) : null;
    }),
    headings,
    landmarks,
    focusOrder,
  };
}
