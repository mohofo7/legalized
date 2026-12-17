import { describe, expect, it } from 'vitest';
import { LAWS, WCAG, lawsForCriterion, scFromAxeTag } from '../src/index.js';

const ids = (sc: string) => lawsForCriterion(sc).map((l) => l.id).sort();

describe('scFromAxeTag', () => {
  it('parses criterion tags', () => {
    expect(scFromAxeTag('wcag143')).toBe('1.4.3');
    expect(scFromAxeTag('wcag1410')).toBe('1.4.10');
    expect(scFromAxeTag('wcag258')).toBe('2.5.8');
  });
  it('ignores level and other tags', () => {
    for (const t of ['wcag2aa', 'wcag21a', 'wcag22aa', 'best-practice', 'cat.color', 'wcag999']) expect(scFromAxeTag(t)).toBeNull();
  });
});

describe('law mapping', () => {
  it('has 87 WCAG 2.2 criteria (86 + obsolete 4.1.1)', () => {
    expect(Object.keys(WCAG)).toHaveLength(87);
  });

  it('WCAG 2.0 A criterion breaches every law', () => {
    expect(ids('1.1.1')).toEqual(LAWS.map((l) => l.id).sort());
  });

  it('WCAG 2.1 AA criterion skips WCAG 2.0 laws (Section 508, AODA)', () => {
    expect(ids('1.4.11')).not.toContain('us-section-508');
    expect(ids('1.4.11')).not.toContain('ca-on-aoda');
    expect(ids('1.4.11')).toContain('eu-eaa');
  });

  it('WCAG 2.2 target size is only required by Québec today', () => {
    expect(ids('2.5.8')).toEqual(['ca-qc-sgqri-008']);
  });

  it('AODA and Québec exempt live captions', () => {
    expect(ids('1.2.4')).not.toContain('ca-on-aoda');
    expect(ids('1.2.4')).not.toContain('ca-qc-sgqri-008');
    expect(ids('1.2.4')).toContain('us-section-508');
  });

  it('AAA criteria are not legal requirements except where a law adds them', () => {
    expect(ids('1.4.6')).toEqual([]);
    expect(ids('2.3.2')).toEqual(['ca-qc-sgqri-008']);
  });

  it('4.1.1 Parsing applies to 2.0/2.1 laws only', () => {
    expect(ids('4.1.1')).toContain('us-section-508');
  });
});
