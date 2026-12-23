import { expect, it } from 'vitest';
import { blocksToHtml, blocksToMarkdown, buildReport, fillBlocks, KEYBOARD_RULES, mergeReports, regulatorPack, type PackKind, type Report } from '../src/index.js';

const rule = (id: string, impact: string | null, tags: string[], help: string) => ({
  id, impact, tags, help, description: help, helpUrl: 'https://example.org',
  nodes: [{ target: ['x'], html: `<${id}>`, any: [], all: [], none: [] }],
});
const report = (violations: unknown[], incomplete: unknown[] = []): Report =>
  buildReport({ url: 'https://shop.com/cart', timestamp: '2026-12-23T10:00:00Z', testEngine: { name: 'axe-core', version: '4.11.0' }, violations, incomplete, passes: [] } as never);

const image = rule('image-alt', 'critical', ['wcag2a', 'wcag111'], 'Images must have alternative text');
const target = rule('target-size', 'serious', ['wcag22aa', 'wcag258'], 'Targets must be large enough');
const lang = rule('html-has-lang', 'serious', ['wcag2a', 'wcag311'], '<html> element must have a lang | attribute');
const md = (r: Report, kind: PackKind, doc: 'statement' | 'plan') => blocksToMarkdown(regulatorPack(r, kind)[doc]);

it('lists only what the chosen law requires, in plain words', () => {
  const r = report([image, target]);
  expect(md(r, 'eaa', 'statement')).toContain('Some images or icons have no text description');
  expect(md(r, 'eaa', 'statement')).toContain('EN 301 549 V3.2.1 (WCAG 2.1 Level AA)');
  expect(md(r, 'eaa', 'statement')).not.toContain('2.5.8');
  expect(md(r, 'psbar', 'statement')).toContain('WCAG 2.5.8');
  expect(md(r, 'psbar', 'statement')).toContain('partially compliant with WCAG 2.2 Level AA');
  expect(md(r, 'eaa', 'plan')).toMatch(/\| critical \| Makes it impossible[^|]*\| 1 \|/);
  expect(md(r, 'eaa', 'plan')).toMatch(/\| serious \|[^|]*\| 0 \|/);
});

it('describes everything the keyboard test can prove in plain words', () => {
  const findings = Object.keys(KEYBOARD_RULES).map((id) => ({ id, nodes: [{ target: ['x'], html: '<x>' }] }));
  const axe = { url: 'https://shop.com/', timestamp: '2026-12-23T10:00:00Z', testEngine: { name: 'axe-core', version: '4.11.0' }, violations: [], incomplete: [], passes: [] } as never;
  const text = md(buildReport(axe, { keyboard: { stops: 1, finished: true, findings } }), 'eaa', 'statement');
  for (const id of ['2.1.1', '2.1.2', '2.4.7']) expect(text).toContain(`WCAG ${id}`);
  expect(text).not.toContain('does not meet the requirement');
});

it('never claims compliance when the scan finds nothing', () => {
  for (const kind of ['eaa', 'wad', 'psbar', 'general'] as const) {
    const text = md(report([]), kind, 'statement');
    expect(text).toMatch(/is \[TO CONFIRM: fully, partially or not\] compliant/);
    expect(text).not.toMatch(/ is (fully )?compliant/);
  }
});

it('keeps alerts apart from proven problems', () => {
  const plan = md(report([], [image]), 'eaa', 'plan');
  expect(plan).toContain('Still to check by hand');
  expect(plan).toContain('The automated scan found no failures.');
  expect(md(report([], [image]), 'eaa', 'statement')).not.toContain('Some images');
});

it('names the pages of a whole-site scan, and the ones it could not test', () => {
  const one = report([image]);
  const site = mergeReports([one, { ...one, url: 'https://shop.com/pay' }], { skipped: [{ url: 'https://shop.com/x', reason: 'HTTP 500' }] });
  const plan = md(site, 'eaa', 'plan');
  expect(plan).toContain('https://shop.com/cart, https://shop.com/pay');
  expect(plan).toContain('https://shop.com/x (HTTP 500)');
});

it('fills in details as text, and escapes them in both formats', () => {
  const blocks = fillBlocks(regulatorPack(report([lang]), 'eaa').plan, { organization: 'A&B $& <script>', fixBy: '1 March 2027' });
  const html = blocksToHtml(blocks);
  expect(html).toContain('A&amp;B $&amp; &lt;script&gt;');
  expect(html).toContain('<mark>[TO CONFIRM: email, phone or contact form]</mark>');
  expect(html).toContain('<td>1 March 2027</td>');
  expect(html).not.toContain('<script');
  expect(html).toMatch(/<a href="https:\/\/shop\.com\/cart">/);
  expect(blocksToMarkdown(blocks)).toContain('\\<html> element must have a lang \\| attribute');
});

it('refuses a law the scan did not cover', () => {
  const r = report([image]);
  expect(() => regulatorPack({ ...r, laws: r.laws.filter((l) => l.jurisdiction === 'US') }, 'eaa')).toThrow(/does not cover/);
});
