import { chromium, type Browser } from 'playwright';

let pending: Promise<Browser> | undefined;

/** One browser per warm function instance. On Vercel, use the Lambda-compatible Chromium build. */
export function getBrowser(): Promise<Browser> {
  pending ??= (async () => {
    if (process.env.VERCEL) {
      const { default: sparticuz } = await import('@sparticuz/chromium');
      return chromium.launch({ executablePath: await sparticuz.executablePath(), args: sparticuz.args, headless: true });
    }
    return chromium.launch({ executablePath: process.env.LEGALIZED_CHROMIUM });
  })().catch((e) => {
    pending = undefined;
    throw e;
  });
  return pending.then((b) => {
    if (b.isConnected()) return b;
    pending = undefined;
    return getBrowser();
  });
}
