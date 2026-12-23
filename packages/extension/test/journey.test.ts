import { expect, it } from 'vitest';
import { redact, sitePattern } from '../src/journey.js';

it('removes what the shopper typed and session tokens', () => {
  expect(redact('<input name="card" value="4111 1111 1111 1111">')).toBe('<input name="card" value="…">');
  expect(redact('<input name="x" value="cut o')).toBe('<input name="x" value="…"');
  expect(redact('<textarea id="n">Leave at door</textarea>')).toBe('<textarea id="n">…</textarea>');
  expect(redact('<a href="/pay?token=abc&amp;x=1">Pay</a>')).toBe('<a href="/pay?…">Pay</a>');
  expect(redact('<p>Card 4111-1111-1111-1111, sam.lee@example.co.uk</p>')).toBe('<p>Card …, …@…</p>');
  expect(redact('<p class="price">1 pair, 129.00 EUR</p>')).toBe('<p class="price">1 pair, 129.00 EUR</p>');
});

it('asks for the shop and its subdomains only', () => {
  expect(sitePattern('https://www.shop.com/a')).toBe('*://*.shop.com/*');
  expect(sitePattern('https://shop.co.uk/')).toBe('*://*.shop.co.uk/*');
  expect(sitePattern('http://127.0.0.1:3000/')).toBe('*://127.0.0.1/*');
  expect(sitePattern('http://localhost:3000/')).toBe('*://localhost/*');
});
