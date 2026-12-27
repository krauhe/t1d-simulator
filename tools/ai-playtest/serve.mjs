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

const previewEntry = '/beginner-preview.html';
const mainEntry = '/index.html';

export function resolveEntry(app = 'preview') {
  if (app === 'preview') return { app: 'preview', entryPath: previewEntry, levelCount: 16 };
  if (app === 'main') return { app: 'main', entryPath: mainEntry, levelCount: 10 };
  throw new Error('Unknown app target. Use "preview" or "main".');
}

export function allowedAsset(pathname, entryPath) {
  if (/%(?:00|2e|2f|5c)/i.test(pathname)) return false;
  if (entryPath === previewEntry && /^\/beginner-preview\.(?:js|css)$/.test(pathname)) return true;
  if (/^\/(?:style\.css|favicon\.ico)$/.test(pathname)) return true;
  return /^\/(?:assets|css|js|sounds|images|fonts)\//.test(pathname)
    && contentTypes.has(path.posix.extname(pathname).toLowerCase());
}

export async function servePreview(startLevel = 1, options = {}) {
  const { app, entryPath, levelCount } = resolveEntry(options.app ?? 'preview');
  const root = await realpath(fileURLToPath(new URL('../../', import.meta.url)));
  const csp = app === 'main'
    ? "default-src 'self'; script-src 'self' 'unsafe-inline'; connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'"
    : "default-src 'self'; connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'";
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1');
      if (request.method !== 'GET' || (url.pathname !== entryPath && !allowedAsset(url.pathname, entryPath))) {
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
        'content-security-policy': csp,
      });
      createReadStream(file).on('error', () => response.destroy()).pipe(response);
    } catch {
      response.writeHead(404).end('Not found');
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const query = app === 'main'
    ? 't1d_platform=desktop'
    : `playtest=1&start=${startLevel}`;
  return {
    app,
    levelCount,
    target: new URL(`http://127.0.0.1:${server.address().port}${entryPath}?${query}`),
    close: () => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())),
  };
}
