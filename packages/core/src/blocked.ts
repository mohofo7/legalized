/** Thrown when the site served something other than the page: a bot check, an access-denied page or an HTTP error. */
export class ScanBlockedError extends Error {
  override name = 'ScanBlockedError';
  constructor(
    message: string,
    /** Who blocked it, e.g. "Cloudflare", or "HTTP 404". */
    readonly by: string,
  ) {
    super(message);
  }
}

/**
 * Runs in the page. Returns the name of the service showing a bot check or block page, or null if this looks like
 * the real page. Signals are deliberately specific: a false positive would refuse to scan a real site.
 */
export function detectBlock(): string | null {
  const title = document.title.trim();
  const text = (document.body?.innerText ?? '').replace(/\s+/g, ' ').trim();
  const html = document.documentElement.outerHTML;
  const has = (sel: string) => document.querySelector(sel) !== null;
  const short = text.length < 1500;

  if (
    /^(just a moment|attention required!? \| cloudflare|one more step)/i.test(title) ||
    has('#challenge-form, #cf-challenge-running, #challenge-running, #challenge-stage, .cf-browser-verification') ||
    (short && /cdn-cgi\/challenge-platform/.test(html)) ||
    (short && /performing security verification|checking (if the site connection is secure|your browser before accessing)|verify you are human|enable javascript and cookies to continue/i.test(text))
  )
    return 'Cloudflare';
  if (/vercel security checkpoint/i.test(title + ' ' + text) && short) return 'Vercel';
  if (has('#px-captcha') || (short && /press (&|and) hold to confirm you are a human/i.test(text))) return 'HUMAN (PerimeterX)';
  if (has('iframe[src*="captcha-delivery.com"]') || (short && /geo\.captcha-delivery\.com/.test(html))) return 'DataDome';
  if (short && (/_Incapsula_Resource/.test(html) || /incapsula incident id/i.test(text))) return 'Imperva';
  if (short && /^access denied$/i.test(title) && /reference ?#\s?[\d.a-f]+/i.test(text)) return 'Akamai';
  if (short && /^client challenge$/i.test(title)) return 'Fastly';
  if (short && /sucuri website firewall/i.test(title + ' ' + text)) return 'Sucuri';
  if (short && (has('#captcha-container[data-awswaf]') || /awswaf|aws-waf-token/.test(html)) && /captcha|verify/i.test(text)) return 'AWS WAF';
  if (short && /ddos-guard/i.test(title + ' ' + text)) return 'DDoS-Guard';
  return null;
}

export function blockedMessage(host: string, by: string): string {
  const what = /^HTTP /.test(by)
    ? `${host} answered with ${by} instead of the page`
    : `${host} showed a bot check from ${by} instead of the page`;
  return (
    `${what}, so nothing on it was tested. This is not a pass. ` +
    'Scan it from your own browser with the legalized extension, or run the legalized CLI on a machine the site lets in. ' +
    'If you run the site, allow the scanner through the bot protection.'
  );
}
