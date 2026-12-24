import type { NextFunction, Request, Response } from 'express';
import path from 'path';
import zlib from 'zlib';

const HASHED_ASSET_RE = /(?:^|[\\/])assets[\\/].+-[A-Za-z0-9_-]{6,}\.[A-Za-z0-9]+$/;
const LONG_STATIC_EXT_RE = /\.(webp|png|jpe?g|gif|ico|svg|woff2?|ttf|eot|glb|gltf|wasm)$/i;
const COMPRESSIBLE_MIME_RE =
  /^(?:text\/|application\/(?:javascript|ecmascript|json|xml|wasm|manifest\+json)|image\/svg\+xml)/i;

export function getStaticCacheControl(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/');
  const base = path.posix.basename(normalized).toLowerCase();
  if (base === 'index.html' || base.endsWith('.html')) {
    return 'no-cache, no-store, must-revalidate';
  }
  if (HASHED_ASSET_RE.test(normalized)) {
    return 'public, max-age=31536000, immutable';
  }
  if (
    normalized.includes('/garment-renders/') ||
    normalized.includes('/models/') ||
    normalized.includes('/designs/') ||
    normalized.includes('/mediapipe-wasm/') ||
    LONG_STATIC_EXT_RE.test(base)
  ) {
    return 'public, max-age=86400';
  }
  return 'public, max-age=3600';
}

export function isCompressibleContentType(contentType: string | number | string[] | undefined): boolean {
  if (!contentType) return false;
  const raw = Array.isArray(contentType) ? contentType[0] : String(contentType);
  const mime = raw.split(';')[0]?.trim() ?? '';
  return COMPRESSIBLE_MIME_RE.test(mime);
}

export function pickCompressionEncoding(
  acceptEncodingHeader: string | string[] | undefined,
): 'br' | 'gzip' | null {
  if (!acceptEncodingHeader) return null;
  const header = Array.isArray(acceptEncodingHeader)
    ? acceptEncodingHeader.join(',')
    : acceptEncodingHeader;
  const tokens = header
    .toLowerCase()
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  const weights = new Map<string, number>();
  for (const token of tokens) {
    const [enc, ...params] = token.split(';').map((p) => p.trim());
    if (!enc) continue;
    let q = 1;
    for (const p of params) {
      if (p.startsWith('q=')) {
        const parsed = Number.parseFloat(p.slice(2));
        if (Number.isFinite(parsed)) q = parsed;
      }
    }
    weights.set(enc, q);
  }

  if ((weights.get('br') ?? 0) > 0) return 'br';
  if ((weights.get('gzip') ?? 0) > 0) return 'gzip';
  return null;
}

function appendVaryAcceptEncoding(res: Response): void {
  const existing = res.getHeader('Vary');
  if (!existing) {
    res.setHeader('Vary', 'Accept-Encoding');
    return;
  }
  const str = Array.isArray(existing) ? existing.join(', ') : String(existing);
  if (!str.toLowerCase().split(',').map((s) => s.trim()).includes('accept-encoding')) {
    res.setHeader('Vary', `${str}, Accept-Encoding`);
  }
}

export function createCompressionMiddleware(minBytes = 1024) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'HEAD') {
      next();
      return;
    }

    const encoding = pickCompressionEncoding(req.headers['accept-encoding']);
    if (!encoding) {
      next();
      return;
    }

    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    const origWriteHead = res.writeHead.bind(res);

    let decided = false;
    let stream: zlib.BrotliCompress | zlib.Gzip | null = null;
    let pendingStatusCode: number | null = null;
    let pendingStatusMessage: string | undefined;

    const decide = (initialChunkLen: number, isEndOnly: boolean) => {
      if (decided) return;
      decided = true;
      res.writeHead = origWriteHead;

      const status = pendingStatusCode ?? res.statusCode;
      // 206 answers carry byte ranges of the original file, so they must not be compressed.
      if (status === 204 || status === 206 || status === 304 || status < 200) {
        if (pendingStatusCode !== null) {
          origWriteHead(pendingStatusCode, pendingStatusMessage);
        }
        return;
      }

      if (res.getHeader('Content-Encoding')) {
        if (pendingStatusCode !== null) {
          origWriteHead(pendingStatusCode, pendingStatusMessage);
        }
        return;
      }

      const cc = String(res.getHeader('Cache-Control') ?? '').toLowerCase();
      if (cc.includes('no-transform')) {
        if (pendingStatusCode !== null) {
          origWriteHead(pendingStatusCode, pendingStatusMessage);
        }
        return;
      }

      if (!isCompressibleContentType(res.getHeader('Content-Type'))) {
        if (pendingStatusCode !== null) {
          origWriteHead(pendingStatusCode, pendingStatusMessage);
        }
        return;
      }

      appendVaryAcceptEncoding(res);

      const clHeader = res.getHeader('Content-Length');
      const knownLen =
        typeof clHeader === 'number'
          ? clHeader
          : typeof clHeader === 'string' && /^\d+$/.test(clHeader)
            ? Number(clHeader)
            : isEndOnly
              ? initialChunkLen
              : null;

      if (knownLen !== null && knownLen < minBytes) {
        if (pendingStatusCode !== null) {
          origWriteHead(pendingStatusCode, pendingStatusMessage);
        }
        return;
      }

      res.setHeader('Content-Encoding', encoding);
      res.removeHeader('Content-Length');

      if (pendingStatusCode !== null) {
        origWriteHead(pendingStatusCode, pendingStatusMessage);
      }

      stream =
        encoding === 'br'
          ? zlib.createBrotliCompress({
              params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
            })
          : zlib.createGzip({ level: 6 });

      stream.on('data', (compressedChunk: Buffer) => {
        if (!origWrite(compressedChunk)) stream?.pause();
      });
      res.on('drain', () => {
        stream?.resume();
      });
      // Files are piped into res, and the pipe waits for 'drain' on res after a full
      // write. Without this, every file larger than the compressor's buffer hangs.
      stream.on('drain', () => {
        res.emit('drain');
      });
      stream.on('end', () => {
        origEnd();
      });
      res.on('close', () => {
        stream?.destroy();
      });
    };

    const chunkByteLength = (chunk: unknown, enc?: BufferEncoding): number => {
      if (chunk == null) return 0;
      if (Buffer.isBuffer(chunk)) return chunk.length;
      if (chunk instanceof Uint8Array) return chunk.byteLength;
      if (typeof chunk === 'string') return Buffer.byteLength(chunk, enc ?? 'utf8');
      return 0;
    };

    res.writeHead = ((
      statusCode: number,
      statusMessageOrHeaders?: string | Record<string, unknown>,
      maybeHeaders?: Record<string, unknown>,
    ) => {
      pendingStatusCode = statusCode;
      let headersObj: Record<string, unknown> | undefined;
      if (typeof statusMessageOrHeaders === 'string') {
        pendingStatusMessage = statusMessageOrHeaders;
        headersObj = maybeHeaders;
      } else {
        headersObj = statusMessageOrHeaders;
      }
      if (headersObj) {
        for (const [k, v] of Object.entries(headersObj)) {
          if (v !== undefined) {
            res.setHeader(k, v as string | number | readonly string[]);
          }
        }
      }
      return res;
    }) as typeof res.writeHead;

    res.write = ((
      chunk: unknown,
      encodingOrCb?: BufferEncoding | ((error: Error | null | undefined) => void),
      cb?: (error: Error | null | undefined) => void,
    ) => {
      const enc = typeof encodingOrCb === 'string' ? encodingOrCb : undefined;
      decide(chunkByteLength(chunk, enc), false);
      if (stream) {
        const callback = typeof encodingOrCb === 'function' ? encodingOrCb : cb;
        if (typeof chunk === 'string') {
          return stream.write(chunk, enc ?? 'utf8', callback);
        }
        return stream.write(chunk as Uint8Array, callback);
      }
      return origWrite(chunk as never, encodingOrCb as never, cb as never);
    }) as typeof res.write;

    res.end = ((
      chunkOrCb?: unknown,
      encodingOrCb?: BufferEncoding | (() => void),
      cb?: () => void,
    ) => {
      const hasChunk = typeof chunkOrCb !== 'function' && chunkOrCb !== undefined;
      const enc = typeof encodingOrCb === 'string' ? encodingOrCb : undefined;
      const len = hasChunk ? chunkByteLength(chunkOrCb, enc) : 0;
      decide(len, true);
      if (stream) {
        if (hasChunk) {
          if (typeof chunkOrCb === 'string') {
            stream.end(chunkOrCb, enc ?? 'utf8');
          } else {
            stream.end(chunkOrCb as Uint8Array);
          }
        } else {
          stream.end();
        }
        return res;
      }
      return origEnd(chunkOrCb as never, encodingOrCb as never, cb as never);
    }) as typeof res.end;

    next();
  };
}
