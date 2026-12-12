// A tiny static server for playing The Inkbound Labyrinth locally:
//   node serve.ts [port]
// then open the printed address in a desktop browser. No dependencies.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameDir = join(dirname(fileURLToPath(import.meta.url)), 'game');
const port = Number(process.argv[2] ?? 8080);

const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const server = createServer(async (request, response) => {
  const requested = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
  const relative = normalize(requested === '/' ? 'index.html' : requested.slice(1));
  if (relative.startsWith('..')) {
    response.writeHead(403).end('Outside the chart.');
    return;
  }
  try {
    const body = await readFile(join(gameDir, relative));
    response.writeHead(200, { 'content-type': contentTypes[extname(relative)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('No such corridor.');
  }
});

server.listen(port, () => {
  console.log(`The Inkbound Labyrinth is lit at http://localhost:${port}/`);
});
