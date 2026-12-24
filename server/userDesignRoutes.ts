import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Express, type Request, type RequestHandler, type Response } from 'express';
import sharp from 'sharp';
import {
  MAX_USER_DESIGN_BYTES,
  SAFE_ID_PATTERN,
  buildStorageKey,
  extToMime,
  sanitizeOriginalFileName,
  type UserDesignExt,
  type UserDesignMimeType,
} from '../src/lib/userDesigns.ts';
import { fetchFile, forgetFile, keepFile } from './cloudStore.ts';

interface VerifiedUser {
  uid: string;
  email: string;
}

interface RegisterUserDesignDeps {
  app: Express;
  verifyBearer: (req: Request) => Promise<VerifiedUser | null>;
  uploadLimiter: RequestHandler;
}

const PRIVATE_USER_DESIGNS_DIR = path.resolve(process.cwd(), '.data', 'private-user-designs');
const ALLOWED_EXTS: readonly UserDesignExt[] = ['png', 'jpg', 'webp', 'gif'];

function resolveUserDir(uid: string): string | null {
  if (!SAFE_ID_PATTERN.test(uid)) return null;
  const resolved = path.resolve(PRIVATE_USER_DESIGNS_DIR, uid);
  if (!resolved.startsWith(PRIVATE_USER_DESIGNS_DIR + path.sep)) return null;
  return resolved;
}

function resolveUserDesignPath(uid: string, fileName: string): string | null {
  const userDir = resolveUserDir(uid);
  if (!userDir) return null;
  const cleanName = path.basename(fileName);
  if (!/^[a-zA-Z0-9_-]+\.(png|jpg|webp|gif)$/.test(cleanName)) return null;
  const resolved = path.resolve(userDir, cleanName);
  if (!resolved.startsWith(userDir + path.sep)) return null;
  return resolved;
}

function formatToExt(format: string | undefined): { ext: UserDesignExt; mimeType: UserDesignMimeType } | null {
  switch (format) {
    case 'png':
      return { ext: 'png', mimeType: 'image/png' };
    case 'jpeg':
      return { ext: 'jpg', mimeType: 'image/jpeg' };
    case 'webp':
      return { ext: 'webp', mimeType: 'image/webp' };
    case 'gif':
      return { ext: 'gif', mimeType: 'image/gif' };
    default:
      return null;
  }
}

function setPrivateImageHeaders(res: Response, mimeType: string): void {
  res.setHeader('Content-Type', mimeType);
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Content-Disposition', 'inline');
}

async function locateExistingOrCloudDesign(
  uid: string,
  designId: string,
  hintExt?: string,
): Promise<{ filePath: string; ext: UserDesignExt } | null> {
  const candidates: UserDesignExt[] =
    hintExt && ALLOWED_EXTS.includes(hintExt as UserDesignExt)
      ? [hintExt as UserDesignExt]
      : [...ALLOWED_EXTS];

  // Fast path: check disk first
  for (const ext of candidates) {
    const filePath = resolveUserDesignPath(uid, `${designId}.${ext}`);
    if (filePath && fs.existsSync(filePath)) {
      return { filePath, ext };
    }
  }
  // Cloud restore path (after container restart)
  for (const ext of candidates) {
    const filePath = resolveUserDesignPath(uid, `${designId}.${ext}`);
    if (!filePath) continue;
    try {
      const ok = await fetchFile(filePath);
      if (ok && fs.existsSync(filePath)) {
        return { filePath, ext };
      }
    } catch {
      // Continue checking remaining candidate extensions
    }
  }
  return null;
}

export function registerUserDesignRoutes({
  app,
  verifyBearer,
  uploadLimiter,
}: RegisterUserDesignDeps): void {
  const rawImageParser = express.raw({
    type: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'],
    limit: `${Math.ceil(MAX_USER_DESIGN_BYTES / (1024 * 1024))}mb`,
  });

  const rawBodyErrorHandler = (
    err: { type?: string; status?: number } | null,
    _req: Request,
    res: Response,
    next: express.NextFunction,
  ) => {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      res.status(413).json({ error: 'Image is too large. Maximum allowed size is 10 MB.' });
      return;
    }
    if (err) {
      res.status(400).json({ error: 'Could not read uploaded image file.' });
      return;
    }
    next();
  };

  // Upload a private customer image (stores exact original bytes untouched + generates lightweight thumbnail)
  app.post(
    '/api/my-designs/upload',
    uploadLimiter,
    rawImageParser,
    rawBodyErrorHandler,
    async (req: Request, res: Response) => {
      const user = await verifyBearer(req);
      if (!user) {
        res.status(401).json({ error: 'Please sign in to save designs permanently to your account.' });
        return;
      }

      const userDir = resolveUserDir(user.uid);
      if (!userDir) {
        res.status(400).json({ error: 'Invalid account identifier.' });
        return;
      }

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({
          error: 'Please upload a valid PNG, JPG, WebP, or GIF image (maximum 10 MB).',
        });
        return;
      }

      if (req.body.length > MAX_USER_DESIGN_BYTES) {
        res.status(413).json({ error: 'Image is too large. Maximum allowed size is 10 MB.' });
        return;
      }

      const rawId = typeof req.headers['x-design-id'] === 'string'
        ? req.headers['x-design-id'].trim()
        : '';
      const designId = SAFE_ID_PATTERN.test(rawId)
        ? rawId
        : `ud_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}`;

      const rawFileNameHeader = typeof req.headers['x-original-filename'] === 'string'
        ? req.headers['x-original-filename']
        : '';
      let decodedHeaderName = rawFileNameHeader;
      try {
        decodedHeaderName = decodeURIComponent(rawFileNameHeader);
      } catch {
        // Keep raw value safely sanitized below
      }

      let meta: { format?: string; width?: number; height?: number };
      try {
        meta = await sharp(req.body, { limitInputPixels: 40_000_000 }).metadata();
      } catch {
        res.status(400).json({
          error: 'The uploaded file is corrupted or is not a supported image (PNG, JPG, WebP, or GIF).',
        });
        return;
      }

      const detected = formatToExt(meta.format);
      if (!detected || !meta.width || !meta.height) {
        res.status(400).json({
          error: 'Unsupported image format. Only PNG, JPG, WebP, and GIF images are allowed.',
        });
        return;
      }

      const storageKey = buildStorageKey(designId, detected.ext);
      const originalPath = resolveUserDesignPath(user.uid, storageKey);
      const thumbPath = resolveUserDesignPath(user.uid, `${designId}_thumb.webp`);
      if (!originalPath || !thumbPath) {
        res.status(400).json({ error: 'Invalid design file path.' });
        return;
      }

      const originalFileName = sanitizeOriginalFileName(decodedHeaderName, detected.ext);

      try {
        fs.mkdirSync(userDir, { recursive: true });
        // Preserve the EXACT original uploaded binary bytes untouched
        fs.writeFileSync(originalPath, req.body);
        keepFile(originalPath);

        let hasThumb = false;
        try {
          const thumbBuf = await sharp(req.body, { limitInputPixels: 40_000_000, animated: false })
            .rotate()
            .resize({ width: 360, height: 360, fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 82 })
            .toBuffer();
          fs.writeFileSync(thumbPath, thumbBuf);
          keepFile(thumbPath);
          hasThumb = true;
        } catch {
          hasThumb = false;
        }

        res.status(201).json({
          ok: true,
          designId,
          storageKey,
          originalFileName,
          mimeType: detected.mimeType,
          ext: detected.ext,
          fileSizeBytes: req.body.length,
          width: meta.width,
          height: meta.height,
          hasThumb,
        });
      } catch (err) {
        console.error('[my-designs] Upload failed:', err instanceof Error ? err.message : err);
        res.status(500).json({
          error: 'Could not save your image right now. Please try again in a moment.',
        });
      }
    },
  );

  // Serve exact original uploaded image ONLY to its authenticated owner
  app.get('/api/my-designs/:designId/file', async (req: Request, res: Response) => {
    const user = await verifyBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required to view private designs.' });
      return;
    }

    const designId = String(req.params.designId || '').trim();
    if (!SAFE_ID_PATTERN.test(designId)) {
      res.status(400).json({ error: 'Invalid design ID.' });
      return;
    }

    const hintExt = typeof req.query.ext === 'string' ? req.query.ext.trim().toLowerCase() : undefined;
    const found = await locateExistingOrCloudDesign(user.uid, designId, hintExt);
    if (!found) {
      res.status(404).json({ error: 'Design file not found.' });
      return;
    }

    try {
      const bytes = fs.readFileSync(found.filePath);
      setPrivateImageHeaders(res, extToMime(found.ext));
      res.send(bytes);
    } catch {
      res.status(500).json({ error: 'Could not read saved design file.' });
    }
  });

  // Serve lightweight thumbnail ONLY to its authenticated owner (falls back to original)
  app.get('/api/my-designs/:designId/thumb', async (req: Request, res: Response) => {
    const user = await verifyBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required to view private designs.' });
      return;
    }

    const designId = String(req.params.designId || '').trim();
    if (!SAFE_ID_PATTERN.test(designId)) {
      res.status(400).json({ error: 'Invalid design ID.' });
      return;
    }

    const thumbPath = resolveUserDesignPath(user.uid, `${designId}_thumb.webp`);
    if (thumbPath) {
      const thumbReady = fs.existsSync(thumbPath) || (await fetchFile(thumbPath).catch(() => false));
      if (thumbReady && fs.existsSync(thumbPath)) {
        try {
          const bytes = fs.readFileSync(thumbPath);
          setPrivateImageHeaders(res, 'image/webp');
          res.send(bytes);
          return;
        } catch {
          // Fall through to original file
        }
      }
    }

    const hintExt = typeof req.query.ext === 'string' ? req.query.ext.trim().toLowerCase() : undefined;
    const found = await locateExistingOrCloudDesign(user.uid, designId, hintExt);
    if (!found) {
      res.status(404).json({ error: 'Design thumbnail not found.' });
      return;
    }

    try {
      const bytes = fs.readFileSync(found.filePath);
      setPrivateImageHeaders(res, extToMime(found.ext));
      res.send(bytes);
    } catch {
      res.status(500).json({ error: 'Could not read design thumbnail.' });
    }
  });

  // Delete original + thumbnail files strictly inside authenticated owner's folder
  app.delete('/api/my-designs/:designId', uploadLimiter, async (req: Request, res: Response) => {
    const user = await verifyBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required to delete private designs.' });
      return;
    }

    const designId = String(req.params.designId || '').trim();
    if (!SAFE_ID_PATTERN.test(designId)) {
      res.status(400).json({ error: 'Invalid design ID.' });
      return;
    }

    for (const ext of ALLOWED_EXTS) {
      const origPath = resolveUserDesignPath(user.uid, `${designId}.${ext}`);
      if (!origPath) continue;
      if (fs.existsSync(origPath)) {
        try {
          fs.unlinkSync(origPath);
        } catch {
          // Ignore unlink race
        }
      }
      forgetFile(origPath);
    }

    const thumbPath = resolveUserDesignPath(user.uid, `${designId}_thumb.webp`);
    if (thumbPath) {
      if (fs.existsSync(thumbPath)) {
        try {
          fs.unlinkSync(thumbPath);
        } catch {
          // Ignore unlink race
        }
      }
      forgetFile(thumbPath);
    }

    res.json({ ok: true });
  });
}
