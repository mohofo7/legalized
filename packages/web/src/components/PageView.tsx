'use client';
import type { Alert, Issue, PageView as Page } from '@legalized/core';
import { useEffect, useRef, useState } from 'react';
import { Element, Facts, IMPACT_LABEL } from './IssueItem';
import { LawSelect } from './LawFilter';

type Box = { x: number; y: number; width: number; height: number };
type Kind = 'issue' | 'bp' | 'alert';
interface Finding {
  id: string;
  kind: Kind;
  /** Tag on the screenshot and in the list: 3, B1, A2. */
  tag: string;
  v: Issue | Alert;
}
const KIND_NAME: Record<Kind, string> = { issue: 'Issue', bp: 'Best practice', alert: 'Alert' };
const TAG_H = 28;
const n0 = (x: number) => Math.round(x);
const nf = new Intl.NumberFormat('en');
const toFindings = (kind: Kind, prefix: string, vs: (Issue | Alert)[]): Finding[] => vs.map((v, i) => ({ id: `${kind}-${i + 1}`, kind, tag: `${prefix}${i + 1}`, v }));

/**
 * The page and its findings side by side: pick a finding to see it on the screenshot, or a mark to read its finding.
 * Without JS the lists are all shown, marks are links, and the screenshot layers still switch with radio buttons and :has().
 */
export function PageView({ page: p, title, legal, practice, alerts, laws }: { page: Page; title: string; legal: Issue[]; practice: Issue[]; alerts: Alert[]; laws: [string, string][] }) {
  const [law, setLaw] = useState('');
  const issues = toFindings('issue', '', legal).filter((f) => !law || f.v.laws.some((l) => l.id === law));
  const practices = law ? [] : toFindings('bp', 'B', practice);
  const checks = toFindings('alert', 'A', alerts);

  const [tab, setTab] = useState(!legal.length && !practice.length && alerts.length ? 'alerts' : 'issues');
  const [sel, setSel] = useState<{ id: string; k: number } | null>(null);
  /** A heading, landmark or focus stop picked from its list. */
  const [spot, setSpot] = useState<Box | null>(null);
  const root = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  /** The finding was just opened: bring it into view. */
  const reveal = useRef(false);

  const H = p.height;
  const inShot = (b?: Box): b is Box => !!b && b.y < H;

  // Links to a finding, from a mark or from elsewhere in the report, open it here instead of scrolling the page away.
  useEffect(() => {
    const go = (id: string, k = 0) => {
      if (!/^(issue|bp|alert)-\d+$/.test(id) || !document.getElementById(id)) return false;
      reveal.current = true;
      setTab(id.startsWith('alert') ? 'alerts' : 'issues');
      setSpot(null);
      setSel({ id, k });
      return true;
    };
    const onClick = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as globalThis.Element).closest('a[href^="#"]');
      if (a && go(a.getAttribute('href')!.slice(1), Number(a.getAttribute('data-k') ?? 0))) e.preventDefault();
    };
    go(location.hash.slice(1));
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  const all = [...issues, ...practices, ...checks];
  const selected = sel && all.find((f) => f.id === sel.id)?.v.elements[sel.k]?.box;
  const target = spot ?? selected;
  useEffect(() => {
    const f = frame.current;
    const svg = f?.querySelector('svg');
    if (f && svg && target) {
      const scale = svg.clientWidth / p.width;
      f.scrollTo((target.x + target.width / 2) * scale - f.clientWidth / 2, target.y * scale - f.clientHeight / 3);
    }
    if (sel && reveal.current) {
      reveal.current = false;
      const summary = document.getElementById(sel.id)?.closest('details')?.querySelector('summary');
      // Narrow screens dock the screenshot over the list, so put the finding at the top of what is left.
      const narrow = matchMedia('(width < 64rem)').matches;
      if (!narrow) root.current?.scrollIntoView({ block: 'nearest' });
      summary?.scrollIntoView({ block: narrow ? 'start' : 'nearest' });
      summary?.focus({ preventScroll: true });
    }
  }, [sel, target, p.width]);

  /** Marks for one layer. Tags that land on the same spot are laid out next to each other so none hides another. */
  const marks = (fs: Finding[]) => {
    const seen = new Map<string, number>();
    return fs.flatMap((f) =>
      f.v.elements.map((e, k) => {
        const b = e.box;
        if (!inShot(b)) return null;
        const w = Math.max(TAG_H, f.tag.length * 10 + 12);
        // Beside the element when there is room, so the tag covers less of the text above it.
        const left = b.x >= w + 2;
        const y0 = Math.max(0, n0(b.y) - (left ? 2 : TAG_H));
        const x0 = left ? n0(b.x) - w - 2 : Math.min(n0(b.x), p.width - w);
        const spotKey = `${left}:${n0(b.x / 8)}:${n0(y0 / 8)}`;
        const i = seen.get(spotKey) ?? 0;
        seen.set(spotKey, i + 1);
        const x = left ? x0 : Math.max(0, x0) + i * (w + 2);
        const y = left ? y0 + i * (TAG_H + 2) : y0;
        // Page-level findings (e.g. missing lang) cover the whole shot: a frame round everything adds nothing.
        const whole = b.width >= p.width * 0.9 && b.height >= H * 0.9;
        const on = sel?.id === f.id ? (sel.k === k ? ' is-on is-current' : ' is-on') : '';
        return (
          <a key={`${f.id}-${k}`} href={`#${f.id}`} data-k={k} className={`pv-mark pv-${f.kind}${on}`} aria-label={`${KIND_NAME[f.kind]} ${f.tag}: ${f.v.title}`}>
            {!whole && <rect className="pv-box" x={n0(b.x)} y={n0(b.y)} width={n0(Math.max(b.width, 4))} height={n0(Math.max(b.height, 4))} />}
            <rect className="pv-tag" x={x} y={y} width={w} height={TAG_H} />
            <text x={x + w / 2} y={y + 20}>
              {f.tag}
            </text>
          </a>
        );
      }),
    );
  };

  const list = (fs: Finding[]) => (
    <ul className="m-0 list-none border-t-2 border-ink p-0">
      {fs.map(({ id, kind, tag, v }) => {
        const n = v.elements.length;
        const open = sel?.id === id;
        const k = open ? sel.k : 0;
        return (
          <li key={id} className="border-b-2 border-ink">
            <details
              open={open}
              onToggle={(e) => {
                const now = e.currentTarget.open;
                if (now) setSpot(null);
                if (now && !open) reveal.current = true;
                setSel((s) => (now ? (s?.id === id ? s : { id, k: 0 }) : s?.id === id ? null : s));
              }}
            >
              <summary className="pv-finding">
                <span className={`pv-key pv-key-${kind}`} aria-hidden="true">
                  {tag}
                </span>
                <span className="min-w-0">
                  <span className="block font-bold">{v.title}</span>
                  <span className="block text-[0.875rem] text-ink/70">
                    {kind !== 'alert' && `${IMPACT_LABEL[v.impact ?? ''] ?? 'Unrated'}, `}
                    {nf.format(n)} element{n === 1 ? '' : 's'}
                    {kind === 'issue' && `, ${nf.format(v.laws.length)} law${v.laws.length === 1 ? '' : 's'}`}
                  </span>
                </span>
              </summary>
              {/* The id is inside, so a link to it opens the details even without JS. */}
              <div id={id} className="flex flex-col gap-5 px-3 pt-2 pb-5 text-[0.9375rem]">
                <div>
                  <div className="flex min-h-9 items-center justify-between gap-3">
                    <h4 className="m-0 font-bold" aria-live="polite">
                      Where{n > 1 && <span className="js-only">: element {nf.format(k + 1)} of {nf.format(n)}</span>}
                    </h4>
                    {n > 1 && (
                      <span className="js-only flex gap-1">
                        <Step label="Previous element" d="M13 4 7 10l6 6" onClick={() => setSel({ id, k: (k + n - 1) % n })} />
                        <Step label="Next element" d="m7 4 6 6-6 6" onClick={() => setSel({ id, k: (k + 1) % n })} />
                      </span>
                    )}
                  </div>
                  {open && !inShot(v.elements[k]?.box) && (
                    <p className="js-only m-0 mt-3 text-[0.9375rem] font-bold">Not on the screenshot: this element is hidden, or too far down the page.</p>
                  )}
                  <ol className="pv-els m-0 list-none p-0">
                    {v.elements.map((e, i) => (
                      <Element key={i} e={e} className={i === k ? 'is-current' : ''} />
                    ))}
                  </ol>
                </div>
                <Facts v={v} />
              </div>
            </details>
          </li>
        );
      })}
    </ul>
  );

  const order = p.focusOrder.filter((f) => f.box.y < H);
  const locate = (b: Box) => () => {
    setSel(null);
    setSpot({ ...b });
  };
  const views: [string, string, number][] = [
    ['issues', 'Issues', issues.length + practices.length],
    ['alerts', 'Alerts', checks.length],
    ['structure', 'Structure', p.headings.length + p.landmarks.length],
    ['order', 'Tab order', p.focusOrder.length],
  ];

  return (
    <section ref={root} className="pageview" aria-labelledby="pv-title">
      <h2 id="pv-title" className="sr-only">
        Findings on the page
      </h2>
      <div className="pv-panel">
        <fieldset className="pv-switch">
          <legend className="sr-only">Show on the screenshot</legend>
          {views.map(([key, label, n]) => (
            <label key={key}>
              <input
                type="radio"
                name="pv"
                value={key}
                id={`pv-${key}`}
                checked={tab === key}
                onChange={() => {
                  setTab(key);
                  setSel(null);
                  setSpot(null);
                }}
              />
              <span>
                <b>{nf.format(n)}</b> {label}
              </span>
            </label>
          ))}
        </fieldset>
        <div className="pv-scroll">
          <div className="pv-pane pv-pane-issues">
            <h3 className="m-0 mb-1 text-title">Breaches a law</h3>
            <p className="m-0 mb-4 text-[0.9375rem]">Proven failures. Pick one to see it on the page, the laws it breaches and how to fix it.</p>
            {legal.length > 1 && (
              <LawSelect
                laws={laws}
                value={law}
                onChange={(l) => {
                  setLaw(l);
                  setSel(null);
                }}
              >
                {law ? `${issues.length} of ${legal.length} issues` : ''}
              </LawSelect>
            )}
            {legal.length ? (
              list(issues)
            ) : (
              <p className="m-0">
                Automated checks found no failures that breach the selected laws. Work through the alerts to check by hand and test with a keyboard and a
                screen reader before claiming conformance.
              </p>
            )}
            {practices.length > 0 && (
              <>
                <h3 className="m-0 mt-8 mb-1 text-title">Best practices</h3>
                <p className="m-0 mb-4 text-[0.9375rem]">Not legal requirements on their own, but they make the page easier to use with assistive technology.</p>
                {list(practices)}
              </>
            )}
          </div>
          <div className="pv-pane pv-pane-alerts">
            <h3 id="alerts-title" className="m-0 mb-1 text-title">
              Alerts: check by hand
            </h3>
            <p className="m-0 mb-4 text-[0.9375rem]">
              Not proven failures. Each is a common barrier that no automated tool can decide. If a check fails, it breaches the WCAG criteria and laws
              listed.
            </p>
            {checks.length ? list(checks) : <p className="m-0">Nothing was flagged. Keyboard and screen reader testing is still needed.</p>}
          </div>
          <div className="pv-pane pv-pane-structure">
            <h3 className="m-0 mb-1 text-title">Headings</h3>
            <p className="m-0 mb-4 text-[0.9375rem]">The outline screen reader users skim the page by.</p>
            {p.headings.length ? (
              <ol className="pv-rows">
                {p.headings.map((h, i) => (
                  <li key={i} className={`lv-${h.level}`}>
                    <button type="button" onClick={locate(h.box)}>
                      <span className="lv">H{h.level}</span> {h.text || <em>(empty heading)</em>}
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="m-0">No headings found. Screen reader users cannot skim this page by section.</p>
            )}
            <h3 className="m-0 mt-8 mb-1 text-title">Landmarks</h3>
            <p className="m-0 mb-4 text-[0.9375rem]">Regions screen reader users can jump to, outlined in blue on the page.</p>
            {p.landmarks.length ? (
              <ul className="pv-rows">
                {p.landmarks.map((l, i) => (
                  <li key={i}>
                    <button type="button" onClick={locate(l.box)}>
                      <span className="font-bold">{l.role}</span> {l.label}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0">No landmarks found.</p>
            )}
          </div>
          <div className="pv-pane pv-pane-order">
            <h3 className="m-0 mb-1 text-title">Tab order</h3>
            <p className="m-0 mb-4 text-[0.9375rem]">
              {nf.format(p.focusOrder.length)} elements can take keyboard focus, in this order. Check the order follows the visual layout. Controls that Tab could not
              reach, or where focus got stuck or could not be seen, are listed under Issues and Alerts.
            </p>
            <ol className="pv-rows">
              {p.focusOrder.map((f, i) => (
                <li key={i}>
                  <button type="button" onClick={locate(f.box)}>
                    <span className="lv">{i + 1}</span> {f.name}
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
      <div ref={frame} className="pv-frame" tabIndex={0} role="group" aria-label={`Screenshot of ${title}, ${nf.format(p.width)} pixels wide`}>
        <svg className={`pv-svg${sel ? ' has-sel' : ''}`} viewBox={`0 0 ${p.width} ${H}`} width={p.width} height={H} xmlns="http://www.w3.org/2000/svg">
          <image href={p.screenshot} x={0} y={0} width={p.width} height={H} />
          <g className="pv-layer pv-layer-issues">{marks([...practices, ...issues])}</g>
          <g className="pv-layer pv-layer-alerts">{marks(checks)}</g>
          <g className="pv-layer pv-layer-structure" aria-hidden="true">
            {p.landmarks
              .filter((l) => l.box.y < H)
              .map((l, i) => {
                const text = l.label ? `${l.role}: ${l.label}` : l.role;
                return (
                  <g key={`l${i}`}>
                    <rect className="pv-landmark" x={l.box.x + 1} y={l.box.y + 1} width={Math.max(l.box.width - 2, 2)} height={Math.max(l.box.height - 2, 2)} />
                    <rect className="pv-ltag" x={l.box.x} y={l.box.y} width={text.length * 8 + 12} height={22} />
                    <text className="pv-ltext" x={l.box.x + 6} y={l.box.y + 16}>
                      {text}
                    </text>
                  </g>
                );
              })}
            {p.headings
              .filter((h) => h.box.y < H)
              .map((h, i) => {
                const tx = Math.max(0, h.box.x - 34);
                return (
                  <g key={`h${i}`}>
                    <rect className="pv-heading" x={h.box.x - 2} y={h.box.y - 2} width={h.box.width + 4} height={h.box.height + 4} />
                    <rect className="pv-htag" x={tx} y={h.box.y} width={32} height={22} />
                    <text className="pv-htext" x={tx + 16} y={h.box.y + 16}>
                      H{h.level}
                    </text>
                  </g>
                );
              })}
          </g>
          <g className="pv-layer pv-layer-order" aria-hidden="true">
            <polyline className="pv-path" points={order.map((f) => `${f.box.x + 2},${f.box.y + f.box.height / 2}`).join(' ')} />
            {order.map((f, i) => (
              <g key={i}>
                <circle className="pv-dot" cx={f.box.x + 2} cy={f.box.y + f.box.height / 2} r={14} />
                <text className="pv-dtext" x={f.box.x + 2} y={f.box.y + f.box.height / 2 + 5}>
                  {i + 1}
                </text>
              </g>
            ))}
          </g>
          {spot && <rect className="pv-spot" x={spot.x - 6} y={spot.y - 6} width={spot.width + 12} height={spot.height + 12} />}
        </svg>
        {H >= 8000 && <p className="m-0 p-4 text-[0.9375rem]">The screenshot stops at 8,000 pixels. Elements further down are in the list but not marked.</p>}
      </div>
    </section>
  );
}

const Step = ({ label, d, onClick }: { label: string; d: string; onClick: () => void }) => (
  <button type="button" aria-label={label} onClick={onClick} className="grid size-9 cursor-pointer place-items-center border-2 border-ink hover:bg-ink hover:text-paper">
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
      <path d={d} />
    </svg>
  </button>
);
