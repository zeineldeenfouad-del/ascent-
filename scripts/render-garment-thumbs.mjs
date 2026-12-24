/**
 * Generates uniform, studio-lit front and back WebP product pictures directly
 * from the Blender-modeled 3D garments in public/models/*.glb.
 *
 * Output:
 *   public/garment-renders/<garment>_front.webp
 *   public/garment-renders/<garment>_back.webp
 *
 * Each render uses a 2x supersampled perspective studio camera, 3-point softbox
 * lighting + rim light + subtle fabric weave + exact anti-aliased alpha mask so
 * product cards, product pages, and cart lines render on one uniform light
 * studio ground and recolor cleanly into any fabric tone with zero white patches,
 * jagged edges, or clipped sides.
 *
 * Usage:
 *   node scripts/render-garment-thumbs.mjs                # render all 65 garments
 *   node scripts/render-garment-thumbs.mjs hoodie tshirt  # render specific garments
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { MeshoptDecoder } from 'meshoptimizer';

await MeshoptDecoder.ready;

const MODELS_DIR = path.resolve(process.cwd(), 'public/models');
const OUT_DIR = path.resolve(process.cwd(), 'public/garment-renders');

const SUPER = 2;
const OUT_SIZE = 512;
const WIDTH = OUT_SIZE * SUPER;
const HEIGHT = OUT_SIZE * SUPER;

const DENIM_GARMENTS = new Set(['jeans', 'straight_jeans', 'skinny_jeans', 'baggy_jeans', 'denim_jacket']);
const CONTRAST_TRIM = new Set([
  'football_jersey',
  'soccer_jersey',
  'basketball_jersey',
  'training_shirt',
  'track_pants',
  'sports_leggings',
  'basketball_shorts',
  'sports_shorts',
  'athletic_shorts',
  'compression_shirt',
  'fleece',
  'jacket',
  'varsity_jacket',
  'sports_tracksuit',
  'underwear',
  'socks',
  'scarf',
  'gym_bag',
]);

function decodeBufferView(json, bin, bvIndex) {
  const bv = json.bufferViews[bvIndex];
  const ext = bv.extensions?.EXT_meshopt_compression;
  if (ext) {
    const encoded = bin.subarray(ext.byteOffset ?? 0, (ext.byteOffset ?? 0) + ext.byteLength);
    const decoded = new Uint8Array(ext.count * ext.byteStride);
    MeshoptDecoder.decodeGltfBuffer(
      decoded,
      ext.count,
      ext.byteStride,
      encoded,
      ext.mode,
      ext.filter ?? 'NONE',
    );
    return decoded;
  }
  return bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength);
}

function readAccessor(json, bin, accIndex, decodedCache) {
  const acc = json.accessors[accIndex];
  let raw = decodedCache.get(acc.bufferView);
  if (!raw) {
    raw = decodeBufferView(json, bin, acc.bufferView);
    decodedCache.set(acc.bufferView, raw);
  }
  const bv = json.bufferViews[acc.bufferView];
  const components =
    acc.type === 'SCALAR' ? 1 : acc.type === 'VEC2' ? 2 : acc.type === 'VEC3' ? 3 : 4;
  const compSize =
    acc.componentType === 5120 || acc.componentType === 5121
      ? 1
      : acc.componentType === 5122 || acc.componentType === 5123
        ? 2
        : 4;
  const stride = bv.byteStride || components * compSize;
  const start = acc.byteOffset ?? 0;
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const out = new Float32Array(acc.count * components);

  for (let i = 0; i < acc.count; i++) {
    const base = start + i * stride;
    for (let c = 0; c < components; c++) {
      const off = base + c * compSize;
      let val = 0;
      switch (acc.componentType) {
        case 5126:
          val = view.getFloat32(off, true);
          break;
        case 5120:
          val = view.getInt8(off);
          if (acc.normalized) val = Math.max(-1, val / 127);
          break;
        case 5121:
          val = view.getUint8(off);
          if (acc.normalized) val = val / 255;
          break;
        case 5122:
          val = view.getInt16(off, true);
          if (acc.normalized) val = Math.max(-1, val / 32767);
          break;
        case 5123:
          val = view.getUint16(off, true);
          if (acc.normalized) val = val / 65535;
          break;
        case 5125:
          val = view.getUint32(off, true);
          break;
      }
      out[i * components + c] = val;
    }
  }
  return out;
}

function readIndices(json, bin, accIndex, decodedCache) {
  const acc = json.accessors[accIndex];
  let raw = decodedCache.get(acc.bufferView);
  if (!raw) {
    raw = decodeBufferView(json, bin, acc.bufferView);
    decodedCache.set(acc.bufferView, raw);
  }
  const start = acc.byteOffset ?? 0;
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const out = new Uint32Array(acc.count);
  for (let i = 0; i < acc.count; i++) {
    if (acc.componentType === 5123) {
      out[i] = view.getUint16(start + i * 2, true);
    } else if (acc.componentType === 5125) {
      out[i] = view.getUint32(start + i * 4, true);
    } else {
      out[i] = view.getUint8(start + i);
    }
  }
  return out;
}

export function loadGlbPrimitives(glbPath) {
  const buf = fs.readFileSync(glbPath);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen + 8;
  const bin = buf.subarray(binStart);
  const decodedCache = new Map();

  const primitives = [];
  for (const mesh of json.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      const matName =
        prim.material !== undefined && json.materials?.[prim.material]?.name
          ? json.materials[prim.material].name
          : 'front';
      const positions = readAccessor(json, bin, prim.attributes.POSITION, decodedCache);
      const normals =
        prim.attributes.NORMAL !== undefined
          ? readAccessor(json, bin, prim.attributes.NORMAL, decodedCache)
          : null;
      const uvs =
        prim.attributes.TEXCOORD_0 !== undefined
          ? readAccessor(json, bin, prim.attributes.TEXCOORD_0, decodedCache)
          : null;
      const indices =
        prim.indices !== undefined ? readIndices(json, bin, prim.indices, decodedCache) : null;
      primitives.push({ matName, positions, normals, uvs, indices });
    }
  }
  return primitives;
}

function getPartShading(garment, matName) {
  // Neutral mid-light studio base (#D2D6DC = 0.824, 0.839, 0.863) so tinting
  // into both pure white (#F3F2EC) and obsidian black (#15161A) preserves crisp folds.
  const cloth = [0.835, 0.843, 0.858];
  switch (matName) {
    case 'lining':
      return { color: [0.56, 0.57, 0.59], spec: 0.04, shininess: 14, zBias: 0.0005 };
    case 'stitch':
      return {
        color: DENIM_GARMENTS.has(garment) ? [0.74, 0.67, 0.58] : [0.73, 0.74, 0.76],
        spec: 0.06,
        shininess: 18,
        zBias: -0.0018,
      };
    case 'accent':
      return {
        color: CONTRAST_TRIM.has(garment) ? [0.64, 0.66, 0.70] : [0.74, 0.75, 0.77],
        spec: 0.07,
        shininess: 20,
        zBias: -0.0022,
      };
    case 'collar':
      return { color: [0.80, 0.81, 0.83], spec: 0.05, shininess: 14, zBias: -0.0012 };
    case 'metal':
      return { color: [0.76, 0.78, 0.82], spec: 0.58, shininess: 64, zBias: -0.0025 };
    case 'sleeve_left':
    case 'sleeve_right':
      if (garment === 'varsity_jacket') {
        return { color: [0.91, 0.90, 0.87], spec: 0.14, shininess: 28, zBias: 0 };
      }
      return { color: cloth, spec: 0.07, shininess: 16, zBias: 0 };
    default:
      return { color: cloth, spec: 0.07, shininess: 16, zBias: 0 };
  }
}

function normalize3(x, y, z) {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

// 3-point fashion studio softbox lighting (in view/camera space, where +Z points toward camera)
const KEY_DIR = normalize3(-0.38, 0.54, 0.75);
const FILL_DIR = normalize3(0.62, 0.16, 0.77);
const RIM_DIR = normalize3(0.18, 0.66, -0.73);
const KEY_HALF = normalize3(KEY_DIR[0], KEY_DIR[1], KEY_DIR[2] + 1);
const FILL_HALF = normalize3(FILL_DIR[0], FILL_DIR[1], FILL_DIR[2] + 1);

export function renderGarmentViewRgba(garment, primitives, side) {
  // Compute world bounding box
  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity;
  let maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity;

  for (const prim of primitives) {
    const pos = prim.positions;
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i];
      const y = pos[i + 1];
      const z = pos[i + 2];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }

  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const extentX = Math.max(0.01, maxX - minX);
  const extentY = Math.max(0.01, maxY - minY);
  const extentZ = Math.max(0.01, maxZ - minZ);

  // Subtle 3-degree studio elevation + clean 180-degree flip for back view
  const yaw = side === 'back' ? Math.PI : 0;
  const pitch = 0.055; // ~3.1 deg slightly elevated camera so collar/shoulders read naturally
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  // Perspective camera distance chosen so full 3D rotated bounding box fits comfortably with 9% margin
  const fovRad = (24 * Math.PI) / 180;
  const tanHalf = Math.tan(fovRad * 0.5);

  // Measure projected extents of all vertices to guarantee zero clipped edges on any garment!
  let maxProjX = 0;
  let maxProjY = 0;
  let maxDepthFront = 0;
  for (const prim of primitives) {
    const pos = prim.positions;
    for (let i = 0; i < pos.length; i += 3) {
      const x0 = pos[i] - cx;
      const y0 = pos[i + 1] - cy;
      const z0 = pos[i + 2] - cz;
      const rx = x0 * cosY + z0 * sinY;
      const rz0 = -x0 * sinY + z0 * cosY;
      const ry = y0 * cosP - rz0 * sinP;
      const rz = y0 * sinP + rz0 * cosP;
      if (Math.abs(rx) > maxProjX) maxProjX = Math.abs(rx);
      if (Math.abs(ry) > maxProjY) maxProjY = Math.abs(ry);
      if (rz > maxDepthFront) maxDepthFront = rz;
    }
  }

  const maxHalfSpan = Math.max(maxProjX, maxProjY, 0.05);
  const fillFraction = 0.84; // 8% clean margin on every side
  const camDist = maxHalfSpan / (tanHalf * fillFraction) + maxDepthFront * 1.12;
  const focalPx = (WIDTH * 0.5) / tanHalf;
  const halfW = WIDTH * 0.5;
  const halfH = HEIGHT * 0.5;

  const rgba = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  const zbuf = new Float32Array(WIDTH * HEIGHT);
  zbuf.fill(-1e9);

  for (const prim of primitives) {
    const pos = prim.positions;
    const norm = prim.normals;
    const uvs = prim.uvs;
    const idx = prim.indices;
    const vCount = pos.length / 3;
    const triCount = idx ? idx.length / 3 : vCount / 3;
    const mat = getPartShading(garment, prim.matName);

    // Transform all vertices once per primitive
    const vx = new Float32Array(vCount);
    const vy = new Float32Array(vCount);
    const vz = new Float32Array(vCount);
    const sx = new Float32Array(vCount);
    const sy = new Float32Array(vCount);
    const nx = new Float32Array(vCount);
    const ny = new Float32Array(vCount);
    const nz = new Float32Array(vCount);
    const yNorm = new Float32Array(vCount);

    for (let i = 0; i < vCount; i++) {
      const i3 = i * 3;
      const x0 = pos[i3] - cx;
      const y0 = pos[i3 + 1] - cy;
      const z0 = pos[i3 + 2] - cz;
      const rx = x0 * cosY + z0 * sinY;
      const rz0 = -x0 * sinY + z0 * cosY;
      const ry = y0 * cosP - rz0 * sinP;
      const rz = y0 * sinP + rz0 * cosP;

      vx[i] = rx;
      vy[i] = ry;
      vz[i] = rz;
      const invZ = 1 / Math.max(0.05, camDist - rz);
      sx[i] = halfW + rx * focalPx * invZ;
      sy[i] = halfH - ry * focalPx * invZ;
      yNorm[i] = (pos[i3 + 1] - minY) / extentY;

      if (norm) {
        const n0x = norm[i3];
        const n0y = norm[i3 + 1];
        const n0z = norm[i3 + 2];
        const rnx = n0x * cosY + n0z * sinY;
        const rnz0 = -n0x * sinY + n0z * cosY;
        const rny = n0y * cosP - rnz0 * sinP;
        const rnz = n0y * sinP + rnz0 * cosP;
        const nLen = Math.hypot(rnx, rny, rnz) || 1;
        nx[i] = rnx / nLen;
        ny[i] = rny / nLen;
        nz[i] = rnz / nLen;
      }
    }

    for (let t = 0; t < triCount; t++) {
      const a = idx ? idx[t * 3] : t * 3;
      const b = idx ? idx[t * 3 + 1] : t * 3 + 1;
      const c = idx ? idx[t * 3 + 2] : t * 3 + 2;

      const ax = sx[a],
        ay = sy[a];
      const bx = sx[b],
        by = sy[b];
      const cx2 = sx[c],
        cy2 = sy[c];

      const area = (bx - ax) * (cy2 - ay) - (by - ay) * (cx2 - ax);
      if (Math.abs(area) < 1e-5) continue;
      const invArea = 1 / area;

      // Double-sided cloth: flip normal if triangle winds away from camera
      const backFacing = area > 0;
      const nFlip = backFacing ? -1 : 1;

      const minPx = Math.max(0, Math.floor(Math.min(ax, bx, cx2)));
      const maxPx = Math.min(WIDTH - 1, Math.ceil(Math.max(ax, bx, cx2)));
      const minPy = Math.max(0, Math.floor(Math.min(ay, by, cy2)));
      const maxPy = Math.min(HEIGHT - 1, Math.ceil(Math.max(ay, by, cy2)));

      // Face normal fallback if vertex normals are absent
      let fnx = 0,
        fny = 0,
        fnz = 1;
      if (!norm) {
        const e1x = vx[b] - vx[a],
          e1y = vy[b] - vy[a],
          e1z = vz[b] - vz[a];
        const e2x = vx[c] - vx[a],
          e2y = vy[c] - vy[a],
          e2z = vz[c] - vz[a];
        const fx = e1y * e2z - e1z * e2y;
        const fy = e1z * e2x - e1x * e2z;
        const fz = e1x * e2y - e1y * e2x;
        const fl = Math.hypot(fx, fy, fz) || 1;
        fnx = (fx / fl) * nFlip;
        fny = (fy / fl) * nFlip;
        fnz = (fz / fl) * nFlip;
      }

      const ua = uvs ? uvs[a * 2] : 0;
      const va = uvs ? uvs[a * 2 + 1] : 0;
      const ub = uvs ? uvs[b * 2] : 0;
      const vb = uvs ? uvs[b * 2 + 1] : 0;
      const uc = uvs ? uvs[c * 2] : 0;
      const vc = uvs ? uvs[c * 2 + 1] : 0;

      for (let py = minPy; py <= maxPy; py++) {
        const pyc = py + 0.5;
        const rowOff = py * WIDTH;
        for (let px = minPx; px <= maxPx; px++) {
          const pxc = px + 0.5;
          const w0 = ((bx - pxc) * (cy2 - pyc) - (by - pyc) * (cx2 - pxc)) * invArea;
          if (w0 < -1e-5) continue;
          const w1 = ((cx2 - pxc) * (ay - pyc) - (cy2 - pyc) * (ax - pxc)) * invArea;
          if (w1 < -1e-5) continue;
          const w2 = 1 - w0 - w1;
          if (w2 < -1e-5) continue;

          const z = w0 * vz[a] + w1 * vz[b] + w2 * vz[c] - mat.zBias;
          const pIdx = rowOff + px;
          if (z <= zbuf[pIdx]) continue;
          zbuf[pIdx] = z;

          let pnx, pny, pnz;
          if (norm) {
            pnx = (w0 * nx[a] + w1 * nx[b] + w2 * nx[c]) * nFlip;
            pny = (w0 * ny[a] + w1 * ny[b] + w2 * ny[c]) * nFlip;
            pnz = (w0 * nz[a] + w1 * nz[b] + w2 * nz[c]) * nFlip;
            const nl = Math.hypot(pnx, pny, pnz) || 1;
            pnx /= nl;
            pny /= nl;
            pnz /= nl;
          } else {
            pnx = fnx;
            pny = fny;
            pnz = fnz;
          }

          // Subtle woven cotton micro-texture variation from UV
          let weave = 1.0;
          if (uvs && prim.matName !== 'metal') {
            const u = w0 * ua + w1 * ub + w2 * uc;
            const v = w0 * va + w1 * vb + w2 * vc;
            weave = 0.988 + 0.012 * Math.sin(u * 260) * Math.sin(v * 260);
          }

          // Half-Lambert softbox diffuse + hemisphere studio bounce + subtle height gradient + rim
          const keyDot = pnx * KEY_DIR[0] + pny * KEY_DIR[1] + pnz * KEY_DIR[2];
          const fillDot = pnx * FILL_DIR[0] + pny * FILL_DIR[1] + pnz * FILL_DIR[2];
          const rimDot = Math.max(0, pnx * RIM_DIR[0] + pny * RIM_DIR[1] + pnz * RIM_DIR[2]);
          const ndotv = Math.max(0, pnz);

          const keyDiff = Math.pow(Math.max(0, keyDot * 0.55 + 0.45), 1.35) * 0.64;
          const fillDiff = Math.max(0, fillDot * 0.5 + 0.5) * 0.28;
          const hemi = (pny * 0.5 + 0.5) * 0.22 + 0.14;
          const fresnelRim = Math.pow(1 - ndotv, 2.6) * (0.12 + 0.14 * rimDot);

          // Interior back-facing lining receives realistic shadow inside neck/cuff opening
          const interiorAo = backFacing ? 0.68 : 1.0;
          // Gentle vertical light falloff (top of shoulders softly brighter than lower hem)
          const hFrac = w0 * yNorm[a] + w1 * yNorm[b] + w2 * yNorm[c];
          const heightLight = 0.93 + 0.09 * hFrac;

          const specKey =
            Math.pow(
              Math.max(0, pnx * KEY_HALF[0] + pny * KEY_HALF[1] + pnz * KEY_HALF[2]),
              mat.shininess,
            ) * mat.spec;
          const specFill =
            Math.pow(
              Math.max(0, pnx * FILL_HALF[0] + pny * FILL_HALF[1] + pnz * FILL_HALF[2]),
              mat.shininess,
            ) *
            (mat.spec * 0.45);

          const diffuse = (hemi + keyDiff + fillDiff) * interiorAo * heightLight * weave;
          const addLight = (specKey + specFill + fresnelRim * interiorAo);

          // Soft filmic shoulder to prevent blown highlights
          const tone = (c) => {
            const lin = Math.max(0, c);
            const mapped = lin / (1 + lin * 0.18);
            return Math.min(255, Math.max(0, Math.round(Math.pow(mapped, 1 / 1.05) * 255)));
          };

          const o = pIdx * 4;
          rgba[o] = tone(mat.color[0] * diffuse + addLight * 0.98);
          rgba[o + 1] = tone(mat.color[1] * diffuse + addLight * 0.99);
          rgba[o + 2] = tone(mat.color[2] * diffuse + addLight * 1.01);
          rgba[o + 3] = 255;
        }
      }
    }
  }

  return rgba;
}

async function renderGarment(garment) {
  const glbPath = path.join(MODELS_DIR, `${garment}.glb`);
  const primitives = loadGlbPrimitives(glbPath);
  const results = [];
  for (const side of ['front', 'back']) {
    const rgba = renderGarmentViewRgba(garment, primitives, side);
    const outPath = path.join(OUT_DIR, `${garment}_${side}.webp`);
    await sharp(Buffer.from(rgba.buffer), {
      raw: { width: WIDTH, height: HEIGHT, channels: 4 },
    })
      .resize(OUT_SIZE, OUT_SIZE, { kernel: sharp.kernel.lanczos3 })
      .webp({ quality: 84, alphaQuality: 95, effort: 5 })
      .toFile(outPath);
    const stat = fs.statSync(outPath);
    results.push({ side, bytes: stat.size });
  }
  return results;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const requested = process.argv.slice(2);
  const allGarments = fs
    .readdirSync(MODELS_DIR)
    .filter((f) => f.endsWith('.glb'))
    .map((f) => f.replace(/\.glb$/, ''))
    .sort();
  const targets = requested.length > 0 ? requested : allGarments;

  let totalBytes = 0;
  let count = 0;
  const start = Date.now();
  for (const garment of targets) {
    const res = await renderGarment(garment);
    for (const r of res) {
      totalBytes += r.bytes;
      count++;
    }
  }
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  console.log(
    `Rendered ${count} WebP images (${targets.length} garments) in ${elapsed}s · total ${(totalBytes / 1024).toFixed(0)} KB · avg ${(totalBytes / Math.max(1, count) / 1024).toFixed(1)} KB/image`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
