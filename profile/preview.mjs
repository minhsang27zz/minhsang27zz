import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { here } from './data.mjs';
import './render.mjs';

const port = Number(process.env.PORT || 4173);
const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  const page = path === '/' || path === '/preview.html';
  if (!page && !/^\/cards\/[a-z0-9-]+\.svg$/.test(path)) return res.writeHead(404).end();
  try {
    const body = await readFile(here(page ? 'preview.html' : path.slice(1)));
    res
      .writeHead(200, {
        'Content-Type': page ? 'text/html; charset=utf-8' : 'image/svg+xml',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      })
      .end(body);
  } catch {
    res.writeHead(404).end();
  }
});
server.listen(port, '127.0.0.1', () => console.log(`Preview http://127.0.0.1:${server.address().port}/`));
