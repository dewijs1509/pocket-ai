// Local preview server that runs the production Worker routing against dist/.
// Usage: cd website && node scripts/dev-worker.mjs [port]
import {createServer} from 'node:http';
import {readFile, stat} from 'node:fs/promises';
import {dirname, extname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';

import worker from '../worker.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dist = join(__dirname, '..', 'dist');
const port = Number(process.argv[2] || process.env.PORT || 3000);
const host = process.env.HOST || '0.0.0.0';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

const env = {
  ASSETS: {
    async fetch(request) {
      const url = new URL(request.url);
      const relative = normalize(decodeURIComponent(url.pathname)).replace(
        /^([/\\])+/,
        '',
      );
      const file = join(dist, relative);
      if (!file.startsWith(dist)) {
        return new Response('Not found', {status: 404});
      }
      try {
        const info = await stat(file);
        if (!info.isFile()) {
          return new Response('Not found', {status: 404});
        }
        const body = request.method === 'HEAD' ? null : await readFile(file);
        return new Response(body, {
          status: 200,
          headers: {
            'Content-Type': TYPES[extname(file)] || 'application/octet-stream',
            'Content-Length': String(info.size),
          },
        });
      } catch {
        return new Response('Not found', {status: 404});
      }
    },
  },
};

createServer(async (req, res) => {
  try {
    const url = `http://${req.headers.host || `localhost:${port}`}${req.url || '/'}`;
    const request = new Request(url, {
      method: req.method,
      headers: req.headers,
    });
    const response = await worker.fetch(request, env);
    res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
    if (req.method === 'HEAD' || !response.body) {
      res.end();
      return;
    }
    const reader = response.body.getReader();
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      res.write(Buffer.from(value));
    }
    res.end();
  } catch (error) {
    res.writeHead(500, {'Content-Type': 'text/plain; charset=utf-8'});
    res.end(`Preview error: ${error?.message || error}`);
  }
}).listen(port, host, () => {
  console.log(`POCKET AI preview worker listening on http://${host}:${port}`);
});
