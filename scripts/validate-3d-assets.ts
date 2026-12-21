import fs from 'node:fs';
import path from 'node:path';
import { validate3dModelBuffer } from '../src/lib/productAssets.ts';

const TARGET_DIRS = [
  path.resolve(process.cwd(), 'public'),
  path.resolve(process.cwd(), '.data', 'product-models'),
];

const BUDGET_WARN_BYTES = 6 * 1024 * 1024;
const BUDGET_MAX_BYTES = 9 * 1024 * 1024;

interface AssetReport {
  file: string;
  ext: 'glb' | 'gltf' | 'usdz';
  bytes: number;
  sizeMb: string;
  valid: boolean;
  budget: 'ok' | 'large_warning' | 'over_limit';
  message: string;
}

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(glb|gltf|usdz)$/i.test(entry.name)) out.push(full);
  }
  return out;
}

const files = TARGET_DIRS.flatMap((d) => walk(d));
if (files.length === 0) {
  console.log(
    JSON.stringify(
      {
        checkedDirs: TARGET_DIRS.map((d) => path.relative(process.cwd(), d)),
        assetsFound: 0,
        status: 'pending_external_glb_usdz',
        note: 'No external .glb/.gltf/.usdz assets found yet. Upload licensed models via Admin -> 3D & Print Studio.',
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

let hasFailure = false;
const reports: AssetReport[] = files.map((file) => {
  const ext = path.extname(file).slice(1).toLowerCase() as 'glb' | 'gltf' | 'usdz';
  const buf = fs.readFileSync(file);
  const check = validate3dModelBuffer(buf, ext);
  const budget: AssetReport['budget'] =
    buf.byteLength > BUDGET_MAX_BYTES
      ? 'over_limit'
      : buf.byteLength > BUDGET_WARN_BYTES
        ? 'large_warning'
        : 'ok';
  if (!check.ok || budget === 'over_limit') hasFailure = true;
  return {
    file: path.relative(process.cwd(), file),
    ext,
    bytes: buf.byteLength,
    sizeMb: (buf.byteLength / (1024 * 1024)).toFixed(2),
    valid: check.ok,
    budget,
    message: check.ok
      ? budget === 'large_warning'
        ? 'Valid, consider Meshoptimizer/Draco/KTX2 compression (target 2-6 MB).'
        : 'Valid and within mobile budget.'
      : check.error,
  };
});

console.log(JSON.stringify({ assetsFound: reports.length, reports }, null, 2));
if (hasFailure) process.exit(1);
