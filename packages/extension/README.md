# legalized browser extension

Check the page you are on against accessibility law in the EU, US (federal, California, Colorado), Canada, UK, Australia, Norway, Switzerland and Japan. Works on pages behind a login, because it runs in your own browser session. Nothing is sent anywhere: axe-core runs in the tab and the report is built in the popup.

- Verdict for each law (EAA, WAD, ADA Title II/III, Section 508, ACA, AODA, Québec SGQRI 008).
- Each issue: what failed, how to fix, WCAG criterion, laws breached, and every failing element with **Show on page** to scroll to and outline it.
- **Alerts: check by hand.** Likely barriers no tool can decide (vague link text, file-name alt text, video captions, text that looks like a heading, mouse-only controls, linked PDFs, and more), each with how to check it and the laws at stake.
- **Page view** drawn on the page itself, with a panel to switch views: **Issues** (markers on every failing element; select one for the fix), **Structure** (landmarks and headings with levels, plus a heading outline), **Order** (keyboard Tab order, numbered and connected) and **Contrast** (measured ratio against the required one).
- Copy the report as Markdown for a ticket or PR.

Permissions: `activeTab` and `scripting` only. The extension can touch a page only after you click its button on that page.

## Build and load

```sh
pnpm install
pnpm --filter @legalized/core build
pnpm --filter @legalized/extension build
```

- Chrome / Edge: `chrome://extensions` → Developer mode → Load unpacked → `packages/extension/dist`.
- Firefox (128+): `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → `packages/extension/dist/manifest.json`.

To publish, zip the contents of `dist/` and upload to the Chrome Web Store and addons.mozilla.org.

Tests: `pnpm --filter @legalized/extension test` also loads the built extension into real headless Chromium and drives the popup and page view end to end. It needs full Chromium (`npx playwright install chromium`) or `LEGALIZED_CHROME=/path/to/chrome`.

Limits: does not run the keyboard test, because browsers do not let an extension press Tab without a debugging permission; scans the top frame only (not iframes); browsers block extensions on their own pages and the Web Store.
