import type { Issue, Report } from '@legalized/core';

type Box = { x: number; y: number; width: number; height: number };
const n0 = (x: number) => Math.round(x);
const nf = new Intl.NumberFormat('en');

const VIEWS = [
  ['issues', 'Issues'],
  ['alerts', 'Alerts'],
  ['structure', 'Structure'],
  ['order', 'Keyboard order'],
] as const;

/** Annotated screenshot with switchable layers. Plain HTML and SVG; the switch is radio buttons and CSS :has(), so it works without JS. */
export function PageView({ report: r, legal }: { report: Report; legal: Issue[] }) {
  const p = r.page;
  if (!p) return null;
  const H = p.height;
  const inShot = (b?: { y: number }) => !!b && b.y < H;

  const marker = (key: string, href: string, label: string, text: string, kind: 'issue' | 'alert', b: Box) => {
    const w = Math.max(24, text.length * 9 + 10);
    const mx = Math.max(0, b.x - 6);
    const my = Math.max(0, b.y - 26);
    // Page-level findings (e.g. missing lang) cover the whole shot: a frame round everything adds nothing.
    const whole = b.width >= p.width * 0.9 && b.height >= H * 0.9;
    return (
      <a key={key} href={`#${href}`} className={`pv-mark pv-${kind}`} aria-label={label}>
        {!whole && <rect className="pv-box" x={n0(b.x)} y={n0(b.y)} width={n0(Math.max(b.width, 4))} height={n0(Math.max(b.height, 4))} />}
        <rect className="pv-tag" x={n0(mx)} y={n0(my)} width={w} height={24} />
        <text x={n0(mx + w / 2)} y={n0(my + 17)}>
          {text}
        </text>
      </a>
    );
  };

  const issueMarks = legal.flatMap((v, i) =>
    v.elements.filter((e) => inShot(e.box)).map((e, k) => marker(`i${i}-${k}`, `issue-${i + 1}`, `Issue ${i + 1}: ${v.title}`, String(i + 1), 'issue', e.box!)),
  );
  const alertMarks = r.alerts.flatMap((a, i) =>
    a.elements.filter((e) => inShot(e.box)).map((e, k) => marker(`a${i}-${k}`, `alert-${i + 1}`, `Alert A${i + 1}: ${a.title}`, `A${i + 1}`, 'alert', e.box!)),
  );
  const order = p.focusOrder.filter((f) => f.box.y < H);
  const counts: Record<string, number | undefined> = { issues: issueMarks.length, alerts: alertMarks.length };

  return (
    <section className="pageview border-b-2 border-ink px-6 py-12 lg:px-8 lg:py-16" aria-labelledby="pv-title">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h2 id="pv-title" className="m-0 text-headline">
          Page view
        </h2>
        <fieldset className="pv-switch">
          <legend className="sr-only">Show on the screenshot</legend>
          {VIEWS.map(([k, label], i) => (
            <label key={k}>
              <input type="radio" name="pv" value={k} id={`pv-${k}`} defaultChecked={i === 0} />
              <span>
                {label}
                {counts[k] !== undefined && ` (${counts[k]})`}
              </span>
            </label>
          ))}
        </fieldset>
      </div>
      <p className="pv-note pv-note-issues">Each numbered tag marks an element that breaches a law. Select it to jump to the issue and its fix.</p>
      <p className="pv-note pv-note-alerts">Each outlined label marks something to check by hand. Select it to see how.</p>
      <p className="pv-note pv-note-structure">
        Landmarks are outlined in blue, headings in black with their level. The outline below is what screen reader users navigate by.
      </p>
      <p className="pv-note pv-note-order">
        {nf.format(p.focusOrder.length)} elements receive keyboard focus, numbered in Tab order. Check the order follows the visual layout.
      </p>
      <div className="pv-frame" tabIndex={0} role="group" aria-label={`Screenshot of ${r.title || r.url}, ${nf.format(p.width)} pixels wide`}>
        <svg className="pv-svg" viewBox={`0 0 ${p.width} ${H}`} width={p.width} height={H} xmlns="http://www.w3.org/2000/svg">
          <image href={p.screenshot} x={0} y={0} width={p.width} height={H} />
          <g className="pv-layer pv-layer-issues">{issueMarks}</g>
          <g className="pv-layer pv-layer-alerts">{alertMarks}</g>
          <g className="pv-layer pv-layer-structure" aria-hidden="true">
            {p.landmarks
              .filter((l) => l.box.y < H)
              .map((l, i) => {
                const text = l.label ? `${l.role}: ${l.label}` : l.role;
                return (
                  <g key={`l${i}`}>
                    <rect className="pv-landmark" x={l.box.x + 1} y={l.box.y + 1} width={Math.max(l.box.width - 2, 2)} height={Math.max(l.box.height - 2, 2)} />
                    <rect className="pv-ltag" x={l.box.x} y={l.box.y} width={text.length * 7.5 + 12} height={20} />
                    <text className="pv-ltext" x={l.box.x + 6} y={l.box.y + 14}>
                      {text}
                    </text>
                  </g>
                );
              })}
            {p.headings
              .filter((h) => h.box.y < H)
              .map((h, i) => {
                const tx = Math.max(0, h.box.x - 30);
                return (
                  <g key={`h${i}`}>
                    <rect className="pv-heading" x={h.box.x - 2} y={h.box.y - 2} width={h.box.width + 4} height={h.box.height + 4} />
                    <rect className="pv-htag" x={tx} y={h.box.y} width={28} height={20} />
                    <text className="pv-htext" x={tx + 14} y={h.box.y + 14}>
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
                <circle className="pv-dot" cx={f.box.x + 2} cy={f.box.y + f.box.height / 2} r={12} />
                <text className="pv-dtext" x={f.box.x + 2} y={f.box.y + f.box.height / 2 + 4}>
                  {i + 1}
                </text>
              </g>
            ))}
          </g>
        </svg>
      </div>
      {H >= 8000 && <p className="mt-3 text-[0.9375rem] text-ink/70">The screenshot stops at 8,000 pixels. Elements further down are listed below but not marked.</p>}
      <div className="pv-outline">
        <h3 className="m-0 mb-2 text-title">Heading outline</h3>
        {p.headings.length ? (
          <ol>
            {p.headings.map((h, i) => (
              <li key={i} className={`lv-${h.level}`}>
                <span className="lv">H{h.level}</span> {h.text || <em>(empty heading)</em>}
              </li>
            ))}
          </ol>
        ) : (
          <p>No headings found. Screen reader users cannot skim this page by section.</p>
        )}
      </div>
    </section>
  );
}
