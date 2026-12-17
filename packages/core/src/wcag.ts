export type WcagLevel = 'A' | 'AA' | 'AAA';
export type WcagVersion = '2.0' | '2.1' | '2.2';

export interface SuccessCriterion {
  /** e.g. "1.4.3" */
  id: string;
  title: string;
  level: WcagLevel;
  /** WCAG version that introduced the criterion. */
  since: WcagVersion;
  /** Set when a later version removed it (4.1.1 Parsing was removed in 2.2). */
  removedIn?: WcagVersion;
  /** W3C "Understanding" page. */
  url: string;
}

// [id, title, level, since, slug]
const RAW: [string, string, WcagLevel, WcagVersion, string][] = [
  ['1.1.1', 'Non-text Content', 'A', '2.0', 'non-text-content'],
  ['1.2.1', 'Audio-only and Video-only (Prerecorded)', 'A', '2.0', 'audio-only-and-video-only-prerecorded'],
  ['1.2.2', 'Captions (Prerecorded)', 'A', '2.0', 'captions-prerecorded'],
  ['1.2.3', 'Audio Description or Media Alternative (Prerecorded)', 'A', '2.0', 'audio-description-or-media-alternative-prerecorded'],
  ['1.2.4', 'Captions (Live)', 'AA', '2.0', 'captions-live'],
  ['1.2.5', 'Audio Description (Prerecorded)', 'AA', '2.0', 'audio-description-prerecorded'],
  ['1.2.6', 'Sign Language (Prerecorded)', 'AAA', '2.0', 'sign-language-prerecorded'],
  ['1.2.7', 'Extended Audio Description (Prerecorded)', 'AAA', '2.0', 'extended-audio-description-prerecorded'],
  ['1.2.8', 'Media Alternative (Prerecorded)', 'AAA', '2.0', 'media-alternative-prerecorded'],
  ['1.2.9', 'Audio-only (Live)', 'AAA', '2.0', 'audio-only-live'],
  ['1.3.1', 'Info and Relationships', 'A', '2.0', 'info-and-relationships'],
  ['1.3.2', 'Meaningful Sequence', 'A', '2.0', 'meaningful-sequence'],
  ['1.3.3', 'Sensory Characteristics', 'A', '2.0', 'sensory-characteristics'],
  ['1.3.4', 'Orientation', 'AA', '2.1', 'orientation'],
  ['1.3.5', 'Identify Input Purpose', 'AA', '2.1', 'identify-input-purpose'],
  ['1.3.6', 'Identify Purpose', 'AAA', '2.1', 'identify-purpose'],
  ['1.4.1', 'Use of Color', 'A', '2.0', 'use-of-color'],
  ['1.4.2', 'Audio Control', 'A', '2.0', 'audio-control'],
  ['1.4.3', 'Contrast (Minimum)', 'AA', '2.0', 'contrast-minimum'],
  ['1.4.4', 'Resize Text', 'AA', '2.0', 'resize-text'],
  ['1.4.5', 'Images of Text', 'AA', '2.0', 'images-of-text'],
  ['1.4.6', 'Contrast (Enhanced)', 'AAA', '2.0', 'contrast-enhanced'],
  ['1.4.7', 'Low or No Background Audio', 'AAA', '2.0', 'low-or-no-background-audio'],
  ['1.4.8', 'Visual Presentation', 'AAA', '2.0', 'visual-presentation'],
  ['1.4.9', 'Images of Text (No Exception)', 'AAA', '2.0', 'images-of-text-no-exception'],
  ['1.4.10', 'Reflow', 'AA', '2.1', 'reflow'],
  ['1.4.11', 'Non-text Contrast', 'AA', '2.1', 'non-text-contrast'],
  ['1.4.12', 'Text Spacing', 'AA', '2.1', 'text-spacing'],
  ['1.4.13', 'Content on Hover or Focus', 'AA', '2.1', 'content-on-hover-or-focus'],
  ['2.1.1', 'Keyboard', 'A', '2.0', 'keyboard'],
  ['2.1.2', 'No Keyboard Trap', 'A', '2.0', 'no-keyboard-trap'],
  ['2.1.3', 'Keyboard (No Exception)', 'AAA', '2.0', 'keyboard-no-exception'],
  ['2.1.4', 'Character Key Shortcuts', 'A', '2.1', 'character-key-shortcuts'],
  ['2.2.1', 'Timing Adjustable', 'A', '2.0', 'timing-adjustable'],
  ['2.2.2', 'Pause, Stop, Hide', 'A', '2.0', 'pause-stop-hide'],
  ['2.2.3', 'No Timing', 'AAA', '2.0', 'no-timing'],
  ['2.2.4', 'Interruptions', 'AAA', '2.0', 'interruptions'],
  ['2.2.5', 'Re-authenticating', 'AAA', '2.0', 're-authenticating'],
  ['2.2.6', 'Timeouts', 'AAA', '2.1', 'timeouts'],
  ['2.3.1', 'Three Flashes or Below Threshold', 'A', '2.0', 'three-flashes-or-below-threshold'],
  ['2.3.2', 'Three Flashes', 'AAA', '2.0', 'three-flashes'],
  ['2.3.3', 'Animation from Interactions', 'AAA', '2.1', 'animation-from-interactions'],
  ['2.4.1', 'Bypass Blocks', 'A', '2.0', 'bypass-blocks'],
  ['2.4.2', 'Page Titled', 'A', '2.0', 'page-titled'],
  ['2.4.3', 'Focus Order', 'A', '2.0', 'focus-order'],
  ['2.4.4', 'Link Purpose (In Context)', 'A', '2.0', 'link-purpose-in-context'],
  ['2.4.5', 'Multiple Ways', 'AA', '2.0', 'multiple-ways'],
  ['2.4.6', 'Headings and Labels', 'AA', '2.0', 'headings-and-labels'],
  ['2.4.7', 'Focus Visible', 'AA', '2.0', 'focus-visible'],
  ['2.4.8', 'Location', 'AAA', '2.0', 'location'],
  ['2.4.9', 'Link Purpose (Link Only)', 'AAA', '2.0', 'link-purpose-link-only'],
  ['2.4.10', 'Section Headings', 'AAA', '2.0', 'section-headings'],
  ['2.4.11', 'Focus Not Obscured (Minimum)', 'AA', '2.2', 'focus-not-obscured-minimum'],
  ['2.4.12', 'Focus Not Obscured (Enhanced)', 'AAA', '2.2', 'focus-not-obscured-enhanced'],
  ['2.4.13', 'Focus Appearance', 'AAA', '2.2', 'focus-appearance'],
  ['2.5.1', 'Pointer Gestures', 'A', '2.1', 'pointer-gestures'],
  ['2.5.2', 'Pointer Cancellation', 'A', '2.1', 'pointer-cancellation'],
  ['2.5.3', 'Label in Name', 'A', '2.1', 'label-in-name'],
  ['2.5.4', 'Motion Actuation', 'A', '2.1', 'motion-actuation'],
  ['2.5.5', 'Target Size (Enhanced)', 'AAA', '2.1', 'target-size-enhanced'],
  ['2.5.6', 'Concurrent Input Mechanisms', 'AAA', '2.1', 'concurrent-input-mechanisms'],
  ['2.5.7', 'Dragging Movements', 'AA', '2.2', 'dragging-movements'],
  ['2.5.8', 'Target Size (Minimum)', 'AA', '2.2', 'target-size-minimum'],
  ['3.1.1', 'Language of Page', 'A', '2.0', 'language-of-page'],
  ['3.1.2', 'Language of Parts', 'AA', '2.0', 'language-of-parts'],
  ['3.1.3', 'Unusual Words', 'AAA', '2.0', 'unusual-words'],
  ['3.1.4', 'Abbreviations', 'AAA', '2.0', 'abbreviations'],
  ['3.1.5', 'Reading Level', 'AAA', '2.0', 'reading-level'],
  ['3.1.6', 'Pronunciation', 'AAA', '2.0', 'pronunciation'],
  ['3.2.1', 'On Focus', 'A', '2.0', 'on-focus'],
  ['3.2.2', 'On Input', 'A', '2.0', 'on-input'],
  ['3.2.3', 'Consistent Navigation', 'AA', '2.0', 'consistent-navigation'],
  ['3.2.4', 'Consistent Identification', 'AA', '2.0', 'consistent-identification'],
  ['3.2.5', 'Change on Request', 'AAA', '2.0', 'change-on-request'],
  ['3.2.6', 'Consistent Help', 'A', '2.2', 'consistent-help'],
  ['3.3.1', 'Error Identification', 'A', '2.0', 'error-identification'],
  ['3.3.2', 'Labels or Instructions', 'A', '2.0', 'labels-or-instructions'],
  ['3.3.3', 'Error Suggestion', 'AA', '2.0', 'error-suggestion'],
  ['3.3.4', 'Error Prevention (Legal, Financial, Data)', 'AA', '2.0', 'error-prevention-legal-financial-data'],
  ['3.3.5', 'Help', 'AAA', '2.0', 'help'],
  ['3.3.6', 'Error Prevention (All)', 'AAA', '2.0', 'error-prevention-all'],
  ['3.3.7', 'Redundant Entry', 'A', '2.2', 'redundant-entry'],
  ['3.3.8', 'Accessible Authentication (Minimum)', 'AA', '2.2', 'accessible-authentication-minimum'],
  ['3.3.9', 'Accessible Authentication (Enhanced)', 'AAA', '2.2', 'accessible-authentication-enhanced'],
  ['4.1.1', 'Parsing', 'A', '2.0', 'parsing'],
  ['4.1.2', 'Name, Role, Value', 'A', '2.0', 'name-role-value'],
  ['4.1.3', 'Status Messages', 'AA', '2.1', 'status-messages'],
];

export const WCAG: Record<string, SuccessCriterion> = Object.fromEntries(
  RAW.map(([id, title, level, since, slug]) => [
    id,
    {
      id,
      title,
      level,
      since,
      ...(id === '4.1.1' ? { removedIn: '2.2' as const } : {}),
      url: `https://www.w3.org/WAI/WCAG22/Understanding/${slug}`,
    },
  ]),
);

const VERSION_ORDER: WcagVersion[] = ['2.0', '2.1', '2.2'];
const LEVEL_ORDER: WcagLevel[] = ['A', 'AA', 'AAA'];

/** True if `sc` is part of WCAG `version` at conformance `level`. */
export function inConformanceTarget(sc: SuccessCriterion, version: WcagVersion, level: WcagLevel): boolean {
  const v = VERSION_ORDER.indexOf(version);
  if (VERSION_ORDER.indexOf(sc.since) > v) return false;
  if (sc.removedIn && VERSION_ORDER.indexOf(sc.removedIn) <= v) return false;
  return LEVEL_ORDER.indexOf(sc.level) <= LEVEL_ORDER.indexOf(level);
}

/** axe tags like "wcag143" or "wcag1410" to "1.4.3" / "1.4.10". Returns null for other tags ("wcag2aa", "best-practice"). */
export function scFromAxeTag(tag: string): string | null {
  const m = /^wcag(\d)(\d)(\d{1,2})$/.exec(tag);
  if (!m) return null;
  const id = `${m[1]}.${m[2]}.${m[3]}`;
  return WCAG[id] ? id : null;
}
