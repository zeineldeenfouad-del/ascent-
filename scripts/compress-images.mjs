// Re-encodes large JPEGs in place at the same pixel size, to keep the published app small.
// Run after adding photos: npm run compress:images
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const FOLDERS = ['public', 'src/assets', 'apps/storefront/public'];
const MIN_BYTES = 50_000;
const MIN_SAVING = 0.25; // files already compressed are left alone, so repeat runs lose no quality

const files = FOLDERS.filter((folder) => fs.existsSync(folder)).flatMap((folder) =>
  fs
    .readdirSync(folder, { recursive: true })
    .filter((name) => /\.jpe?g$/i.test(name))
    .map((name) => path.join(folder, name)),
);

let before = 0;
let after = 0;
for (const file of files) {
  const original = fs.readFileSync(file);
  before += original.length;
  let kept = original;
  if (original.length > MIN_BYTES) {
    const smaller = await sharp(original).rotate().jpeg({ quality: 85, mozjpeg: true }).toBuffer();
    if (smaller.length < original.length * (1 - MIN_SAVING)) {
      fs.writeFileSync(file, smaller);
      kept = smaller;
    }
  }
  after += kept.length;
}
const mb = (bytes) => (bytes / 1e6).toFixed(1);
console.log(`${files.length} photos: ${mb(before)} MB -> ${mb(after)} MB`);
