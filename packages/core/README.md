# @legalized/core

Scan a web page for accessibility failures and see which laws they breach in the EU, US (federal, California, Colorado), Canada, UK, Australia, Norway, Switzerland and Japan. Every failure says what is wrong, where, and how to fix it.

This is the engine behind the [`legalized` CLI](https://www.npmjs.com/package/@legalized/cli), the [MCP server](https://www.npmjs.com/package/@legalized/mcp), the report website and the browser extension.

> Automated testing finds only part of all accessibility barriers. A clean scan does not prove legal compliance, and this tool is not legal advice.

## Install

```sh
npm install @legalized/core
npx playwright install chromium
```

Needs Node 20+. Set `LEGALIZED_CHROMIUM=/path/to/chrome` to use a Chromium you already have.

## Use

```ts
import { scan } from '@legalized/core';

const report = await scan({ url: 'https://example.com', jurisdictions: ['EU', 'US'] });

for (const law of report.laws) console.log(law.shortName, law.status, law.failingCriteria);
for (const issue of report.violations) console.log(issue.title, issue.wcag.map((sc) => sc.id), issue.fix);
```

To scan a whole site, use `scanSite()`. It finds pages from links and the sitemap and returns one merged report:

```ts
import { scanSite } from '@legalized/core';

const report = await scanSite({ url: 'https://example.com', maxPages: 50, onProgress: (p) => console.log(p.scanned, p.planned, p.url) });

console.log(report.site.pages, report.site.skipped);
for (const issue of report.violations) for (const el of issue.elements) console.log(issue.title, el.target, el.pages);
```

An element with identical markup on several pages counts once, with its `pages`. `scanSite()` also takes `concurrency` (default 3), an abort `signal` that stops early and reports on the finished pages, and the `scan()` options below except `html` and `pageView`. `maxPages` defaults to 25.

`scan()` options:

- `url` or `html`: the page to load, or raw HTML to scan.
- `jurisdictions`: any of `EU`, `US`, `CA`, `UK`, `AU`, `NO`, `CH`, `JP`. Default: all.
- `browser`: a Playwright `Browser` to reuse across scans.
- `blockPrivateNetwork`: refuse loopback and private addresses. Turn it on when you scan URLs from untrusted users.
- `pageView`: also return a screenshot with the position of every failing element, headings, landmarks and focus order.
- `timeout`, `viewport`, `executablePath`.

The report has:

- `laws`: one entry per law, with `status` (`fail` or `no-automated-failures`) and the failing WCAG criteria.
- `violations`: proven failures from axe-core and the keyboard test. Each names the WCAG criterion, every law it breaches, the failing elements and how to fix it.
- `alerts`: likely barriers a person must check by hand, with how to check them. Alerts never change a law verdict.
- `keyboard`: how far the keyboard test got. `scan()` presses Tab through the page (up to 8 seconds and 300 stops) and reports controls Tab cannot reach, places focus gets stuck and focus that cannot be seen. If `finished` is false, `stoppedBy` says why: an open `dialog`, the `limit`, or an `error`. It never presses Enter, so it does not test whether controls work, and it does not go into iframes.

## Other entry points

- `runAxe(page)` runs on any open Playwright page, and so does `testKeyboard(page)`; run it last, because it moves focus and scrolls. `buildReport(axeResults)` builds a report without a browser.
- `crawlSite(url, { scanPage })` and `mergeReports(reports)` (also `@legalized/core/site`) crawl and merge with your own page scanner, in Node or a browser.
- `toMarkdown(report)` (also `@legalized/core/markdown`) renders a report as Markdown.
- `LAWS`, `JURISDICTIONS`, `WCAG`, `lawsForCriterion('1.4.3')` give the law and WCAG data for your own use.

The laws covered, and how a failure maps to a law, are listed in the [project README](https://github.com/mohofo7/legalized#laws-covered).

## License

[PolyForm Shield 1.0.0](https://polyformproject.org/licenses/shield/1.0.0). You can use, change and share it, but not to provide a competing product. Versions up to 0.1.1 are MIT.
