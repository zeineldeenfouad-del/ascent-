import {
  OWNER_WHATSAPP_DIGITS,
  type BgRemovalMode,
  type CartItem,
  type GarmentColor,
  type OrderRecord,
} from '../types/studio';
import { type RecomputedOrderValidation } from './pricing';

export interface ServerValidatedCheckout extends RecomputedOrderValidation {
  ok: boolean;
  verificationSignature: string;
}

export async function validateCheckoutWithServer(
  items: CartItem[],
  promoCode?: string,
): Promise<ServerValidatedCheckout> {
  const res = await fetch('/api/orders/validate-checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...(promoCode ? { promoCode } : {}),
      items: items.map((item) => ({
        id: item.id,
        quantity: item.quantity,
        config: {
          garment: item.config.garment,
          color: item.config.color,
          size: item.config.size,
          layers: item.config.layers,
        },
      })),
    }),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<ServerValidatedCheckout> & {
    error?: string;
  };
  if (!res.ok || !data.ok || typeof data.totalAmount !== 'number') {
    throw new Error(data.error || 'Server price verification failed before checkout.');
  }
  return data as ServerValidatedCheckout;
}

export function buildWhatsAppOrderText(order: OrderRecord, customNote?: string): string {
  const isCard = order.paymentMethod === 'credit_card';
  const trimmedNote = customNote?.trim();
  const pricingLines = order.pricingBreakdownText
    ? [``, `Price Breakdown:`, order.pricingBreakdownText]
    : [];
  const promoLine =
    order.promoCode && order.discountAmount && order.discountAmount > 0
      ? [`Promo (${order.promoCode}): -$${order.discountAmount.toFixed(2)}`]
      : [];
  const lines = [
    isCard
      ? `*ASCENT SHOP — CARD ORDER, NOT PAID (${order.orderNumber})*`
      : `*ASCENT SHOP — CASH ORDER (${order.orderNumber})*`,
    `Customer: ${order.customerName}`,
    `Verified Phone: ${order.phone} (Verified)`,
    `Email: ${order.customerEmail}`,
    `Delivery Address: ${order.shippingAddress}, ${order.city}`,
    ``,
    `Items:`,
    order.itemsSummary,
    ...pricingLines,
    ...promoLine,
    ``,
    isCard
      ? `Total Due: $${order.totalAmount.toFixed(2)}`
      : `Total Due on Delivery: $${order.totalAmount.toFixed(2)}`,
    isCard
      ? `Payment: Card, no payment was collected`
      : `Payment: Pay by Cash`,
    ...(trimmedNote ? [``, `Notes / Special Requests: ${trimmedNote}`] : []),
  ];
  return lines.join('\n');
}

export function buildWhatsAppOrderUrl(order: OrderRecord, customNote?: string): string {
  const message = buildWhatsAppOrderText(order, customNote);
  return `https://wa.me/${OWNER_WHATSAPP_DIGITS}?text=${encodeURIComponent(message)}`;
}

/**
 * Automatically opens WhatsApp (+964 750 829 2450) with the numbered text order summary.
 */
export function openWhatsAppOrderSummary(order: OrderRecord, customNote?: string): void {
  const waUrl = buildWhatsAppOrderUrl(order, customNote);
  const a = document.createElement('a');
  a.href = waUrl;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.click();
}

const ALLOWED_IMAGE_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
]);

/**
 * Removes image/design backgrounds cleanly while protecting inner artwork colors:
 * - 'edge': BFS flood-fill from canvas borders & transparent edges using sampled border color
 * - 'white': strips bright neutral paper/white backgrounds + anti-aliased fringe
 * - 'dark': strips dark/black studio box backgrounds + anti-aliased fringe
 */
export function removeImageBackgroundOnCanvas(
  ctx: CanvasRenderingContext2D,
  size: number,
  options?: { mode?: BgRemovalMode; tolerance?: number },
): void {
  const mode: BgRemovalMode = options?.mode ?? 'edge';
  const tol = Math.max(12, Math.min(95, options?.tolerance ?? 38));
  const imgData = ctx.getImageData(0, 0, size, size);
  const d = imgData.data;
  const total = size * size;

  if (mode === 'white') {
    const minLuma = Math.max(150, 255 - tol * 1.15);
    const maxSat = 18 + tol * 0.45;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 8) continue;
      const minC = Math.min(d[i], d[i + 1], d[i + 2]);
      const maxC = Math.max(d[i], d[i + 1], d[i + 2]);
      const sat = maxC - minC;
      const luma = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
      if (luma >= minLuma && sat <= maxSat) {
        d[i + 3] = 0;
      } else if (luma >= minLuma - 24 && sat <= maxSat + 8) {
        const factor = Math.max(0, (minLuma - luma) / 24);
        d[i + 3] = Math.round(d[i + 3] * factor);
      }
    }
    ctx.putImageData(imgData, 0, 0);
    return;
  }

  if (mode === 'dark') {
    const maxLuma = Math.min(115, 16 + tol * 1.1);
    const maxSat = 18 + tol * 0.42;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 8) continue;
      const minC = Math.min(d[i], d[i + 1], d[i + 2]);
      const maxC = Math.max(d[i], d[i + 1], d[i + 2]);
      const sat = maxC - minC;
      const luma = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
      if (luma <= maxLuma && sat <= maxSat) {
        d[i + 3] = 0;
      } else if (luma <= maxLuma + 22 && sat <= maxSat + 8) {
        const factor = Math.max(0, (luma - maxLuma) / 22);
        d[i + 3] = Math.round(d[i + 3] * factor);
      }
    }
    ctx.putImageData(imgData, 0, 0);
    return;
  }

  // 'edge': Sample opaque border pixels (and pixels bordering transparent margins)
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sampleCount = 0;

  const sampleIdx = (idx: number) => {
    const off = idx * 4;
    if (d[off + 3] > 200) {
      sumR += d[off];
      sumG += d[off + 1];
      sumB += d[off + 2];
      sampleCount += 1;
    }
  };

  for (let x = 0; x < size; x += 2) {
    sampleIdx(x);
    sampleIdx((size - 1) * size + x);
  }
  for (let y = 0; y < size; y += 2) {
    sampleIdx(y * size);
    sampleIdx(y * size + (size - 1));
  }

  // If outer border is transparent (e.g. centered sticker with padding), sample inside padding ring
  if (sampleCount < 16) {
    const inset = Math.max(4, Math.floor(size * 0.06));
    for (let x = inset; x < size - inset; x += 4) {
      sampleIdx(inset * size + x);
      sampleIdx((size - 1 - inset) * size + x);
    }
  }

  const hasOpaqueBackdrop = sampleCount >= 8;
  const bgR = hasOpaqueBackdrop ? sumR / sampleCount : 255;
  const bgG = hasOpaqueBackdrop ? sumG / sampleCount : 255;
  const bgB = hasOpaqueBackdrop ? sumB / sampleCount : 255;
  const tolSq = (tol * 1.45) * (tol * 1.45);
  const softTolSq = ((tol + 18) * 1.45) * ((tol + 18) * 1.45);

  const visited = new Uint8Array(total);
  const removed = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBgLike = (idx: number): boolean => {
    const off = idx * 4;
    const a = d[off + 3];
    if (a < 28) return true;
    const dr = d[off] - bgR;
    const dg = d[off + 1] - bgG;
    const db = d[off + 2] - bgB;
    const distSq = dr * dr + dg * dg + db * db;
    if (distSq <= tolSq) return true;
    // Also strip bright uniform white or deep black outer matte halos adjacent to edge
    const minC = Math.min(d[off], d[off + 1], d[off + 2]);
    const maxC = Math.max(d[off], d[off + 1], d[off + 2]);
    if (!hasOpaqueBackdrop && maxC - minC < 24 && (minC > 224 || maxC < 28)) {
      return true;
    }
    return false;
  };

  const enqueue = (idx: number) => {
    if (visited[idx]) return;
    visited[idx] = 1;
    if (isBgLike(idx)) {
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < size; x++) {
    enqueue(x);
    enqueue((size - 1) * size + x);
  }
  for (let y = 1; y < size - 1; y++) {
    enqueue(y * size);
    enqueue(y * size + (size - 1));
  }

  while (head < tail) {
    const cur = queue[head++];
    removed[cur] = 1;
    const off = cur * 4;
    d[off + 3] = 0;

    const cx = cur % size;
    const cy = (cur - cx) / size;

    if (cx > 0) enqueue(cur - 1);
    if (cx < size - 1) enqueue(cur + 1);
    if (cy > 0) enqueue(cur - size);
    if (cy < size - 1) enqueue(cur + size);
  }

  // Soft anti-aliased edge feathering on boundary pixels touching removed background
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const idx = y * size + x;
      if (removed[idx]) continue;
      const off = idx * 4;
      if (d[off + 3] < 16) continue;
      const touchesRemoved =
        removed[idx - 1] || removed[idx + 1] || removed[idx - size] || removed[idx + size];
      if (!touchesRemoved) continue;

      const dr = d[off] - bgR;
      const dg = d[off + 1] - bgG;
      const db = d[off + 2] - bgB;
      const distSq = dr * dr + dg * dg + db * db;
      if (distSq < softTolSq) {
        const ratio = Math.min(1, Math.max(0, (distSq - tolSq) / Math.max(1, softTolSq - tolSq)));
        d[off + 3] = Math.round(d[off + 3] * (0.25 + 0.75 * ratio));
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Safely decodes a user-selected image file onto a bounded 640x640 transparent canvas
 * so large phone photos remain smooth on 3D textures and optionally removes solid backdrops.
 */
export async function processGalleryImageFile(
  file: File,
  options?: {
    removeWhiteBackground?: boolean;
    mode?: BgRemovalMode;
    tolerance?: number;
  },
): Promise<string> {
  if (!ALLOWED_IMAGE_MIME.has(file.type) && !file.type.startsWith('image/')) {
    throw new Error('Please choose a valid PNG, JPG, WebP, or GIF image file.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image is larger than 15 MB. Please choose a smaller image.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode the selected image.'));
      el.src = objectUrl;
    });

    const canvasSize = 640;
    const pad = 28;
    const maxSpan = canvasSize - pad * 2;
    const nw = Math.max(1, img.naturalWidth || 512);
    const nh = Math.max(1, img.naturalHeight || 512);
    const scale = Math.min(maxSpan / nw, maxSpan / nh);
    const dw = Math.max(1, Math.round(nw * scale));
    const dh = Math.max(1, Math.round(nh * scale));
    const dx = Math.round((canvasSize - dw) / 2);
    const dy = Math.round((canvasSize - dh) / 2);

    const canvas = document.createElement('canvas');
    canvas.width = canvasSize;
    canvas.height = canvasSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable.');

    ctx.clearRect(0, 0, canvasSize, canvasSize);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, dx, dy, dw, dh);

    if (options?.removeWhiteBackground) {
      removeImageBackgroundOnCanvas(ctx, canvasSize, {
        mode: options.mode ?? 'edge',
        tolerance: options.tolerance ?? 38,
      });
    }

    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Creates a clean transparent PNG graphic containing only the user's custom name typography.
 */
export function renderCustomNameTypographyDataUrl(
  customName: string,
  clothColor: GarmentColor,
): string {
  const label = customName.trim().slice(0, 32) || 'ASCENT';
  const size = 640;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, size, size);
  const ink = clothColor === 'black' ? '#F3F1FF' : '#0B1130';
  const accent = '#A855F7';

  // Subtle heritage framing rule
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(size * 0.24, size * 0.38);
  ctx.lineTo(size * 0.76, size * 0.38);
  ctx.moveTo(size * 0.24, size * 0.62);
  ctx.lineTo(size * 0.76, size * 0.62);
  ctx.stroke();

  // Dynamic font size so long or short names look crisp and balanced
  const fontSize = label.length <= 7 ? 96 : label.length <= 12 ? 72 : 52;
  ctx.fillStyle = ink;
  ctx.font = `700 ${fontSize}px Outfit, "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.toUpperCase(), size * 0.5, size * 0.5, size * 0.84);

  ctx.fillStyle = accent;
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText('ASCENT ATELIER CUSTOM', size * 0.5, size * 0.69);

  return canvas.toDataURL('image/png');
}
