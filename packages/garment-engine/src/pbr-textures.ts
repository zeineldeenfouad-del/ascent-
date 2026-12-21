import * as THREE from 'three';
import type {
  GarmentColorId,
  GarmentLayerVisual,
  PrintSurfaceMode,
} from './types.ts';

export const FABRIC_BASE_HEX: Record<GarmentColorId, string> = {
  black: '#17191C',
  white: '#EEECE5',
};

export const FABRIC_TRIM_HEX: Record<GarmentColorId, string> = {
  black: '#101116',
  white: '#E6E5DD',
};

function makeNormalDataTexture(
  data: Uint8Array,
  size: number,
  repeat: number,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.repeat.set(repeat, repeat);
  tex.needsUpdate = true;
  return tex;
}

export function createFabricNormalMap(
  mode: PrintSurfaceMode,
  size = 256,
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      let nx = 0.5;
      let ny = 0.5;
      if (mode === 'cotton' || mode === 'poplin') {
        const u = (x / size) * Math.PI * 48;
        const v = (y / size) * Math.PI * 48;
        nx = 0.5 + Math.sin(u + Math.sin(v) * 0.3) * 0.065;
        ny = 0.5 + Math.cos(v + Math.cos(u) * 0.3) * 0.065;
      } else if (mode === 'fleece') {
        const wale = Math.sin((x / size) * Math.PI * 56);
        const nap = (Math.sin(x * 23.1 + y * 61.7) * 28411.9) % 1;
        nx = 0.5 + wale * 0.15 + (nap - 0.5) * 0.08;
        ny = 0.5 + Math.cos((y / size) * Math.PI * 52) * 0.14 + (nap - 0.5) * 0.08;
      } else if (mode === 'pique') {
        const u = (x / size) * Math.PI * 76;
        const v = (y / size) * Math.PI * 76;
        nx = 0.5 + Math.cos(u + v) * Math.cos(u - v) * 0.16;
        ny = 0.5 + Math.sin(u + v) * Math.sin(u - v) * 0.16;
      } else if (mode === 'ripstop') {
        const gx = x % 16;
        const gy = y % 16;
        nx = 0.5 + (gx === 0 ? 0.2 : gx === 1 ? -0.2 : 0);
        ny = 0.5 + (gy === 0 ? 0.2 : gy === 1 ? -0.2 : 0);
      }
      data[idx] = Math.max(0, Math.min(255, Math.round(nx * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(ny * 255)));
      data[idx + 2] = 242;
      data[idx + 3] = 255;
    }
  }
  return makeNormalDataTexture(data, size, mode === 'ceramic' ? 4 : 12);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.05,
      size * 0.5,
      size * 0.5,
      size * 0.48,
    );
    grad.addColorStop(0, 'rgba(0,0,0,0.45)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.16)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function drawProceduralEmblem(
  ctx: CanvasRenderingContext2D,
  size: number,
  layer: GarmentLayerVisual,
  clothColor: GarmentColorId,
) {
  const ink = clothColor === 'black' ? '#F5F4EE' : '#141518';
  const gold = '#D4AF37';
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (layer.kind === 'custom_name' || layer.kind === 'text') {
    const text = (layer.customText || layer.label || 'ASCENT').toUpperCase();
    ctx.strokeStyle = gold;
    ctx.lineWidth = Math.max(2, size * 0.012);
    ctx.beginPath();
    ctx.moveTo(size * 0.16, size * 0.34);
    ctx.lineTo(size * 0.84, size * 0.34);
    ctx.moveTo(size * 0.16, size * 0.66);
    ctx.lineTo(size * 0.84, size * 0.66);
    ctx.stroke();

    const fontSize = text.length <= 7 ? size * 0.19 : size * 0.13;
    ctx.fillStyle = ink;
    ctx.font = `700 ${Math.round(fontSize)}px sans-serif`;
    ctx.fillText(text, cx, cy, size * 0.78);

    ctx.fillStyle = gold;
    ctx.font = `600 ${Math.round(size * 0.05)}px monospace`;
    ctx.fillText('ASCENT ATELIER', cx, size * 0.76);
  } else {
    // Keep the crest legible at realistic chest-print scale.
    ctx.strokeStyle = gold;
    ctx.lineWidth = Math.max(4, size * 0.022);
    ctx.beginPath();
    ctx.arc(cx, cy * 0.88, size * 0.31, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(cx, size * 0.35);
    ctx.lineTo(size * 0.69, size * 0.65);
    ctx.lineTo(size * 0.58, size * 0.65);
    ctx.lineTo(size * 0.49, size * 0.54);
    ctx.lineTo(size * 0.40, size * 0.65);
    ctx.lineTo(size * 0.30, size * 0.65);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = gold;
    ctx.font = `700 ${Math.round(size * 0.085)}px sans-serif`;
    ctx.fillText('ASCENT', cx, size * 0.81, size * 0.72);
  }

  ctx.restore();
}

export class SidePrintCanvasRenderer {
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly imageCache = new Map<string, HTMLImageElement>();
  private readonly onUpdated?: () => void;

  constructor(size: 512 | 1024 = 1024, anisotropy: 1 | 2 | 4 = 4, onUpdated?: () => void) {
    this.onUpdated = onUpdated;
    this.canvas = document.createElement('canvas');
    this.canvas.width = size;
    this.canvas.height = size;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = anisotropy;
  }

  private getOrLoadImage(src: string): HTMLImageElement | null {
    const cached = this.imageCache.get(src);
    if (cached) {
      return cached.complete && cached.naturalWidth > 0 ? cached : null;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      this.onUpdated?.();
    };
    img.src = src;
    this.imageCache.set(src, img);
    return null;
  }

  public render(
    clothColor: GarmentColorId,
    layers: GarmentLayerVisual[],
    customBaseHex?: string,
  ): void {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = customBaseHex || FABRIC_BASE_HEX[clothColor];
    ctx.fillRect(0, 0, w, h);

    for (const layer of layers) {
      const cx = w * 0.5 + layer.x * (w * 0.28);
      const cy = h * 0.5 - layer.y * (h * 0.28);
      const drawSize = w * 0.36 * layer.scale;
      const rad = (layer.rotationDeg * Math.PI) / 180;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rad);

      const img = layer.artworkSrc ? this.getOrLoadImage(layer.artworkSrc) : null;
      if (img) {
        ctx.drawImage(img, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      } else {
        const tmp = document.createElement('canvas');
        tmp.width = 256;
        tmp.height = 256;
        const tCtx = tmp.getContext('2d');
        if (tCtx) {
          drawProceduralEmblem(tCtx, 256, layer, clothColor);
          ctx.drawImage(tmp, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
        }
      }

      ctx.restore();
    }

    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.imageCache.clear();
    this.texture.dispose();
  }
}
