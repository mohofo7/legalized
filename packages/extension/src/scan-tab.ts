import type { AxeResults } from 'axe-core';
import { detectBlock } from '@legalized/core/blocked';
import { collectAlerts, type RawAlert } from '@legalized/core/page';
import { buildReport, type Report } from '@legalized/core/report';

/** Run the checks in a tab and build its report. allFrames also covers frames from the page's own origin. */
export async function scanTab(tabId: number, allFrames = false): Promise<Report> {
  const target = { tabId };
  const [block] = await chrome.scripting.executeScript({ target, func: detectBlock });
  if (block?.result)
    throw new Error(`This tab shows a bot check from ${block.result as string}, not the page. Complete the check, then scan again.`);
  await chrome.scripting.executeScript({ target: { tabId, allFrames }, files: ['axe.min.js'] });
  const [res] = await chrome.scripting.executeScript({
    target,
    // Runs in the page: plain JS only, no closures over extension scope.
    func: async (tags: string[]) => {
      const axe = (window as unknown as { axe: { run: (ctx: object, o: object) => Promise<unknown> } }).axe;
      // Leave out what the extension itself draws on the page.
      const exclude = ['legalized-journey', 'legalized-overlay'].filter((s) => document.querySelector(s));
      const results = await axe.run({ include: [document], exclude }, { runOnly: { type: 'tag', values: tags } });
      return JSON.parse(JSON.stringify({ results, title: document.title }));
    },
    args: [['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']],
  });
  // No result: the page went away during the check.
  if (!res?.result) throw new Error('The page was removed');
  const { results, title } = res.result as { results: AxeResults; title: string };
  const [heur] = await chrome.scripting.executeScript({ target, func: collectAlerts });
  if (!heur?.result) throw new Error('The page was removed');
  return buildReport(results, { title, alerts: heur.result as RawAlert[] });
}
