import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import type { OrderDesignAssetRecord } from '../src/types/studio.ts';
import { SAFE_ID_PATTERN } from '../src/lib/userDesigns.ts';
import { fetchFile, keepFile } from './cloudStore.ts';
import { sanitizeSvgPayload } from './svgSanitizer.ts';

function cleanAssetFileName(raw: string, fallbackExt: string): string {
  const base = path.basename(String(raw || '').trim()).replace(/[^a-zA-Z0-9._-]+/g, '_');
  const trimmed = base.replace(/^_+|_+$/g, '').slice(0, 120);
  return trimmed || `design.${fallbackExt}`;
}

const ORDER_DESIGN_ASSETS_DIR = path.resolve(process.cwd(), '.data', 'order-design-assets');
const PRIVATE_USER_DESIGNS_DIR = path.resolve(process.cwd(), '.data', 'private-user-designs');
const ALLOWED_USER_DESIGN_EXTS = ['png', 'jpg', 'webp', 'gif'] as const;
const MAX_ORDER_ASSET_BYTES = 12 * 1024 * 1024; // 12 MB per immutable asset

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function sanitizeOrderIdForPath(orderId: string): string | null {
  const clean = String(orderId || '').trim();
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(clean)) return null;
  return clean;
}

function resolveOrderAssetDir(orderId: string): string | null {
  const cleanId = sanitizeOrderIdForPath(orderId);
  if (!cleanId) return null;
  const resolved = path.resolve(ORDER_DESIGN_ASSETS_DIR, cleanId);
  if (!resolved.startsWith(ORDER_DESIGN_ASSETS_DIR + path.sep)) return null;
  return resolved;
}

export function resolveOrderAssetPath(orderId: string, fileName: string): string | null {
  const orderDir = resolveOrderAssetDir(orderId);
  if (!orderDir) return null;
  const cleanName = path.basename(String(fileName || ''));
  if (!/^[a-zA-Z0-9_-]+\.(png|jpg|webp|gif|svg)$/.test(cleanName)) return null;
  const resolved = path.resolve(orderDir, cleanName);
  if (!resolved.startsWith(orderDir + path.sep)) return null;
  return resolved;
}

function resolvePrivateUserDesignPath(uid: string, fileName: string): string | null {
  if (!SAFE_ID_PATTERN.test(uid)) return null;
  const userDir = path.resolve(PRIVATE_USER_DESIGNS_DIR, uid);
  if (!userDir.startsWith(PRIVATE_USER_DESIGNS_DIR + path.sep)) return null;
  const cleanName = path.basename(fileName);
  if (!/^[a-zA-Z0-9_-]+\.(png|jpg|webp|gif)$/.test(cleanName)) return null;
  const resolved = path.resolve(userDir, cleanName);
  if (!resolved.startsWith(userDir + path.sep)) return null;
  return resolved;
}

function extFromFormat(format: string | undefined): { ext: 'png' | 'jpg' | 'webp' | 'gif'; mimeType: string } | null {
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

function writeImmutableAssetBytes(params: {
  orderId: string;
  ext: 'png' | 'jpg' | 'webp' | 'gif' | 'svg';
  mimeType: string;
  buffer: Buffer;
  originalFileName: string;
  sourceType: OrderDesignAssetRecord['sourceType'];
  width?: number;
  height?: number;
  userDesignId?: string;
}): OrderDesignAssetRecord | null {
  const orderDir = resolveOrderAssetDir(params.orderId);
  if (!orderDir) return null;
  ensureDir(orderDir);

  const assetId = `oas_${crypto.randomBytes(8).toString('hex')}`;
  const fileName = `${assetId}.${params.ext}`;
  const targetPath = resolveOrderAssetPath(params.orderId, fileName);
  if (!targetPath) return null;

  fs.writeFileSync(targetPath, params.buffer);
  keepFile(targetPath);

  const sha256 = crypto.createHash('sha256').update(params.buffer).digest('hex');
  return {
    assetId,
    fileName,
    originalFileName: cleanAssetFileName(params.originalFileName || `design.${params.ext}`, params.ext),
    mimeType: params.mimeType,
    sizeBytes: params.buffer.length,
    ...(typeof params.width === 'number' && params.width > 0 ? { width: params.width } : {}),
    ...(typeof params.height === 'number' && params.height > 0 ? { height: params.height } : {}),
    sha256,
    sourceType: params.sourceType,
    ...(params.userDesignId ? { userDesignId: params.userDesignId.slice(0, 80) } : {}),
    createdAt: Date.now(),
  };
}

/**
 * Copies the exact untouched original file from a customer's private My Designs library
 * into an immutable order-scoped asset directory so future renames or deletions in
 * My Designs never mutate or break submitted orders.
 */
export async function snapshotOrderAssetFromUserDesign(params: {
  orderId: string;
  uid: string;
  userDesignId: string;
  originalFileName?: string;
}): Promise<{ asset: OrderDesignAssetRecord; dataUrl: string } | null> {
  if (!SAFE_ID_PATTERN.test(params.uid) || !SAFE_ID_PATTERN.test(params.userDesignId)) {
    return null;
  }

  let foundPath: string | null = null;
  for (const ext of ALLOWED_USER_DESIGN_EXTS) {
    const candidate = resolvePrivateUserDesignPath(params.uid, `${params.userDesignId}.${ext}`);
    if (!candidate) continue;
    if (fs.existsSync(candidate)) {
      foundPath = candidate;
      break;
    }
    const fetched = await fetchFile(candidate).catch(() => false);
    if (fetched && fs.existsSync(candidate)) {
      foundPath = candidate;
      break;
    }
  }
  if (!foundPath) return null;

  const bytes = fs.readFileSync(foundPath);
  if (bytes.length === 0 || bytes.length > MAX_ORDER_ASSET_BYTES) return null;

  const meta = await sharp(bytes, { limitInputPixels: 64_000_000 }).metadata().catch(() => null);
  const fmt = extFromFormat(meta?.format);
  if (!fmt) return null;

  const asset = writeImmutableAssetBytes({
    orderId: params.orderId,
    ext: fmt.ext,
    mimeType: fmt.mimeType,
    buffer: bytes,
    originalFileName: params.originalFileName || `${params.userDesignId}.${fmt.ext}`,
    sourceType: 'uploaded',
    width: meta?.width,
    height: meta?.height,
    userDesignId: params.userDesignId,
  });
  if (!asset) return null;

  const dataUrl = `data:${fmt.mimeType};base64,${bytes.toString('base64')}`;
  return { asset, dataUrl };
}

/**
 * Validates and persists a raster (PNG/JPEG/WebP/GIF) or SVG data URL as an immutable
 * order asset. Never alters raster pixel bytes for original uploaded rasters.
 */
export async function snapshotOrderAssetFromDataUrl(params: {
  orderId: string;
  dataUrl: string;
  sourceType: OrderDesignAssetRecord['sourceType'];
  originalFileName?: string;
  userDesignId?: string;
}): Promise<{ asset: OrderDesignAssetRecord; dataUrl: string; svgText?: string } | null> {
  const raw = String(params.dataUrl || '').trim();
  if (!raw) return null;

  // Handle SVG data URLs
  if (raw.startsWith('data:image/svg+xml')) {
    const commaIdx = raw.indexOf(',');
    if (commaIdx === -1) return null;
    const header = raw.slice(0, commaIdx).toLowerCase();
    const body = raw.slice(commaIdx + 1);
    const decoded = header.includes(';base64')
      ? Buffer.from(body, 'base64').toString('utf8')
      : decodeURIComponent(body);
    return snapshotOrderAssetFromSvg({
      orderId: params.orderId,
      svgText: decoded,
      sourceType: params.sourceType === 'uploaded' ? 'uploaded' : 'ai_svg',
      originalFileName: params.originalFileName || 'artwork.svg',
      userDesignId: params.userDesignId,
    });
  }

  const match = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i.exec(raw);
  if (!match) return null;

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_ORDER_ASSET_BYTES) return null;

  const meta = await sharp(buffer, { limitInputPixels: 64_000_000 }).metadata().catch(() => null);
  const fmt = extFromFormat(meta?.format);
  if (!fmt || !meta?.width || !meta?.height) return null;

  const asset = writeImmutableAssetBytes({
    orderId: params.orderId,
    ext: fmt.ext,
    mimeType: fmt.mimeType,
    buffer,
    originalFileName: params.originalFileName || `design.${fmt.ext}`,
    sourceType: params.sourceType,
    width: meta.width,
    height: meta.height,
    userDesignId: params.userDesignId,
  });
  if (!asset) return null;

  const normalizedDataUrl = `data:${fmt.mimeType};base64,${buffer.toString('base64')}`;
  return { asset, dataUrl: normalizedDataUrl };
}

/**
 * Sanitizes and persists an SVG artwork payload as an immutable order asset.
 */
export function snapshotOrderAssetFromSvg(params: {
  orderId: string;
  svgText: string;
  sourceType: OrderDesignAssetRecord['sourceType'];
  originalFileName?: string;
  userDesignId?: string;
}): { asset: OrderDesignAssetRecord; dataUrl: string; svgText: string } | null {
  const sanitized = sanitizeSvgPayload(params.svgText);
  const cleanSvg = sanitized.sanitized?.trim() ?? '';
  if (!cleanSvg || !cleanSvg.includes('<svg')) return null;
  const buf = Buffer.from(cleanSvg, 'utf8');
  if (buf.length === 0 || buf.length > 2 * 1024 * 1024) return null;

  const asset = writeImmutableAssetBytes({
    orderId: params.orderId,
    ext: 'svg',
    mimeType: 'image/svg+xml',
    buffer: buf,
    originalFileName: params.originalFileName || 'vector-design.svg',
    sourceType: params.sourceType,
    userDesignId: params.userDesignId,
  });
  if (!asset) return null;

  const dataUrl = `data:image/svg+xml;base64,${buf.toString('base64')}`;
  return { asset, dataUrl, svgText: cleanSvg };
}

/**
 * Reads an immutable order design asset from disk (fetching from cloud persistence if needed).
 */
export async function readOrderDesignAssetFile(
  orderId: string,
  fileName: string,
): Promise<{ path: string; buffer: Buffer } | null> {
  const fullPath = resolveOrderAssetPath(orderId, fileName);
  if (!fullPath) return null;
  if (!fs.existsSync(fullPath)) {
    await fetchFile(fullPath).catch(() => false);
  }
  if (!fs.existsSync(fullPath)) return null;
  return { path: fullPath, buffer: fs.readFileSync(fullPath) };
}
