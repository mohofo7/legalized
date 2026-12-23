/**
 * Alerts: things a person must check by hand. They are not proven failures, but each one is a common barrier
 * that, if confirmed, breaches the WCAG criteria listed (and so the laws that require them).
 */
export interface AlertRule {
  title: string;
  /** Why this was flagged. */
  description: string;
  /** How to check it by hand, and what to do if it is a barrier. */
  verify: string;
  /** WCAG success criteria at stake if the check fails. */
  wcag: string[];
}

/** Heuristic alerts collected in the page by collectAlerts() and by the keyboard test. */
export const ALERT_RULES: Record<string, AlertRule> = {
  'alt-suspicious': {
    title: 'Alternative text looks like a file name or placeholder',
    description: 'The image has alt text, but it reads like a file name or a generic word such as "image" or "photo".',
    verify: 'Read the alt text without looking at the image. If it does not say what the image shows or does, rewrite it. Use alt="" if the image is decorative.',
    wcag: ['1.1.1'],
  },
  'alt-long': {
    title: 'Alternative text is very long',
    description: 'Alt text over 150 characters is tiring to hear and cannot be paused or navigated by screen reader users.',
    verify: 'Check that the alt text is a short equivalent. Move long descriptions (charts, diagrams) into visible text, a <figcaption>, or a linked description.',
    wcag: ['1.1.1'],
  },
  'link-vague': {
    title: 'Link text does not say where it goes',
    description: 'Text like "click here" or "read more" is meaningless when screen reader users list all links on a page.',
    verify: 'Check whether the purpose is clear from the link plus its sentence, paragraph or list item. Better: write link text that names the destination, e.g. "Read more about pricing".',
    wcag: ['2.4.4'],
  },
  'link-redundant': {
    title: 'Adjacent links go to the same place',
    description: 'Two links next to each other (often an image and its caption) point to the same address, so keyboard and screen reader users meet it twice.',
    verify: 'Check whether both links are needed. Combine them into one link, or hide the duplicate from assistive technology with tabindex="-1" and aria-hidden="true" on a non-text duplicate.',
    wcag: ['2.4.4'],
  },
  'link-new-window': {
    title: 'Link opens a new tab without warning',
    description: 'target="_blank" opens a new tab or window, which disorients screen reader and screen magnifier users if not announced.',
    verify: 'Check that the link warns users, e.g. visible text or an icon with "(opens in a new tab)". Or let the link open in the same tab.',
    wcag: ['3.2.5'],
  },
  'link-document': {
    title: 'Link to a document (PDF, Word, Excel, PowerPoint)',
    description: 'Linked documents are covered by the same laws as web pages (EAA, Section 508, ADA Title II, ACA, AODA), and this scan cannot check them.',
    verify: 'Open the document and check it: tagged headings, reading order, alt text, table headers, a document language and title. Or publish the content as an accessible web page.',
    wcag: ['1.1.1', '1.3.1', '2.4.2', '3.1.1'],
  },
  'heading-none': {
    title: 'Page has no headings',
    description: 'Screen reader users jump between headings to scan a page. Without headings they must read everything.',
    verify: 'Check whether the page has sections with visual titles. Mark them up as <h1>–<h6> in a logical order.',
    wcag: ['1.3.1', '2.4.6'],
  },
  'heading-possible': {
    title: 'Text looks like a heading but is not marked up as one',
    description: 'Short, bold or large text on its own line usually works as a section title. Assistive technology cannot tell unless it is a heading element.',
    verify: 'If this text introduces a section, change it to an <h2>–<h6> at the right level. If it is just emphasis, leave it.',
    wcag: ['1.3.1'],
  },
  'media-autoplay': {
    title: 'Media plays automatically',
    description: 'Audio that starts on its own talks over screen readers. Moving video that starts on its own distracts people with attention and vestibular disorders.',
    verify: 'Check that sound stops within 3 seconds or there is a control to pause or mute it near the top of the page, and that moving content over 5 seconds can be paused.',
    wcag: ['1.4.2', '2.2.2'],
  },
  'media-alternatives': {
    title: 'Video or audio: check captions and description',
    description: 'Recorded video needs captions and audio description, and recorded audio needs a transcript. No automated tool can check their presence or accuracy.',
    verify: 'Play the media. Check captions are present and accurate, that important visual information is described (audio description or a text alternative), and that audio-only content has a transcript.',
    wcag: ['1.2.1', '1.2.2', '1.2.3', '1.2.5'],
  },
  'label-title-only': {
    title: 'Form field is labelled only by its title attribute',
    description: 'A title attribute gives the field an accessible name, but it is shown only on mouse hover, so most users see no label.',
    verify: 'Check whether the purpose of the field is visible without hovering. Add a visible <label for="…">.',
    wcag: ['3.3.2', '2.5.3'],
  },
  'group-no-fieldset': {
    title: 'Group of radio buttons or checkboxes has no group label',
    description: 'Screen reader users hear each option but not the question they answer unless the group is labelled.',
    verify: 'Check whether the options answer one question. If so, wrap them in <fieldset> with a <legend> that states the question.',
    wcag: ['1.3.1', '3.3.2'],
  },
  'table-no-headers': {
    title: 'Table has no header cells',
    description: 'This is either a layout table or a data table missing its headers. Screen readers cannot relate data cells to headers that are not marked up.',
    verify: 'If the table holds data, mark header cells as <th scope="col|row">. If it is for layout, add role="presentation", or better, use CSS layout.',
    wcag: ['1.3.1'],
  },
  'click-not-keyboard': {
    title: 'Clickable element that may not work with a keyboard',
    description: 'This element has a click handler but is not a link, button or form control, so it may not receive keyboard focus or respond to Enter or Space.',
    verify: 'Tab to it and press Enter and Space. If it cannot be reached or does nothing, use a <button> (or <a href> for navigation) instead.',
    wcag: ['2.1.1', '4.1.2'],
  },
  'keyboard-skipped': {
    title: 'Control that the Tab key skips',
    description: 'We pressed Tab through the page and this visible control never got focus. That is fine only if keyboard users can do the same thing another way.',
    verify: 'Do what this control does using only the keyboard. If you cannot, remove tabindex="-1", or use a real <button> or <a href>.',
    wcag: ['2.1.1'],
  },
  'keyboard-trap-exit': {
    title: 'Tab does not leave this part of the page',
    description: 'We pressed Tab and focus stayed here. There may be another way out, but people must be told about it.',
    verify: 'Tab to it and try to leave using only the keyboard. If no key works, it is a keyboard trap. If a key other than Tab or Shift+Tab is needed, say so next to the control, or let Tab leave.',
    wcag: ['2.1.2'],
  },
  'focus-obscured': {
    title: 'Focused element is hidden behind a fixed bar or banner',
    description: 'When Tab reaches this element, something that stays on screen, such as a cookie banner or sticky header, covers all of it.',
    verify: 'Tab to it. If you cannot see any part of it, add scroll-padding to the page as tall as the bar, or let people dismiss the banner before they reach the content.',
    wcag: ['2.4.11'],
  },
  'hover-not-keyboard': {
    title: 'Content that may appear only on mouse hover',
    description: 'A mouseover handler with no focus handler often shows menus or tooltips that keyboard users can never open.',
    verify: 'Tab to the element. Check that whatever appears on hover also appears on focus, can be dismissed with Escape, and stays while the pointer moves over it.',
    wcag: ['2.1.1', '1.4.13'],
  },
  captcha: {
    title: 'CAPTCHA',
    description: 'CAPTCHAs block many blind, low-vision and cognitively disabled users.',
    verify: 'Check that there is an alternative in another modality (e.g. audio), and that solving it does not require a cognitive test. Prefer invisible bot checks.',
    wcag: ['1.1.1', '3.3.8'],
  },
  'text-justified': {
    title: 'Justified text',
    description: 'Fully justified text creates uneven gaps ("rivers") that make reading harder for people with dyslexia.',
    verify: 'Use left-aligned (start-aligned) text for long passages.',
    wcag: ['1.4.8'],
  },
  'text-tiny': {
    title: 'Very small text',
    description: 'Text smaller than 10px is hard to read for many people, even when it can be zoomed.',
    verify: 'Check whether the text carries information. If so, set it to at least 12px (ideally 16px for body text) and check it still works at 200% zoom.',
    wcag: ['1.4.4'],
  },
};

/** How to verify axe-core "incomplete" results by hand, for the rules that are commonly incomplete. */
export const AXE_VERIFY: Record<string, string> = {
  'color-contrast':
    'The checker could not work out the background (an image, gradient, overlap or transparency). Measure the contrast at the lowest-contrast spot with a color picker: it needs 4.5:1, or 3:1 for large text.',
  'color-contrast-enhanced': 'Measure the contrast by hand with a color picker: 7:1, or 4.5:1 for large text.',
  'link-in-text-block':
    'Check that links inside paragraphs stand out without color (underline or bold), or have 3:1 contrast with the surrounding text plus a visible hover and focus style.',
  'video-caption': 'Play the video and check that captions are present, synchronised and accurate.',
  'audio-caption': 'Check that the audio has a transcript or captions.',
  'no-autoplay-audio': 'Check that audio does not play for more than 3 seconds on its own, or that it can be paused or muted.',
  'frame-tested': 'This frame could not be tested. Open the frame’s page on its own and scan or test it.',
  'aria-hidden-focus': 'Tab through the hidden region and check that nothing inside it receives focus.',
  'label-content-name-mismatch': 'Check that the accessible name starts with the visible label text, so voice-control users can say what they see.',
  'p-as-heading': 'If this bold or large paragraph introduces a section, make it a heading element.',
  'td-has-header': 'Check that every data cell in this large table is associated with its header cells.',
  'th-has-data-cells': 'Check that every header cell describes some data cells.',
  'target-size': 'Measure the target. It must be at least 24×24 CSS px, or have 24px of spacing around it.',
  'scrollable-region-focusable': 'Check that the scrolling area can be scrolled with the keyboard.',
  'identical-links-same-purpose': 'Check that links with the same name go to the same place, or have names that tell them apart.',
  'aria-valid-attr-value': 'Check that each ID referenced by aria-* attributes exists and points to the right element.',
  'duplicate-id-aria': 'Check that IDs used by labels and ARIA are unique.',
  'object-alt': 'Check that the embedded object has a text alternative.',
  'css-orientation-lock': 'Rotate the device or window. Check the content works in both portrait and landscape.',
  'select-name': 'Check that the select has a visible label that is programmatically associated.',
  'role-img-alt': 'Check that elements with role="img" have an accessible name that describes the image.',
  'svg-img-alt': 'Check that the SVG has a <title> or aria-label that describes it.',
};
