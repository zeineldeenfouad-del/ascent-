import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  createCompressionMiddleware,
  getStaticCacheControl,
  isCompressibleContentType,
  pickCompressionEncoding,
} from '../../server/httpPerformance';

function requestRaw(
  port: number,
  urlPath: string,
  headers: Record<string, string> = {},
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const req = http.get(
      { host: '127.0.0.1', port, path: urlPath, headers },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () =>
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks),
          }),
        );
      },
    );
    req.on('error', reject);
  });
}

describe('HTTP compression and static caching (UX 1.6)', () => {
  it('assigns immutable 1-year cache to hashed /assets/ files and no-cache to index.html', () => {
    assert.equal(
      getStaticCacheControl('/app/dist/assets/index-B5w_PW4d.js'),
      'public, max-age=31536000, immutable',
    );
    assert.equal(
      getStaticCacheControl('/app/dist/assets/index-C2XNYpLb.css'),
      'public, max-age=31536000, immutable',
    );
    assert.equal(
      getStaticCacheControl('/app/dist/index.html'),
      'no-cache, no-store, must-revalidate',
    );
    assert.equal(
      getStaticCacheControl('/app/public/garment-renders/oversized_hoodie_front.webp'),
      'public, max-age=86400',
    );
  });

  it('detects compressible types and selects br over gzip', () => {
    assert.equal(isCompressibleContentType('application/javascript; charset=utf-8'), true);
    assert.equal(isCompressibleContentType('text/html; charset=utf-8'), true);
    assert.equal(isCompressibleContentType('application/json'), true);
    assert.equal(isCompressibleContentType('image/webp'), false);
    assert.equal(isCompressibleContentType('model/gltf-binary'), false);

    assert.equal(pickCompressionEncoding('gzip, deflate, br'), 'br');
    assert.equal(pickCompressionEncoding('gzip, deflate'), 'gzip');
    assert.equal(pickCompressionEncoding('br;q=0, gzip;q=1'), 'gzip');
    assert.equal(pickCompressionEncoding('identity'), null);
  });

  it('compresses JS/JSON responses over HTTP with gzip and br while leaving binary untouched', async () => {
    const app = express();
    app.use(createCompressionMiddleware(256));
    const bigJs = `export const data = "${'ascent-shop-'.repeat(400)}";`;
    app.get('/assets/app-Abc12345.js', (_req, res) => {
      res.setHeader('Cache-Control', getStaticCacheControl('/dist/assets/app-Abc12345.js'));
      res.type('application/javascript').send(bigJs);
    });
    app.get('/index.html', (_req, res) => {
      res.setHeader('Cache-Control', getStaticCacheControl('/dist/index.html'));
      res.type('text/html').send(`<html><body>${'hello '.repeat(200)}</body></html>`);
    });
    app.get('/img.webp', (_req, res) => {
      res.type('image/webp').send(Buffer.alloc(2048, 7));
    });

    const server = await new Promise<http.Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    try {
      const addr = server.address();
      assert.ok(addr && typeof addr === 'object');
      const port = addr.port;

      const gzRes = await requestRaw(port, '/assets/app-Abc12345.js', {
        'Accept-Encoding': 'gzip',
      });
      assert.equal(gzRes.status, 200);
      assert.equal(gzRes.headers['content-encoding'], 'gzip');
      assert.equal(gzRes.headers['cache-control'], 'public, max-age=31536000, immutable');
      assert.ok(gzRes.body.length < Buffer.byteLength(bigJs) / 4);
      assert.equal(zlib.gunzipSync(gzRes.body).toString('utf8'), bigJs);

      const brRes = await requestRaw(port, '/index.html', {
        'Accept-Encoding': 'gzip, br',
      });
      assert.equal(brRes.status, 200);
      assert.equal(brRes.headers['content-encoding'], 'br');
      assert.equal(brRes.headers['cache-control'], 'no-cache, no-store, must-revalidate');
      assert.ok(zlib.brotliDecompressSync(brRes.body).toString('utf8').includes('hello'));

      const imgRes = await requestRaw(port, '/img.webp', {
        'Accept-Encoding': 'gzip, br',
      });
      assert.equal(imgRes.status, 200);
      assert.equal(imgRes.headers['content-encoding'], undefined);
      assert.equal(imgRes.body.length, 2048);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('delivers large files from disk completely, and leaves byte ranges uncompressed', { timeout: 20_000 }, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ascent-http-'));
    const content = `// ${randomBytes(750_000).toString('base64')}`;
    fs.writeFileSync(path.join(dir, 'big.js'), content);
    const app = express();
    app.use(createCompressionMiddleware());
    app.use(express.static(dir));
    const server = await new Promise<http.Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    try {
      const addr = server.address();
      assert.ok(addr && typeof addr === 'object');
      const signal = AbortSignal.timeout(10_000);
      for (const encoding of ['br', 'gzip']) {
        const res: globalThis.Response = await fetch(`http://127.0.0.1:${addr.port}/big.js`, {
          headers: { 'Accept-Encoding': encoding },
          signal,
        });
        assert.equal(res.headers.get('content-encoding'), encoding);
        assert.ok((await res.text()) === content, `${encoding} body should match the file`);
      }

      const range = await requestRaw(addr.port, '/big.js', {
        'Accept-Encoding': 'gzip, br',
        Range: 'bytes=0-4999',
      });
      assert.equal(range.status, 206);
      assert.equal(range.headers['content-encoding'], undefined);
      assert.equal(range.body.toString('utf8'), content.slice(0, 5000));
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
