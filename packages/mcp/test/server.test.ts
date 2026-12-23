import { createServer as createHttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { closeBrowser, createServer } from '../src/server.js';

const [ct, st] = InMemoryTransport.createLinkedPair();
const client = new Client({ name: 'test', version: '0' });
await createServer().connect(st);
await client.connect(ct);
afterAll(closeBrowser);

const text = (r: any) => r.content[0].text as string;

describe('legalized MCP server', () => {
  it('lists tools', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(['explain_criterion', 'list_laws', 'regulator_pack', 'scan_html', 'scan_site', 'scan_url']);
  });

  it('scan_html reports failures, laws and fixes', async () => {
    const r: any = await client.callTool({ name: 'scan_html', arguments: { html: '<img src="a.png"><button></button>' } });
    expect(r.isError).toBeFalsy();
    expect(text(r)).toMatch(/image-alt/);
    expect(text(r)).toMatch(/How to fix:.*alt attribute/);
    expect(r.structuredContent.lawsBreached).toContain('EAA');
  });

  it('explain_criterion maps 2.5.8 to Québec only', async () => {
    const r: any = await client.callTool({ name: 'explain_criterion', arguments: { id: '2.5.8' } });
    expect(text(r)).toMatch(/Target Size \(Minimum\)/);
    expect(text(r)).toMatch(/Required by: SGQRI 008/);
    expect(text(r)).toMatch(/Coming for EAA with EN 301 549 V4.1.1/);
  });

  it('scan_site merges pages and reports progress', async () => {
    const site = createHttpServer((req, res) => {
      const known = req.url === '/' || req.url === '/about';
      res.writeHead(known ? 200 : 404, { 'content-type': 'text/html' }).end(known ? '<!doctype html><html lang="en"><title>T</title><main><h1>T</h1><img src="l.png"><a href="/about">About</a></main>' : '');
    });
    await new Promise<void>((r) => site.listen(0, '127.0.0.1', r));
    const seen: number[] = [];
    try {
      const url = `http://127.0.0.1:${(site.address() as AddressInfo).port}/`;
      const r: any = await client.callTool({ name: 'scan_site', arguments: { url } }, undefined, { onprogress: (p) => seen.push(p.progress) });
      expect(r.isError).toBeFalsy();
      expect(r.structuredContent).toMatchObject({ pagesScanned: 2, pagesFound: 2, pagesNotTested: 0 });
      expect(text(r)).toContain('On 2 pages: ');
      expect(seen).toEqual([1, 2]);

      const pack: any = await client.callTool({ name: 'regulator_pack', arguments: { url, kind: 'eaa', organization: 'Shop BV' } });
      expect(pack.content).toHaveLength(2);
      expect(text(pack)).toMatch(/^Shop BV is committed/m);
      expect(text(pack)).toContain('[TO CONFIRM: email, phone or contact form]');
      expect(pack.content[1].text).toMatch(/\| 1 \| Images must have alternative text/);
    } finally {
      site.close();
    }
  });

  it('scan_url returns an error result, not a crash, for bad hosts', async () => {
    const r: any = await client.callTool({ name: 'scan_url', arguments: { url: 'http://127.0.0.1:9/' } });
    expect(r.isError).toBe(true);
  });
});
