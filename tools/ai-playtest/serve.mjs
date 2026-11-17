import { once } from 'node:events';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const contentTypes = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.webp': 'image/webp', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav', '.woff2': 'font/woff2', '.woff': 'font/woff',
}));

const entry = '/beginner-preview.html';

export function allowedAsset(pathname, entryPath) {
  if (/%(?:00|2e|2f|5c)/i.test(pathname)) return false;
  if (entryPath === entry && /^\/beginner-preview\.(?:js|css)$/.test(pathname)) return true;
  if (/^\/(?:style\.css|favicon\.ico)$/.test(pathname)) return true;
  return /^\/(?:assets|css|js|sounds|images|fonts)\//.test(pathname)
    && contentTypes.has(path.posix.extname(pathname).toLowerCase());
}

export async function servePreview(startLevel = 1) {
  const root = await realpath(fileURLToPath(new URL('../../', import.meta.url)));
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1');
      if (request.method !== 'GET' || (url.pathname !== entry && !allowedAsset(url.pathname, entry))) {
        return response.writeHead(404).end('Not found');
      }
      const relative = decodeURIComponent(url.pathname).slice(1);
      const file = await realpath(path.resolve(root, relative));
      const location = path.relative(root, file);
      if (location.startsWith('..') || path.isAbsolute(location)) return response.writeHead(404).end('Not found');
      const fileInfo = await stat(file);
      if (!fileInfo.isFile()) return response.writeHead(404).end('Not found');
      response.writeHead(200, {
        'content-length': fileInfo.size,
        'content-type': contentTypes.get(path.extname(file).toLowerCase()),
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'self'; connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'",
      });
      createReadStream(file).on('error', () => response.destroy()).pipe(response);
    } catch {
      response.writeHead(404).end('Not found');
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    target: new URL(`http://127.0.0.1:${server.address().port}${entry}?playtest=1&start=${startLevel}`),
    close: () => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())),
  };
}
