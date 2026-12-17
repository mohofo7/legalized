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

import { isPrivateAddress } from '../src/index.js';
describe('isPrivateAddress', () => {
  it('flags private ranges', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1'])
      expect(isPrivateAddress(ip), ip).toBe(true);
  });
  it('allows public addresses', () => {
    for (const ip of ['8.8.8.8', '172.32.0.1', '151.101.0.223', '2606:4700::1111']) expect(isPrivateAddress(ip), ip).toBe(false);
  });
});
