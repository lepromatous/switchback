// `npm start`: shows the site on this computer. People and problem reports need Cloudflare, so they stay closed here.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, normalize } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};
const root = new URL('../public/', import.meta.url);
const port = process.env.PORT ?? 8080;
createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)).replace(/^[/\\.]+/, '');
  try {
    const file = await readFile(new URL(path || 'index.html', root));
    response
      .writeHead(200, { 'content-type': TYPES[extname(path || '.html')] ?? 'application/octet-stream' })
      .end(file);
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
  }
}).listen(port, 'localhost', () => console.log(`Your site is at http://localhost:${port}  (Ctrl+C stops it)`));
