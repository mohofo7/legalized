# @legalized/cli

The `legalized` command: scan a web page or a whole site for accessibility failures and see which laws they breach in the EU, US (federal, California, Colorado), Canada, UK, Australia, Norway, Switzerland and Japan. Every failure says what is wrong, where, and how to fix it.

> Automated testing finds only part of all accessibility barriers. A clean scan does not prove legal compliance, and this tool is not legal advice.

## Install

```sh
npm install -g @legalized/cli
npx playwright install chromium
```

Needs Node 20+. Set `LEGALIZED_CHROMIUM=/path/to/chrome` to use a Chromium you already have.

## Use

```sh
legalized scan example.com
```

```
LAWS
  [EU        ] EAA            FAIL  1.4.3
  [US        ] ADA Title III  FAIL  1.4.3
  [CA/Ontario] AODA           FAIL  1.4.3
  ...
ISSUES
!!  1. Elements must meet minimum color contrast ratio thresholds  [color-contrast]
     WCAG:  1.4.3 Contrast (Minimum) (AA)
     Laws:  EAA, WAD, ADA Title II, ADA Title III, Section 508, ACA, AODA, SGQRI 008
     Fix:   Raise the contrast between text and its background to at least 4.5:1 ...
     Where (14):
       - .footer__tagline
```

## Scan a whole site

```sh
legalized scan example.com --site --max-pages 50
```

It finds pages from links and the sitemap, scans up to the limit (25 by default) and gives one report. An element that is identical on many pages, such as a shared header, counts once and lists the pages it is on. On larger sites the pages are spread over different sections. It covers the host with and without `www.`, not other subdomains or pages behind a login.

## Options

```
    --site                 Scan the whole site instead of one page
    --max-pages <n>        Most pages to scan with --site (default 25)
-j, --jurisdiction <list>  Comma-separated: eu,us,ca,uk,au,no,ch,jp (default: all)
    --json                 Print the full report as JSON
-o, --out <file>           Also write the JSON report to a file
    --timeout <ms>         Page load timeout (default 30000)
-h, --help                 Show this help
```

Exit code is 0 if automated checks find no law breached, 1 if one is, and 2 on error, so `legalized scan` works as a CI gate.

The laws covered are listed in the [project README](https://github.com/mohofo7/legalized#laws-covered). To use the scanner from code, see [`@legalized/core`](https://www.npmjs.com/package/@legalized/core).

## License

[PolyForm Shield 1.0.0](https://polyformproject.org/licenses/shield/1.0.0). You can use, change and share it, but not to provide a competing product. Versions up to 0.1.1 are MIT.
