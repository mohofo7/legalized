// Local server: `pnpm --filter @legalized/web build && pnpm --filter @legalized/web dev`
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { api, page } from './handler.js';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES: Record<string, string> = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const port = Number(process.env.PORT ?? 3000);

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${port}`);
  try {
    let r: Response;
    if (url.pathname === '/' || url.pathname === '/report') r = await page(new Request(url));
    else if (url.pathname === '/api/scan') r = await api(new Request(url));
    else {
      const file = normalize(join(PUBLIC, url.pathname));
      if (!file.startsWith(PUBLIC)) throw new Error('bad path');
      r = new Response(await readFile(file), { headers: { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' } });
    }
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(port, () => console.log(`legalized web on http://localhost:${port}`));
