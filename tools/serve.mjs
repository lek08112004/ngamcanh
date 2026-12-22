// Serves the repo root to this machine only, for development and the tests: `npm run serve`,
// or `node tools/serve.mjs [port] [folder]`. Files are revalidated on every load, so an edit
// shows on reload.
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

const [port = '8765', folder = '.'] = process.argv.slice(2);
const root = resolve(folder);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

createServer((req, res) => {
  let file;
  try {
    file = join(root, normalize(decodeURIComponent(new URL(req.url, 'http://localhost').pathname)));
    if (file !== root && !file.startsWith(root + sep)) throw new Error('outside the folder');
    if (statSync(file).isDirectory()) file = join(file, 'index.html');
    res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': statSync(file).size, 'Cache-Control': 'no-cache' });
  } catch (e) {
    res.writeHead(404).end();
    return;
  }
  if (req.method === 'HEAD') res.end(); else createReadStream(file).on('error', () => res.destroy()).pipe(res);
}).listen(Number(port), '127.0.0.1', () => console.log(`http://127.0.0.1:${port}  (${root})`));
