import type { UserDesignExt, UserDesignMimeType } from './userDesigns.ts';

export interface UploadedFileServerResponse {
  ok: true;
  designId: string;
  storageKey: string;
  originalFileName: string;
  mimeType: UserDesignMimeType;
  ext: UserDesignExt;
  fileSizeBytes: number;
  width: number;
  height: number;
  hasThumb: boolean;
}

const blobUrlCache = new Map<string, string>();
const dataUrlCache = new Map<string, string>();

function cacheKey(uid: string, designId: string, kind: 'file' | 'thumb'): string {
  return `${uid}:${designId}:${kind}`;
}

/**
 * Revokes all cached private object URLs immediately (call on sign-out or account switch
 * so one customer's private artwork never lingers in memory).
 */
export function clearPrivateDesignCache(): void {
  for (const url of blobUrlCache.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore revoke errors
    }
  }
  blobUrlCache.clear();
  dataUrlCache.clear();
}

export function evictPrivateDesignFromCache(uid: string, designId: string): void {
  for (const kind of ['file', 'thumb'] as const) {
    const key = cacheKey(uid, designId, kind);
    const existing = blobUrlCache.get(key);
    if (existing) {
      try {
        URL.revokeObjectURL(existing);
      } catch {
        // Ignore
      }
      blobUrlCache.delete(key);
    }
    dataUrlCache.delete(key);
  }
}

/**
 * Uploads raw original image bytes to the authenticated customer's private storage
 * with live upload progress reporting (0–100%).
 */
export function uploadPrivateDesignWithProgress(params: {
  file: File;
  designId: string;
  idToken: string;
  onProgress?: (percent: number) => void;
}): Promise<UploadedFileServerResponse> {
  const { file, designId, idToken, onProgress } = params;
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/my-designs/upload', true);
    xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);
    const contentType =
      file.type && file.type.startsWith('image/') ? file.type : 'application/octet-stream';
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.setRequestHeader('X-Design-Id', designId);
    xhr.setRequestHeader('X-Original-Filename', encodeURIComponent(file.name || 'design.png'));

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0 && onProgress) {
        const pct = Math.min(99, Math.max(1, Math.round((evt.loaded / evt.total) * 100)));
        onProgress(pct);
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading image. Please check your connection and try again.'));
    };

    xhr.ontimeout = () => {
      reject(new Error('Upload timed out. Please try again with a smaller image or stronger connection.'));
    };

    xhr.onload = () => {
      let parsed: { ok?: boolean; error?: string } & Partial<UploadedFileServerResponse> = {};
      try {
        parsed = JSON.parse(xhr.responseText || '{}');
      } catch {
        parsed = {};
      }
      if (xhr.status >= 200 && xhr.status < 300 && parsed.ok && parsed.designId && parsed.storageKey) {
        onProgress?.(100);
        resolve(parsed as UploadedFileServerResponse);
        return;
      }
      const message =
        parsed.error ||
        (xhr.status === 401
          ? 'Please sign in to save designs permanently to your account.'
          : xhr.status === 413
            ? 'Image is too large. Maximum allowed size is 10 MB.'
            : xhr.status === 429
              ? 'Too many uploads right now. Please wait a minute and try again.'
              : 'Upload failed. Please try again.');
      reject(new Error(message));
    };

    xhr.timeout = 60_000;
    xhr.send(file);
  });
}

async function fetchPrivateBlob(params: {
  designId: string;
  ext?: string;
  kind: 'file' | 'thumb';
  idToken: string;
}): Promise<Blob> {
  const query = params.ext ? `?ext=${encodeURIComponent(params.ext)}` : '';
  const resp = await fetch(`/api/my-designs/${encodeURIComponent(params.designId)}/${params.kind}${query}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${params.idToken}`,
    },
    cache: 'no-store',
  });
  if (!resp.ok) {
    let message = 'Could not load your private design.';
    try {
      const errBody = (await resp.json()) as { error?: string };
      if (errBody.error) message = errBody.error;
    } catch {
      // Keep default message
    }
    throw new Error(message);
  }
  return resp.blob();
}

export async function fetchPrivateDesignObjectUrl(params: {
  uid: string;
  designId: string;
  ext?: string;
  kind: 'file' | 'thumb';
  idToken: string;
}): Promise<string> {
  const key = cacheKey(params.uid, params.designId, params.kind);
  const cached = blobUrlCache.get(key);
  if (cached) return cached;
  const blob = await fetchPrivateBlob(params);
  const objectUrl = URL.createObjectURL(blob);
  blobUrlCache.set(key, objectUrl);
  return objectUrl;
}

export async function fetchPrivateDesignDataUrl(params: {
  uid: string;
  designId: string;
  ext?: string;
  idToken: string;
}): Promise<string> {
  const key = cacheKey(params.uid, params.designId, 'file');
  const cached = dataUrlCache.get(key);
  if (cached) return cached;
  const blob = await fetchPrivateBlob({
    designId: params.designId,
    ext: params.ext,
    kind: 'file',
    idToken: params.idToken,
  });
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read saved image.'));
    reader.readAsDataURL(blob);
  });
  dataUrlCache.set(key, dataUrl);
  return dataUrl;
}

export async function deletePrivateDesignFile(params: {
  uid: string;
  designId: string;
  idToken: string;
}): Promise<void> {
  const resp = await fetch(`/api/my-designs/${encodeURIComponent(params.designId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${params.idToken}`,
    },
  });
  evictPrivateDesignFromCache(params.uid, params.designId);
  if (!resp.ok) {
    let message = 'Could not delete design file from server.';
    try {
      const errBody = (await resp.json()) as { error?: string };
      if (errBody.error) message = errBody.error;
    } catch {
      // Keep default
    }
    throw new Error(message);
  }
}
