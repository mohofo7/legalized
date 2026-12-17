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
    expect(tools.map((t) => t.name).sort()).toEqual(['explain_criterion', 'list_laws', 'scan_html', 'scan_url']);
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
  });

  it('scan_url returns an error result, not a crash, for bad hosts', async () => {
    const r: any = await client.callTool({ name: 'scan_url', arguments: { url: 'http://127.0.0.1:9/' } });
    expect(r.isError).toBe(true);
  });
});
