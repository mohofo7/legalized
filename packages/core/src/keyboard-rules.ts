import type { ImpactValue } from 'axe-core';
import type { RawAlert } from './page.js';

/** What the keyboard test did. */
export interface KeyboardResult {
  /** Elements that Tab landed on. In a whole-site report, the total over all pages. */
  stops: number;
  /** Tab reached the end of the page and every stop was checked. If false, the rest of the page is not tested. */
  finished: boolean;
  /** "dialog": an open dialog kept focus and Escape did not close it. "limit": too many stops, or out of time. "error": the page broke the test off, for example by navigating away. */
  stoppedBy?: 'dialog' | 'limit' | 'error';
}

/** Raw outcome of testKeyboard(). buildReport turns the findings into issues and alerts. */
export interface KeyboardRun extends KeyboardResult {
  findings: RawAlert[];
}

export interface KeyboardRule {
  title: string;
  description: string;
  fix: string;
  impact: ImpactValue;
  wcag: string[];
}

/** Failures the keyboard test proves. What it cannot prove is an alert: see ALERT_RULES. */
export const KEYBOARD_RULES: Record<string, KeyboardRule> = {
  'keyboard-unreachable': {
    title: 'Control cannot be reached with the keyboard',
    description: 'Pressing Tab never gives this control focus, so people who do not use a mouse cannot use it.',
    fix: 'Use a real <button>, or <a href> for navigation. If it must stay a custom element, add tabindex="0" and handle Enter and Space. Do not call blur() when it gets focus.',
    impact: 'critical',
    wcag: ['2.1.1'],
  },
  'keyboard-trap': {
    title: 'Keyboard focus gets stuck',
    description: 'Once focus is here, Tab, Shift+Tab, Escape and the arrow keys do not move it away, so keyboard users cannot reach the rest of the page.',
    fix: 'Do not call preventDefault() on Tab in the keydown handler. If the control needs the Tab key, such as a code editor, let Escape release it and say so next to the control.',
    impact: 'critical',
    wcag: ['2.1.2'],
  },
  'focus-not-visible': {
    title: 'Keyboard focus is not visible',
    description: 'The screen looks exactly the same with and without focus on this element, so keyboard users cannot tell where they are.',
    fix: 'Remove outline: none, or add a clear :focus-visible style, for example outline: 3px solid with an offset. If the element is meant to be hidden, such as a link in a closed menu, take it out of the tab order with display: none, visibility: hidden or inert.',
    impact: 'serious',
    wcag: ['2.4.7'],
  },
};

/** One or two sentences on how far the keyboard test got. */
export function keyboardSummary(k: KeyboardResult, site = false): string {
  const stops = `Pressed Tab through the ${site ? 'pages' : 'page'} and landed on ${k.stops} element${k.stops === 1 ? '' : 's'}.`;
  if (k.finished) return stops;
  const why = {
    dialog: 'An open dialog, such as a cookie notice, kept the focus',
    limit: 'The test reached its limit of stops or time',
    error: 'The page interrupted the test',
  }[k.stoppedBy ?? 'error'];
  return `${stops} ${site ? 'On at least one page the test did not finish: ' + why[0]!.toLowerCase() + why.slice(1) : why}, so part of the ${site ? 'site' : 'page'} was not tested with the keyboard.`;
}
