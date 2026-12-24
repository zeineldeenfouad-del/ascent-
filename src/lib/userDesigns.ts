import type { BgRemovalMode } from '../types/studio.ts';

export const MAX_USER_DESIGN_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_USER_DESIGN_NAME_LEN = 60;
export const MAX_USER_DESIGN_FILENAME_LEN = 120;
export const MAX_USER_DESIGNS_PER_ACCOUNT = 50;

export const ALLOWED_USER_DESIGN_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
] as const;

export type UserDesignMimeType = (typeof ALLOWED_USER_DESIGN_MIME_TYPES)[number];
export type UserDesignExt = 'png' | 'jpg' | 'webp' | 'gif';

const MIME_TO_EXT: Record<UserDesignMimeType, UserDesignExt> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const EXT_TO_MIME: Record<UserDesignExt, UserDesignMimeType> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
};

export const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
export const SAFE_STORAGE_KEY_PATTERN = /^[a-zA-Z0-9_-]+\.(png|jpg|webp|gif)$/;

export interface UserDesignMetadata {
  id: string;
  uid: string;
  name: string;
  originalFileName: string;
  mimeType: UserDesignMimeType;
  ext: UserDesignExt;
  fileSizeBytes: number;
  width: number;
  height: number;
  storageKey: string;
  hasThumb: boolean;
  removeBg: boolean;
  bgMode: BgRemovalMode;
  bgTolerance: number;
  createdAt: number;
  updatedAt: number;
}

export function isAllowedUserDesignMime(mime: string): mime is UserDesignMimeType {
  return (ALLOWED_USER_DESIGN_MIME_TYPES as readonly string[]).includes(mime.toLowerCase());
}

export function mimeToExt(mime: UserDesignMimeType): UserDesignExt {
  return MIME_TO_EXT[mime];
}

export function extToMime(ext: UserDesignExt): UserDesignMimeType {
  return EXT_TO_MIME[ext];
}

export function isSafeDesignId(id: string): boolean {
  return SAFE_ID_PATTERN.test(id);
}

export function sanitizeDesignName(raw: string, fallback = 'My Custom Design'): string {
  const cleaned = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, MAX_USER_DESIGN_NAME_LEN);
  return cleaned || fallback.slice(0, MAX_USER_DESIGN_NAME_LEN);
}

export function sanitizeOriginalFileName(raw: string, ext: UserDesignExt): string {
  const base = String(raw ?? '')
    .replace(/^.*[\\/]/, '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim();
  if (!base) return `design.${ext}`;
  return base.slice(0, MAX_USER_DESIGN_FILENAME_LEN);
}

export function deriveDesignNameFromFilename(fileName: string, fallback = 'My Custom Design'): string {
  const stripped = String(fileName ?? '')
    .replace(/^.*[\\/]/, '')
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  return sanitizeDesignName(stripped, fallback);
}

export function clampBgTolerance(raw: unknown, fallback = 42): number {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(10, Math.min(95, n));
}

export function normalizeBgMode(raw: unknown): BgRemovalMode {
  if (raw === 'white' || raw === 'dark' || raw === 'edge') return raw;
  return 'edge';
}

export function buildStorageKey(designId: string, ext: UserDesignExt): string {
  return `${designId}.${ext}`;
}

export function validateUserDesignFile(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true; mimeType: UserDesignMimeType; ext: UserDesignExt } | { ok: false; error: string } {
  const normalizedMime = file.type.trim().toLowerCase() === 'image/jpg'
    ? 'image/jpeg'
    : file.type.trim().toLowerCase();

  if (!isAllowedUserDesignMime(normalizedMime)) {
    return {
      ok: false,
      error: 'Unsupported image format. Please upload a PNG, JPG, WebP, or GIF image.',
    };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      ok: false,
      error: 'The selected file is empty. Please choose a valid image.',
    };
  }
  if (file.size > MAX_USER_DESIGN_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      ok: false,
      error: `Image is too large (${mb} MB). Maximum size is 10 MB.`,
    };
  }
  return {
    ok: true,
    mimeType: normalizedMime,
    ext: mimeToExt(normalizedMime),
  };
}

export function formatFileSize(bytes: number | undefined): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function buildDesignGalleryIds(designId: string): {
  blackDesignId: string;
  whiteDesignId: string;
} {
  return {
    blackDesignId: `my-design-${designId}-black`,
    whiteDesignId: `my-design-${designId}-white`,
  };
}

export function createClientDesignId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  return `ud_${ts}_${rand}`;
}
