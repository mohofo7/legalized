import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { mergeReports, scan, toMarkdown, type Report } from '../src/index.js';

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch({ executablePath: process.env.LEGALIZED_CHROMIUM });
});
afterAll(() => browser?.close());

const page = (body: string, head = '') => scan({ browser, html: `<!doctype html><html lang="en"><head><title>T</title>${head}</head><body><main><h1>T</h1>${body}</main></body></html>` });
const violation = (r: Report, id: string) => r.violations.find((v) => v.ruleId === id);
const alert = (r: Report, id: string) => r.alerts.find((v) => v.ruleId === id);
const where = (i?: { elements: { target: string[] }[] }) => (i?.elements ?? []).map((e) => e.target.join(' '));
const KEYBOARD = ['keyboard-unreachable', 'keyboard-trap', 'focus-not-visible', 'keyboard-skipped', 'keyboard-trap-exit', 'focus-obscured'];
const found = (r: Report) => [...r.violations, ...r.alerts].map((v) => v.ruleId).filter((id) => KEYBOARD.includes(id));

describe('controls Tab cannot reach', () => {
  it('fails a custom button that works with a mouse but never gets focus', async () => {
    const r = await page(`<button>Buy</button><div role="button" id="fake">Add to cart</div><script>fake.addEventListener('click', () => {})</script>`);
    const v = violation(r, 'keyboard-unreachable')!;
    expect(where(v)).toEqual(['#fake']);
    expect(v.wcag.map((c) => c.id)).toEqual(['2.1.1']);
    expect(v.laws.map((l) => l.id)).toEqual(expect.arrayContaining(['eu-eaa', 'us-ada-title-iii', 'ca-on-aoda']));
    expect(v.fix).toMatch(/<button>/);
    expect(r.laws.every((l) => l.failingCriteria.includes('2.1.1'))).toBe(true);
  });

  it('fails a control that throws focus away', async () => {
    expect(where(violation(await page(`<button id="a">A</button><button id="blur" onfocus="this.blur()">B</button><button id="c">C</button>`), 'keyboard-unreachable'))).toEqual(['#blur']);
  });

  it('only alerts when a native control was taken out of the tab order', async () => {
    const r = await page(`<a href="/x">X</a><button tabindex="-1" id="out">Clear</button><a href="/x" tabindex="-1">Same as X</a>`);
    expect(violation(r, 'keyboard-unreachable')).toBeUndefined();
    expect(where(alert(r, 'keyboard-skipped'))).toEqual(['#out']);
  });

  it('does not claim Tab skipped a control that appeared after Tab had passed', async () => {
    const r = await page(`<button id="late" style="visibility:hidden">Late</button><button id="off" disabled>Back</button><button id="a">A</button><button>B</button><script>a.onblur = () => { late.style.visibility = 'visible'; off.disabled = false; };</script>`);
    expect(found(r)).toEqual([]);
  });

  it('alerts on a plain element with a click listener', async () => {
    const r = await page(`<div id="card" style="cursor:pointer">Open</div><script>card.addEventListener('click', () => {})</script>`);
    expect(where(alert(r, 'click-not-keyboard'))).toEqual(['#card']);
  });

  it('accepts composite widgets, radio groups, disabled and hidden controls, and clickable wrappers', async () => {
    const r = await page(`
      <div role="tablist" aria-label="T"><button role="tab" aria-selected="true">1</button><button role="tab" aria-selected="false" tabindex="-1">2</button></div>
      <fieldset><legend>Size</legend><label><input type="radio" name="s" checked> S</label><label><input type="radio" name="s"> M</label></fieldset>
      <button disabled>Off</button><div role="button" aria-disabled="true">Off</div><div style="display:none"><div role="button">Hidden</div></div>
      <div id="wrap" style="cursor:pointer"><a href="/p">Product</a></div><script>wrap.addEventListener('click', () => {})</script>`);
    expect(found(r)).toEqual([]);
    expect(alert(r, 'click-not-keyboard')).toBeUndefined();
    expect(r.keyboard).toEqual({ stops: 3, finished: true });
  });
});

describe('keyboard traps', () => {
  const TRAP = `el.addEventListener('keydown', (e) => { if (e.key === 'Tab') e.preventDefault(); if (e.key === 'Escape' && window.esc) el.blur(); });`;

  it('fails a field that never lets go, then tests the rest of the page', async () => {
    const r = await page(`<button>A</button><label>Code <textarea id="el"></textarea></label><button id="z" onfocus="this.blur()">Z</button><button>End</button><script>${TRAP}</script>`);
    const v = violation(r, 'keyboard-trap')!;
    expect(where(v)).toEqual(['#el']);
    expect(v.wcag.map((c) => c.id)).toEqual(['2.1.2']);
    expect(v.impact).toBe('critical');
    expect(where(violation(r, 'keyboard-unreachable'))).toEqual(['#z']);
    expect(r.keyboard!.finished).toBe(true);
  });

  it('only alerts when Escape or Shift+Tab gets out', async () => {
    const r = await page(`<button>A</button><label>Code <textarea id="el"></textarea></label><button>Z</button><script>window.esc = true;${TRAP}</script>`);
    expect(violation(r, 'keyboard-trap')).toBeUndefined();
    expect(where(alert(r, 'keyboard-trap-exit'))).toEqual(['#el']);
  });

  it('does not call an open dialog a trap, and says the page behind it was not tested', async () => {
    const r = await page(`<button>Behind</button><div role="dialog" aria-modal="true" aria-label="Cookies" id="d"><button id="y">Yes</button><button id="n">No</button></div>
      <script>y.focus(); d.addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === y ? n : y).focus(); } });</script>`);
    expect(found(r)).toEqual([]);
    expect(r.keyboard).toEqual({ stops: 2, finished: false, stoppedBy: 'dialog' });
    expect(toMarkdown(r)).toMatch(/dialog/);
  });

  it('is patient with date fields, which take several Tab presses', async () => {
    expect(found(await page(`<label>When <input type="datetime-local"></label><button>Go</button>`))).toEqual([]);
  });
});

describe('focus nobody can see', () => {
  it('fails a control that looks the same with and without focus', async () => {
    const r = await page(`<a href="/a">Fine</a> <a href="/b" id="b">Hidden</a> <a href="/c" class="c">Own style</a>`, `<style>#b,.c{outline:none}.c{transition:background 1s}.c:focus{background:#ff0}</style>`);
    const v = violation(r, 'focus-not-visible')!;
    expect(where(v)).toEqual(['#b']);
    expect(v.wcag.map((c) => c.id)).toEqual(['2.4.7']);
  });

  it('fails focus that lands on something off screen, but accepts a skip link and a field with a caret', async () => {
    const r = await page(`<a href="#x" class="skip">Skip</a><label>Q <input style="outline:none"></label><a href="/m" id="menu" style="position:absolute;left:-9999px">Closed menu</a>`,
      `<style>.skip{position:absolute;left:-9999px}.skip:focus{left:0}</style>`);
    expect(where(violation(r, 'focus-not-visible'))).toEqual(['#menu']);
  });

  it('alerts when a sticky bar covers the focused element', async () => {
    const r = await page(`<div style="height:2000px"></div><a href="/a" id="a">Terms</a>`, `<style>.bar{position:fixed;left:0;right:0;bottom:0;height:80vh;background:#fff}</style><div class="bar">Cookies</div>`);
    expect(where(alert(r, 'focus-obscured'))).toEqual(['#a']);
    expect(violation(r, 'focus-not-visible')).toBeUndefined();
    expect(r.readiness!.items.find((i) => i.id === '2.4.11')).toMatchObject({ status: 'check', ruleIds: ['focus-obscured'] });
  });
});

describe('keyboard result in reports', () => {
  it('puts the findings on the page view and adds up a whole site', async () => {
    const html = `<!doctype html><html lang="en"><head><title>T</title></head><body><main><h1>T</h1><button id="b" style="outline:none">Buy</button></main></body></html>`;
    const r = await scan({ browser, html, pageView: true });
    expect(violation(r, 'focus-not-visible')!.elements[0]!.box!.width).toBeGreaterThan(10);
    const stuck: Report = { ...r, url: 'https://a.test/b', keyboard: { stops: 2, finished: false, stoppedBy: 'dialog' } };
    expect(mergeReports([r, stuck]).keyboard).toEqual({ stops: 3, finished: false, stoppedBy: 'dialog' });
    expect(toMarkdown(r)).toMatch(/pressed Tab/i);
  });
});
