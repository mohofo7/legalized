---
name: a11y-ci
description: Use when asked to add accessibility checks to CI, block merges that break accessibility law, or run legalized in GitHub Actions, GitLab CI or another pipeline. Adds a `legalized scan` step against a preview or locally started build.
---

# Accessibility CI gate

`@legalized/cli` scans one URL per run, or a whole site with `--site`, and exits 0 when automated checks find no law breached, 1 when one is breached, and 2 on error, so each scan works as a gate.

```sh
npx -y @legalized/cli scan <url> -j eu,us --out report.json
```

Options: `-j` jurisdictions (`eu,us,ca,uk,au,no,ch,jp`, default all), `--site` with `--max-pages <n>` (default 25) to find and scan the site's pages, `--json`, `-o <file>`, `--timeout <ms>`. It needs a Chromium: `npx playwright install --with-deps chromium`, or set `LEGALIZED_CHROMIUM`.

## Steps

1. Find the CI system (`.github/workflows/`, `.gitlab-ci.yml`, `azure-pipelines.yml`, `.circleci/`) and how the app is built and served (`package.json` scripts). Follow the existing workflow's Node version, package manager and caching.
2. Pick the pages: `--site` if every page is reachable by links or a sitemap and the run time is acceptable, else the home page plus one page per key template or flow (forms, checkout). Ask the user for the jurisdictions if you cannot tell; default to all.
3. Add a job that builds, starts the app in the background, waits for it, then scans each page. Collect every scan's exit code so one failing page does not hide the others, and upload the JSON reports.
4. Run the same commands locally if you can, and show the user the result.

## GitHub Actions example

Adapt the install, build and start commands to the project.

```yaml
  accessibility:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
      - run: npm run build
      - run: npx playwright install --with-deps chromium
      - run: npm start &
      - run: npx -y wait-on http://localhost:3000 --timeout 60000
      - name: Scan
        run: |
          status=0
          for path in / /contact /checkout; do
            npx -y @legalized/cli scan "http://localhost:3000$path" -j eu,us -o "a11y$(echo "$path" | tr / -).json" || status=1
          done
          exit $status
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: accessibility-reports
          path: a11y*.json
```

For preview deployments (Vercel, Netlify), scan the preview URL from the deployment event instead of starting the app.

## Rules

- Do not mark the job `continue-on-error` unless the user asks for a report-only phase; then say so in the workflow.
- A green job means "no automated failures", not compliance. Say so in the job name or a comment.
