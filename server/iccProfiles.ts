import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { fetchFile, forgetFile, keepFile } from './cloudStore.ts';

export const ICC_PROFILES_DIR = path.resolve(process.cwd(), '.data', 'icc-profiles');
export const ACTIVE_ICC_META_FILE = path.resolve(ICC_PROFILES_DIR, 'active-profile.json');
export const MAX_ICC_BYTES = 2 * 1024 * 1024; // 2 MB

export interface ActiveIccProfileMeta {
  filename: string;
  label: string;
  byteLength: number;
  uploadedAt: number;
  uploadedBy: string;
}

/**
 * Validates an ICC/ICM color profile binary buffer.
 * ICC v2/v4 specification requires length >= 128 bytes and ASCII 'acsp' at byte offset 36.
 */
export function validateIccProfileBuffer(
  buffer: Uint8Array,
): { ok: true; sizeBytes: number } | { ok: false; error: string } {
  if (!buffer || buffer.byteLength < 128) {
    return { ok: false, error: 'ICC profile must be at least 128 bytes.' };
  }
  if (buffer.byteLength > MAX_ICC_BYTES) {
    return { ok: false, error: 'ICC profile must be 2 MB or smaller.' };
  }
  const sig = String.fromCharCode(buffer[36], buffer[37], buffer[38], buffer[39]);
  if (sig !== 'acsp') {
    return { ok: false, error: 'Invalid ICC profile header (missing "acsp" signature).' };
  }
  return { ok: true, sizeBytes: buffer.byteLength };
}

/**
 * Verifies that an uploaded ICC profile can actually be loaded by libvips/Little CMS
 * to produce a valid 4-channel CMYK TIFF, preventing corrupt profiles from breaking future orders.
 */
export async function verifyIccProfileWithSharp(
  buffer: Buffer,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const headerCheck = validateIccProfileBuffer(buffer);
  if (!headerCheck.ok) return headerCheck;
  // ICC v2/v4 spec: bytes 16..19 = data color space signature (must be 'CMYK')
  const colorSpace = String.fromCharCode(buffer[16], buffer[17], buffer[18], buffer[19]);
  if (colorSpace !== 'CMYK') {
    return {
      ok: false,
      error: `ICC profile color space must be CMYK (found "${colorSpace.trim() || 'unknown'}").`,
    };
  }
  const tmpPath = path.join(os.tmpdir(), `ascent_icc_check_${process.pid}_${Date.now()}.icc`);
  try {
    fs.writeFileSync(tmpPath, buffer);
    const sample = await sharp({
      create: { width: 2, height: 2, channels: 3, background: { r: 255, g: 255, b: 255 } },
    })
      .toColourspace('cmyk')
      .withIccProfile(tmpPath)
      .tiff()
      .toBuffer();
    const meta = await sharp(sample).metadata();
    if (
      meta.space !== 'cmyk' ||
      meta.channels !== 4 ||
      !meta.icc ||
      meta.icc.byteLength < Math.min(128, buffer.byteLength)
    ) {
      return { ok: false, error: 'ICC profile must be a valid 4-channel CMYK output profile.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'ICC profile could not be applied by libvips/Little CMS.' };
  } finally {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore temp cleanup failure
    }
  }
}

export function resolveSafeIccPath(filename: string): string | null {
  const safeBase = path.resolve(ICC_PROFILES_DIR);
  const cleanName = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '');
  if (!cleanName || !/\.(icc|icm)$/i.test(cleanName)) return null;
  const resolved = path.resolve(safeBase, cleanName);
  if (!resolved.startsWith(safeBase + path.sep)) return null;
  return resolved;
}

export function readActiveIccProfile(): { meta: ActiveIccProfileMeta; filePath: string } | null {
  try {
    if (!fs.existsSync(ACTIVE_ICC_META_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(ACTIVE_ICC_META_FILE, 'utf8')) as ActiveIccProfileMeta;
    const resolved = resolveSafeIccPath(raw.filename);
    if (!resolved || !fs.existsSync(resolved)) return null;
    return { meta: raw, filePath: resolved };
  } catch {
    return null;
  }
}

export function saveActiveIccProfile(
  buffer: Buffer,
  originalFilename: string,
  uploadedBy: string,
): ActiveIccProfileMeta {
  fs.mkdirSync(ICC_PROFILES_DIR, { recursive: true });
  const ext = originalFilename.toLowerCase().endsWith('.icm') ? 'icm' : 'icc';
  const safeStem =
    path
      .basename(originalFilename, path.extname(originalFilename))
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40) || 'shop_cmyk';
  const filename = `${safeStem}_${Date.now()}.${ext}`;
  const dest = resolveSafeIccPath(filename);
  if (!dest) throw new Error('Invalid ICC profile filename.');
  fs.writeFileSync(dest, buffer);

  const meta: ActiveIccProfileMeta = {
    filename,
    label: originalFilename.slice(0, 80),
    byteLength: buffer.byteLength,
    uploadedAt: Date.now(),
    uploadedBy,
  };
  fs.writeFileSync(ACTIVE_ICC_META_FILE, JSON.stringify(meta, null, 2));
  keepFile(dest);
  keepFile(ACTIVE_ICC_META_FILE);
  return meta;
}

/** Fetches the shop's own colour profile after a restart, so orders aren't printed without it. */
export async function restoreActiveIccProfile(): Promise<void> {
  if (!(await fetchFile(ACTIVE_ICC_META_FILE, { refresh: true }))) return;
  const { filename } = JSON.parse(fs.readFileSync(ACTIVE_ICC_META_FILE, 'utf8')) as ActiveIccProfileMeta;
  const profile = resolveSafeIccPath(filename);
  if (!profile || !(await fetchFile(profile))) throw new Error('The saved print colour profile is missing.');
}

export function clearActiveIccProfile(): boolean {
  const existing = readActiveIccProfile();
  if (existing) forgetFile(existing.filePath);
  forgetFile(ACTIVE_ICC_META_FILE);
  if (existing && fs.existsSync(existing.filePath)) {
    fs.unlinkSync(existing.filePath);
  }
  if (fs.existsSync(ACTIVE_ICC_META_FILE)) {
    fs.unlinkSync(ACTIVE_ICC_META_FILE);
    return true;
  }
  return false;
}
