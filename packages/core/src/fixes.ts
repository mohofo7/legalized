/**
 * Plain-language fix guidance for the axe rules that fail most often.
 * Rules not listed fall back to axe's own help text and per-element failure summary.
 */
export const FIXES: Record<string, string> = {
  'color-contrast':
    'Raise the contrast between text and its background to at least 4.5:1 (3:1 for text 24px+ or 18.66px+ bold). Darken the text or lighten the background.',
  'image-alt':
    'Add an alt attribute that says what the image shows or does. Use alt="" for purely decorative images.',
  'link-name':
    'Give every link text a screen reader can announce: visible text, or aria-label for icon-only links. Say where the link goes.',
  'button-name':
    'Give every button an accessible name: visible text, or aria-label for icon-only buttons.',
  label:
    'Connect each form field to a visible <label for="id">, or wrap the field in the label. Placeholder text alone is not a label.',
  'html-has-lang': 'Add a lang attribute to the <html> element, e.g. <html lang="en">.',
  'html-lang-valid': 'Use a valid BCP 47 language code in <html lang>, e.g. "en", "fr-CA".',
  'valid-lang': 'Use a valid BCP 47 language code in every lang attribute.',
  'document-title': 'Add a <title> to the page that describes its topic or purpose.',
  'aria-hidden-focus':
    'Do not put focusable elements inside aria-hidden="true". Remove aria-hidden, or add tabindex="-1" / inert to the focusable children.',
  'aria-required-attr': 'Add the ARIA attributes this role requires (e.g. aria-checked on role="checkbox").',
  'aria-valid-attr-value': 'Fix ARIA attribute values so they are valid and point to IDs that exist on the page.',
  'aria-allowed-attr': 'Remove ARIA attributes that are not allowed on this element or role.',
  'aria-roles': 'Use only valid ARIA role values.',
  'aria-command-name': 'Give elements with role="button", "link" or "menuitem" an accessible name.',
  'aria-input-field-name': 'Give ARIA input fields (combobox, listbox, searchbox, slider, spinbutton, textbox) an accessible name with aria-label or aria-labelledby.',
  'aria-toggle-field-name': 'Give ARIA toggle fields (checkbox, switch, radio, menuitemcheckbox) an accessible name.',
  'aria-progressbar-name': 'Give progress bars an accessible name with aria-label or aria-labelledby.',
  'frame-title': 'Add a title attribute to every <iframe> that describes its content.',
  list: 'Only put <li>, <script> or <template> elements directly inside <ul> and <ol>.',
  listitem: 'Place every <li> inside a <ul> or <ol>.',
  'definition-list': 'Only put <dt>/<dd> groups (or <div> wrapping them) directly inside <dl>.',
  'select-name': 'Connect every <select> to a visible <label>.',
  'input-image-alt': 'Add alt text to <input type="image"> that describes the action.',
  'input-button-name': 'Give <input type="button|submit|reset"> a value or aria-label.',
  'meta-viewport':
    'Remove user-scalable=no and maximum-scale below 5 from the viewport meta tag so people can zoom.',
  'meta-refresh': 'Do not auto-refresh or redirect with <meta http-equiv="refresh">; let users control timing.',
  bypass: 'Add a "Skip to main content" link as the first focusable element, or use landmarks (<main>, <nav>).',
  'duplicate-id-aria': 'Make IDs referenced by ARIA or labels unique on the page.',
  'nested-interactive': 'Do not nest interactive controls (e.g. a button inside a link). Split them into siblings.',
  'scrollable-region-focusable': 'Make scrollable regions reachable by keyboard: add tabindex="0" and an accessible name.',
  'target-size':
    'Make touch targets at least 24×24 CSS pixels, or leave enough space around small targets.',
  'autocomplete-valid': 'Use a valid autocomplete token that matches the field (e.g. autocomplete="email").',
  'link-in-text-block':
    'Distinguish links in text by more than color: underline them, or give them 3:1 contrast with surrounding text plus a focus/hover style.',
  'video-caption': 'Add captions to videos with a <track kind="captions"> element.',
  'th-has-data-cells': 'Make sure every table header describes at least one data cell.',
  'td-headers-attr': 'Point the headers attribute of each <td> at <th> IDs in the same table.',
  'empty-heading': 'Put text in every heading, or remove headings used only for styling.',
  'heading-order': 'Do not skip heading levels (e.g. <h2> straight to <h4>).',
  'landmark-one-main': 'Wrap the main content of the page in a single <main> element.',
  region: 'Put all page content inside landmarks (<header>, <nav>, <main>, <footer>).',
  'page-has-heading-one': 'Add one <h1> that names the page content.',
  'image-redundant-alt': 'Do not repeat nearby text in alt text; use alt="" if the text already describes the image.',
};
