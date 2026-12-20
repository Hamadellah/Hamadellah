import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { root } from './model.mjs';

const port = Number(process.env.PORT ?? 4173);
const paths = new Map([['/', 'preview.html'], ['/preview.html', 'preview.html'], ['/SETUP.md', 'SETUP.md']]);
createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const file = paths.get(path) ?? (/^\/cards\/[a-z\d-]+\.svg$/.test(path) ? path.slice(1) : null);
  if (!file) { res.writeHead(404).end(); return; }
  try {
    const mime = { svg: 'image/svg+xml', html: 'text/html', md: 'text/plain' }[file.split('.').at(-1)];
    const content = await readFile(new URL(file, root));
    res.writeHead(200, { 'Content-Type': `${mime}; charset=utf-8`, 'Cache-Control': 'no-store' });
    res.end(content);
  } catch (error) {
    if (res.headersSent) res.destroy(error);
    else res.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
    console.error(`Preview could not read ${file}: ${error.message}`);
  }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`));
