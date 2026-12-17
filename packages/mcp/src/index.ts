#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { closeBrowser, createServer } from './server.js';

const server = createServer();
await server.connect(new StdioServerTransport());
for (const sig of ['SIGINT', 'SIGTERM'] as const)
  process.on(sig, () => void closeBrowser().finally(() => process.exit(0)));
process.stdin.on('close', () => void closeBrowser());
