import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { GARMENT_CATALOG, GARMENT_COLOR_PRESETS, type GarmentType } from '../types/studio.ts';
import {
  getGarmentRenderUrl,
  hasGarmentRender,
  tintRenderRgbaInPlace,
} from '../data/garmentRenderAssets.ts';

const MODELS_DIR = path.resolve(process.cwd(), 'public/models');
const RENDERS_DIR = path.resolve(process.cwd(), 'public/garment-renders');

describe('garment studio WebP renders (UX 1.2 & 1.3)', () => {
  it('provides small front and back WebP pictures for every 3D model in public/models/', () => {
    const modelGarments = fs
      .readdirSync(MODELS_DIR)
      .filter((f) => f.endsWith('.glb'))
      .map((f) => f.replace(/\.glb$/, '') as GarmentType)
      .sort();

    assert.equal(modelGarments.length, GARMENT_CATALOG.length);

    for (const garment of modelGarments) {
      assert.equal(hasGarmentRender(garment), true, `Missing render registration for ${garment}`);
      for (const side of ['front', 'back'] as const) {
        const rel = getGarmentRenderUrl(garment, side);
        assert.equal(rel, `/garment-renders/${garment}_${side}.webp`);
        const filePath = path.join(RENDERS_DIR, `${garment}_${side}.webp`);
        assert.equal(fs.existsSync(filePath), true, `Missing render file ${filePath}`);
        const bytes = fs.statSync(filePath).size;
        assert.ok(bytes > 1500 && bytes < 80_000, `${garment}_${side}.webp unexpected size ${bytes} bytes`);
      }
    }
  });

  it('has unclipped framing and clean alpha edges across all 65 garments front & back', async () => {
    const files = fs.readdirSync(RENDERS_DIR).filter((f) => f.endsWith('.webp')).sort();
    assert.equal(files.length, 130);

    for (const file of files) {
      const { data, info } = await sharp(path.join(RENDERS_DIR, file))
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const { width, height } = info;
      assert.equal(width, 512, `${file} width`);
      assert.equal(height, 512, `${file} height`);

      // Verify zero garment pixels touch the outer 2px border (no cut-off sides!)
      let borderHits = 0;
      for (let x = 0; x < width; x++) {
        if (data[(0 * width + x) * 4 + 3] > 20) borderHits++;
        if (data[((height - 1) * width + x) * 4 + 3] > 20) borderHits++;
      }
      for (let y = 0; y < height; y++) {
        if (data[(y * width + 0) * 4 + 3] > 20) borderHits++;
        if (data[(y * width + (width - 1)) * 4 + 3] > 20) borderHits++;
      }
      assert.equal(borderHits, 0, `${file} has ${borderHits} clipped border pixels`);

      // Verify substantial opaque garment area (not blank)
      let opaqueCount = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] > 200) opaqueCount++;
      }
      assert.ok(opaqueCount > 5000, `${file} appears empty (${opaqueCount} opaque px)`);
    }
  });

  it('recolors every garment front and back across all color presets with zero white patches and intact alpha', async () => {
    const allFiles = fs.readdirSync(RENDERS_DIR).filter((f) => f.endsWith('.webp')).sort();
    assert.equal(allFiles.length, 130);

    for (const file of allFiles) {
      const { data } = await sharp(path.join(RENDERS_DIR, file))
        .resize(64, 64)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      for (const preset of GARMENT_COLOR_PRESETS) {
        const copy = new Uint8ClampedArray(data);
        tintRenderRgbaInPlace(copy, preset.hex);
        const [pr, pg, pb] = [
          parseInt(preset.hex.slice(1, 3), 16),
          parseInt(preset.hex.slice(3, 5), 16),
          parseInt(preset.hex.slice(5, 7), 16),
        ];
        const presetLum = (pr * 0.299 + pg * 0.587 + pb * 0.114) / 255;

        let brightPatches = 0;
        let mutatedTransparent = 0;
        for (let i = 0; i < copy.length; i += 4) {
          if (data[i + 3] === 0) {
            if (copy[i + 3] !== 0) mutatedTransparent++;
            continue;
          }
          if (presetLum < 0.25 && copy[i + 3] > 200) {
            const lum = (copy[i] * 0.299 + copy[i + 1] * 0.587 + copy[i + 2] * 0.114) / 255;
            if (lum > 0.5) brightPatches++;
          }
        }
        assert.equal(
          mutatedTransparent,
          0,
          `${file} in ${preset.label} altered transparent backdrop`,
        );
        assert.equal(
          brightPatches,
          0,
          `${file} in ${preset.label} (${preset.hex}) had ${brightPatches} white-patch pixels`,
        );
      }
    }
  });
});
