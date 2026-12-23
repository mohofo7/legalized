# legalized browser extension

Check the page you are on against accessibility law in the EU, US (federal, California, Colorado), Canada, UK, Australia, Norway, Switzerland and Japan. Works on pages behind a login, because it runs in your own browser session. Nothing is sent anywhere: axe-core runs in the tab and the report is built in the popup.

- Verdict for each law (EAA, WAD, ADA Title II/III, Section 508, ACA, AODA, Québec SGQRI 008).
- Each issue: what failed, how to fix, WCAG criterion, laws breached, and every failing element with **Show on page** to scroll to and outline it.
- **Alerts: check by hand.** Likely barriers no tool can decide (vague link text, file-name alt text, video captions, text that looks like a heading, mouse-only controls, linked PDFs, and more), each with how to check it and the laws at stake.
- **Page view** drawn on the page itself, with a panel to switch views: **Issues** (markers on every failing element; select one for the fix), **Structure** (landmarks and headings with levels, plus a heading outline), **Order** (keyboard Tab order, numbered and connected) and **Contrast** (measured ratio against the required one).
- Copy the report as Markdown for a ticket or PR.

## Checkout check

Open a shop, select **Start checkout check** in the popup and go through a purchase as a customer would. Each new page, pop-up, set of form fields and error state is checked as its own step, also behind a login. A small bar on the page says when a step is done. **Finish and see report** opens one report: every step with its counts, each issue with the steps it is on, and what could not be checked. Download it as JSON or copy it as Markdown.

- Wait for the bar to say a step is checked before you go on. A step you leave too soon is listed as not checked.
- If a step is not picked up, open the popup and select **Check this step**. This also adds a payment window that opened in its own tab.
- If the purchase moves to another site, the toolbar button shows **!**. Open the popup and select **Check this step** to allow that site.
- Use a test order, or stop before you pay. The check never clicks or types.
- What you type, emails, long numbers and address parameters are removed from the report. Other personal details printed on a page, such as a name, can remain, so read the report before you share it. It stays in memory and is deleted when the browser closes.
- Limits: frames from other sites, such as card fields, cannot be checked and are listed. Pop-ups and fields inside shadow DOM do not start a step by themselves. At most 50 steps.

## Permissions

`activeTab`, `scripting` and `storage` (in memory, for the checkout check). The extension can touch a page only after you click its button on that page. When you start a checkout check, the browser asks whether it may read that shop's site, so it can follow you between the shop's addresses. That access is given back when you finish. If you say no, Chrome still lets it follow you on the address you started on.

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

Limits: does not run the keyboard test, because browsers do not let an extension press Tab without a debugging permission; a single-page scan covers the top frame only (not iframes); browsers block extensions on their own pages and the Web Store.
