import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = resolve(fileURLToPath(new URL('../out/', import.meta.url)));
const port = Number(process.env.PREVIEW_PORT ?? 3101);
const host = process.env.PREVIEW_HOST ?? 'localhost';

const CONTENT_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

async function isFile(path) {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

async function resolveFile(pathname) {
  const candidate = normalize(join(outDir, pathname));

  if (candidate !== outDir && !candidate.startsWith(`${outDir}${sep}`)) {
    return undefined;
  }

  if (extname(pathname) && !pathname.endsWith('/')) {
    return (await isFile(candidate)) ? candidate : undefined;
  }

  const index = join(candidate, 'index.html');
  return (await isFile(index)) ? index : undefined;
}

createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://${request.headers.host}`);
  const pathname = decodeURIComponent(url.pathname);

  const file = await resolveFile(pathname);
  if (!file) {
    response.writeHead(404, { 'content-type': CONTENT_TYPES['.html'] });
    createReadStream(join(outDir, '404.html')).pipe(response);
    return;
  }

  if (!extname(pathname) && !pathname.endsWith('/')) {
    response.writeHead(301, { location: `${pathname}/${url.search}` });
    response.end();
    return;
  }

  response.writeHead(200, {
    'content-type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream',
  });
  createReadStream(file).pipe(response);
}).listen(port, host, () => {
  console.log(`Static export on http://${host}:${port}`);
});
