import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { parseQuery } from '../src/lib/scan';
import { Home } from '../src/components/Home';

const q = (s: string) => parseQuery(new URLSearchParams(s));

describe('parseQuery', () => {
  it('adds https and keeps jurisdictions', () => {
    expect(q('url=example.com&j=eu&j=ca&j=uk&j=xx')).toEqual({ url: 'https://example.com/', jurisdictions: ['EU', 'CA', 'UK'] });
  });
  it('rejects empty, non-http and single-label hosts', () => {
    expect(() => q('url=')).toThrow(/Enter/);
    expect(() => q('url=file:///etc/passwd')).toThrow(/http/);
    expect(() => q('url=localhost')).toThrow(/public/);
    expect(() => q('url=example.com&j=xx')).toThrow(/at least one/);
  });
});

describe('Home', () => {
  it('escapes user input in the error state', () => {
    const html = renderToStaticMarkup(<Home url={'"><script>alert(1)</script>'} error="<b>x</b>" />);
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(html).toContain('aria-invalid="true"');
  });
});
