import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Extracts a studio flat-lay garment photo on a plain light-grey background
 * into a centered 512x512 transparent WebP normalized for tintRenderRgbaInPlace.
 * Uses local flatness/texture gating so bright fabric highlights never leak
 * into the background flood-fill.
 *
 * Usage: node scripts/extract-garment-photo.mjs <src.jpg> <out.webp>
 */
const [srcPath, outPath] = process.argv.slice(2);
if (!srcPath || !outPath) {
  console.error('Usage: node scripts/extract-garment-photo.mjs <src.jpg> <out.webp>');
  process.exit(1);
}

const WORK = 768;
const OUT = 512;

const raw = execFileSync(
  'convert',
  [srcPath, '-resize', `${WORK}x${WORK}`, '-gravity', 'center', '-extent', `${WORK}x${WORK}`, '-depth', '8', 'rgba:-'],
  { maxBuffer: WORK * WORK * 4 + 1024 },
);

const W = WORK;
const H = WORK;
const pixels = new Uint8Array(raw.buffer, raw.byteOffset, W * H * 4);

// Estimate background RGB from border corners
let bgR = 0, bgG = 0, bgB = 0, bgCount = 0;
const sampleBox = 24;
const corners = [
  [0, 0],
  [W - sampleBox, 0],
  [0, H - sampleBox],
  [W - sampleBox, H - sampleBox],
];
for (const [cx, cy] of corners) {
  for (let y = cy; y < cy + sampleBox; y++) {
    for (let x = cx; x < cx + sampleBox; x++) {
      const i = (y * W + x) * 4;
      bgR += pixels[i];
      bgG += pixels[i + 1];
      bgB += pixels[i + 2];
      bgCount++;
    }
  }
}
bgR /= bgCount;
bgG /= bgCount;
bgB /= bgCount;
const bgLum = bgR * 0.299 + bgG * 0.587 + bgB * 0.114;

const lumArr = new Float32Array(W * H);
for (let p = 0; p < W * H; p++) {
  const i = p * 4;
  lumArr[p] = pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114;
}

// Compute 3x3 luminance range (fabric knit/fleece texture has high range; studio backdrop/shadow is flat!)
const texRange = new Float32Array(W * H);
for (let y = 1; y < H - 1; y++) {
  for (let x = 1; x < W - 1; x++) {
    let mn = 255, mx = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const v = lumArr[(y + dy) * W + (x + dx)];
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
    }
    texRange[y * W + x] = mx - mn;
  }
}

function colorDist(i) {
  const dr = pixels[i] - bgR;
  const dg = pixels[i + 1] - bgG;
  const db = pixels[i + 2] - bgB;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

// Flood-fill strictly through flat uniform pale background + smooth studio drop shadow
const bgMask = new Uint8Array(W * H);
const queue = new Int32Array(W * H);
let qh = 0, qt = 0;

function seed(x, y) {
  const p = y * W + x;
  if (bgMask[p]) return;
  bgMask[p] = 1;
  queue[qt++] = p;
}

for (let x = 0; x < W; x++) {
  seed(x, 0);
  seed(x, H - 1);
}
for (let y = 0; y < H; y++) {
  seed(0, y);
  seed(W - 1, y);
}

while (qh < qt) {
  const p = queue[qh++];
  const x = p % W;
  const y = (p / W) | 0;
  const nbs = [
    [x - 1, y],
    [x + 1, y],
    [x, y - 1],
    [x, y + 1],
  ];
  for (const [nx, ny] of nbs) {
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
    const np = ny * W + nx;
    if (bgMask[np]) continue;
    const ni = np * 4;
    const r = pixels[ni], g = pixels[ni + 1], b = pixels[ni + 2];
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const dist = colorDist(ni);
    const lum = lumArr[np];
    const tr = texRange[np];

    // Pure flat studio background (very close to corner bg, essentially zero texture)
    if (dist < 11 && sat < 11 && tr < 12) {
      bgMask[np] = 1;
      queue[qt++] = np;
    } else if (lum > bgLum - 48 && sat < 11 && dist < 52 && tr < 8.5) {
      // Smooth studio drop shadow (very low texture variance, never crosses stitched fabric!)
      bgMask[np] = 1;
      queue[qt++] = np;
    }
  }
}

// Keep largest connected foreground component
const fg = new Uint8Array(W * H);
for (let p = 0; p < W * H; p++) fg[p] = bgMask[p] ? 0 : 1;

// Fill any tiny interior holes completely surrounded by fg
const extBg = new Uint8Array(W * H);
qh = 0; qt = 0;
for (let x = 0; x < W; x++) {
  if (!fg[x]) { extBg[x] = 1; queue[qt++] = x; }
  const b = (H - 1) * W + x;
  if (!fg[b]) { extBg[b] = 1; queue[qt++] = b; }
}
for (let y = 0; y < H; y++) {
  const l = y * W;
  if (!fg[l] && !extBg[l]) { extBg[l] = 1; queue[qt++] = l; }
  const r = y * W + (W - 1);
  if (!fg[r] && !extBg[r]) { extBg[r] = 1; queue[qt++] = r; }
}
while (qh < qt) {
  const p = queue[qh++];
  const x = p % W;
  const y = (p / W) | 0;
  const nbs = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
  for (const [nx, ny] of nbs) {
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
    const np = ny * W + nx;
    if (fg[np] || extBg[np]) continue;
    extBg[np] = 1;
    queue[qt++] = np;
  }
}
for (let p = 0; p < W * H; p++) {
  if (!extBg[p]) fg[p] = 1;
}

// Keep only the largest connected foreground component
const visited = new Uint8Array(W * H);
const labels = new Int32Array(W * H);
let bestLabel = -1;
let bestSize = 0;
let nextLabel = 1;

for (let p = 0; p < W * H; p++) {
  if (!fg[p] || visited[p]) continue;
  qh = 0; qt = 0;
  visited[p] = 1;
  queue[qt++] = p;
  labels[p] = nextLabel;
  while (qh < qt) {
    const cur = queue[qh++];
    const cx = cur % W;
    const cy = (cur / W) | 0;
    const nbs = [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]];
    for (const [nx, ny] of nbs) {
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const np = ny * W + nx;
      if (!fg[np] || visited[np]) continue;
      visited[np] = 1;
      labels[np] = nextLabel;
      queue[qt++] = np;
    }
  }
  if (ctSize(qt) > bestSize) {
    bestSize = qt;
    bestLabel = nextLabel;
  }
  nextLabel++;
}
function ctSize(n) { return n; }

for (let p = 0; p < W * H; p++) fg[p] = labels[p] === bestLabel ? 1 : 0;

// Trim 1px pale halo pixels right on the outer edge (flat neutral close to bg)
const eroded = new Uint8Array(fg);
for (let y = 1; y < H - 1; y++) {
  for (let x = 1; x < W - 1; x++) {
    const p = y * W + x;
    if (!fg[p]) continue;
    const touchesBg = !fg[p - 1] || !fg[p + 1] || !fg[p - W] || !fg[p + W];
    if (touchesBg) {
      const i = p * 4;
      const dist = colorDist(i);
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (dist < 14 && sat < 10) eroded[p] = 0;
    }
  }
}

// Smooth anti-aliased edge alpha
const alpha = new Float32Array(W * H);
for (let p = 0; p < W * H; p++) alpha[p] = eroded[p] ? 255 : 0;

for (let y = 1; y < H - 1; y++) {
  for (let x = 1; x < W - 1; x++) {
    const p = y * W + x;
    if (!eroded[p]) continue;
    let emptyN = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        if (!eroded[(y + dy) * W + (x + dx)]) emptyN++;
      }
    }
    if (emptyN > 0) {
      alpha[p] = Math.round(255 * Math.max(0.35, 1 - emptyN * 0.1));
    }
  }
}

// Bounding box + normalize median luminance to 0.74
let minX = W, minY = H, maxX = 0, maxY = 0;
const lumSamples = [];
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const p = y * W + x;
    if (alpha[p] > 180) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      if ((p & 15) === 0) lumSamples.push(lumArr[p] / 255);
    }
  }
}
lumSamples.sort((a, b) => a - b);
const medianLum = lumSamples[Math.floor(lumSamples.length * 0.5)] || 0.72;
const lumScale = 0.74 / Math.max(0.35, medianLum);

const outBuf = Buffer.alloc(W * H * 4);
for (let p = 0; p < W * H; p++) {
  const i = p * 4;
  const a = Math.round(alpha[p]);
  if (a === 0) {
    outBuf[i] = 0; outBuf[i + 1] = 0; outBuf[i + 2] = 0; outBuf[i + 3] = 0;
  } else {
    const lum = lumArr[p] * lumScale;
    const v = Math.min(255, Math.max(0, Math.round(lum)));
    outBuf[i] = v; outBuf[i + 1] = v; outBuf[i + 2] = v; outBuf[i + 3] = a;
  }
}

const tmpRaw = path.join('/tmp', `extract_${process.pid}.rgba`);
fs.writeFileSync(tmpRaw, outBuf);

const bw = maxX - minX + 1;
const bh = maxY - minY + 1;
const targetInner = Math.round(OUT * 0.88);
fs.mkdirSync(path.dirname(outPath), { recursive: true });

execFileSync('convert', [
  '-size', `${W}x${H}`,
  '-depth', '8',
  `rgba:${tmpRaw}`,
  '-crop', `${bw}x${bh}+${minX}+${minY}`,
  '+repage',
  '-resize', `${targetInner}x${targetInner}`,
  '-background', 'none',
  '-gravity', 'center',
  '-extent', `${OUT}x${OUT}`,
  '-quality', '88',
  '-define', 'webp:method=6',
  outPath,
]);

fs.unlinkSync(tmpRaw);
const stat = fs.statSync(outPath);
console.log(`${outPath}: ${(stat.size / 1024).toFixed(1)} KB (crop ${bw}x${bh}, medLum=${medianLum.toFixed(3)})`);
