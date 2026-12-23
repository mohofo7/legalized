// Runs a checkout check: follows the tab through a purchase, checks every step and keeps the results in memory.
import { MAX_STEPS, getJourney, plural, toStep, type Journey, type StepInfo, type ToBackground, type ToPage } from './journey.js';
import { scanTab } from './scan-tab.js';

type Job = { tabId: number; step: StepInfo };

let running: { tabId: number; cancel: (e: Error) => void; done: Promise<void> } | null = null;
let next: Job | null = null;
let lock: Promise<unknown> = Promise.resolve();

const LEFT = 'You moved on before this step was checked. Go back to it and wait for the check to end.';

/** Change the stored journey, one change at a time. Does nothing when no journey is running. */
function update(change: (j: Journey) => void): Promise<void> {
  const p = lock.then(async () => {
    const journey = await getJourney();
    if (!journey || journey.done) return;
    change(journey);
    await chrome.storage.session.set({ journey });
  });
  lock = p.catch(() => {});
  return p;
}

const badge = async (text: string) => {
  await chrome.action.setBadgeBackgroundColor({ color: '#c8102e' });
  await chrome.action.setBadgeText({ text });
};

async function tell(tabId: number, msg: ToPage): Promise<void> {
  // No watcher in the tab (closed, or a page the extension may not read): the badge and popup still show the state.
  await chrome.tabs.sendMessage(tabId, msg).catch(() => {});
}

async function report(tabId: number, text: string): Promise<void> {
  const j = await getJourney();
  if (!j || j.done) return;
  await badge(j.skipped.some((s) => s.blockedTab !== undefined) ? '!' : String(j.steps.length));
  await tell(tabId, { type: 'status', text, canFinish: j.steps.length > 0 });
}

const miss = (url: string, reason: string, key?: string) => update((j) => void j.skipped.push({ url: cleanUrl(url), reason, key }));

/** Put the watcher in the page. True if it was not there yet: it then reports the first step by itself. */
async function watch(tabId: number): Promise<boolean> {
  const [res] = await chrome.scripting.executeScript({
    target: { tabId },
    func: () => !(window as unknown as { __legalizedJourney?: boolean }).__legalizedJourney,
  });
  if (res?.result) await chrome.scripting.executeScript({ target: { tabId }, files: ['watcher.js'] });
  return !!res?.result;
}

async function check(job: Job): Promise<void> {
  if (running) {
    // A newly loaded page means the one being checked is gone, and its check may never answer.
    if (job.step.fresh && running.tabId === job.tabId) running.cancel(new Error(LEFT));
    const dropped = next;
    next = job;
    if (dropped) await miss(dropped.step.url, LEFT, dropped.step.key);
    return;
  }
  const { tabId, step } = job;
  let cancel!: (e: Error) => void;
  const cancelled = new Promise<never>((_, reject) => (cancel = reject));
  running = { tabId, cancel, done: run().finally(() => (running = null)) };
  await running.done;
  const queued = next;
  next = null;
  if (queued) await check(queued);

  async function run() {
    const j = await getJourney();
    if (!j || j.done) return;
    const known = j.steps.some((s) => s.key === step.key);
    if (!known && j.steps.length >= MAX_STEPS) {
      await miss(step.url, `Over the limit of ${MAX_STEPS} steps.`);
      return report(tabId, `The limit of ${MAX_STEPS} steps is reached. Finish to see the report.`);
    }
    await badge('…');
    let text: string;
    try {
      const done = toStep(step, await Promise.race([scanTab(tabId, true), cancelled]));
      let n = 0;
      await update((j) => {
        const at = j.steps.findIndex((s) => s.key === step.key);
        n = at < 0 ? j.steps.push(done) : at + 1;
        j.steps[n - 1] = done;
        // It was reached after all.
        j.skipped = j.skipped.filter((s) => s.blockedTab !== tabId && (s.key ? s.key !== step.key : s.reason !== LEFT || s.url !== done.report.url));
      });
      const legal = done.report.violations.filter((v) => !v.bestPractice).length;
      text = `Step ${n} checked: ${plural(legal, 'legal issue')}. Go on to the next step.`;
    } catch (e) {
      const { message } = e as Error;
      const reason = /was removed|was closed|No tab with|Cannot access/.test(message) ? LEFT : message;
      await miss(step.url, reason, step.key);
      text = `This step was not checked. ${reason}`;
    }
    await report(tabId, text);
  }
}

const cleanUrl = (url: string) => url.replace(/[?#].*$/, '');

/** Follow the tab onto the page it now shows. A loaded page the extension may not read is noted as not tested. */
async function follow(tabId: number, loaded: boolean): Promise<void> {
  try {
    await watch(tabId);
  } catch {
    if (!loaded) return;
    if (running?.tabId === tabId) running.cancel(new Error(LEFT));
    await update((j) => {
      const url = j.steps.length ? `Page after step ${j.steps.length}` : 'First page';
      const known = j.skipped.find((s) => s.url === url);
      if (known) known.blockedTab = tabId;
      else j.skipped.push({ url, reason: 'The extension was not allowed to read this page, most likely because it is on another site.', blockedTab: tabId });
    });
    await report(tabId, '');
  }
}

async function start(tabId: number): Promise<void> {
  const journey: Journey = { tabs: [tabId], steps: [], skipped: [], done: false };
  await chrome.storage.session.set({ journey });
  await badge('…');
  await follow(tabId, true);
}

/** The person asked for a check of what the tab shows now. */
async function checkNow(tabId: number): Promise<void> {
  await update((j) => void (j.tabs.includes(tabId) || j.tabs.push(tabId)));
  if (await watch(tabId)) return;
  const tab = await chrome.tabs.get(tabId);
  await check({ tabId, step: { key: `manual ${Date.now()}`, name: tab.title || 'Untitled page', url: tab.url ?? '', frames: [], fresh: false } });
}

async function end(keep: boolean): Promise<void> {
  if (keep) await running?.done;
  const j = await getJourney();
  if (!j) return;
  if (keep) await update((j) => void (j.done = true));
  else {
    await lock;
    await chrome.storage.session.remove('journey');
  }
  await badge('');
  for (const id of j.tabs) await tell(id, { type: 'stop' });
  // Give back the site access that was only needed for this check.
  const { origins } = await chrome.permissions.getAll();
  if (origins?.length) await chrome.permissions.remove({ origins }).catch(() => {});
  if (keep) await chrome.tabs.create({ url: chrome.runtime.getURL('journey.html') });
}

chrome.runtime.onMessage.addListener((msg: ToBackground, sender, reply) => {
  const tabId = sender.tab?.id;
  const work = async () => {
    if (msg.type === 'start') return start(msg.tabId);
    if (msg.type === 'check') return checkNow(msg.tabId);
    if (msg.type === 'finish') return end(true);
    if (msg.type === 'discard') return end(false);
    if (msg.type === 'missed') return miss(msg.url, LEFT);
    if (msg.type === 'step' && tabId !== undefined) return check({ tabId, step: msg.step });
  };
  void work().then(
    () => reply({}),
    (e: Error) => reply({ error: e.message }),
  );
  return true;
});

chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (!info.status) return;
  void getJourney().then(async (j) => {
    if (!j || j.done || !j.tabs.includes(tabId)) return;
    // Left a page the extension may not read: it can no longer be allowed, so it stays in the report as not checked.
    if (info.status === 'loading' && j.skipped.some((s) => s.blockedTab === tabId))
      await update((j) => j.skipped.forEach((s) => s.blockedTab === tabId && delete s.blockedTab));
    await follow(tabId, info.status === 'complete');
  });
});

chrome.tabs.onRemoved.addListener((tabId) => {
  if (running?.tabId === tabId) running.cancel(new Error(LEFT));
});

// The permission question can close the popup, so the answer is picked up here.
chrome.permissions.onAdded.addListener(() => {
  void getJourney().then((j) => {
    if (j && !j.done) for (const s of j.skipped) if (s.blockedTab !== undefined) void follow(s.blockedTab, false);
  });
});
