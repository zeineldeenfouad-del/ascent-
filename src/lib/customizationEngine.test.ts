import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDefaultGarmentManifests,
  CORE_MANIFEST_GARMENT_TYPES,
  validateGarmentManifest,
} from './garmentManifest.ts';
import {
  auditArtworkDpi,
  mapCanvasPointToZoneUv,
  mmToPixelsAtDpi,
  normalizedToPhysicalPlacement,
  physicalToNormalizedCoords,
} from './printCoordinates.ts';
import {
  calculateTechniqueSurchargeUsd,
  isPrintTechniqueCompatible,
  PRINT_TECHNIQUES,
} from './printTechniques.ts';
import { sanitizeSvgPayload } from '../../server/svgSanitizer.ts';
import { generateProductionBundle } from '../../server/productionEngine.ts';

test('garment manifests cover all 65 catalog items and core categories with strict validation', () => {
  const manifests = buildDefaultGarmentManifests();
  assert.equal(manifests.length, 65);
  for (const core of CORE_MANIFEST_GARMENT_TYPES) {
    assert.ok(manifests.some((m) => m.garmentType === core), `missing core manifest ${core}`);
  }
  const bad = validateGarmentManifest({
    id: 'a',
    version: 'not-semver',
    label: '',
    status: 'published',
    license: { spdx: 'NC', attribution: 'test', commercialAllowed: false },
  });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.length >= 4);
});

test('deterministic physical mm <-> normalized <-> UV mapping and DPI audit behave accurately', () => {
  const zone = {
    side: 'front' as const,
    label: 'Front Chest',
    widthMm: 280,
    heightMm: 360,
    bleedMm: 3,
    safeMarginMm: 10,
    minDpi: 150,
    recommendedDpi: 300,
    uvRect: { u0: 0.1, v0: 0.1, u1: 0.9, v1: 0.9 },
  };
  assert.equal(mmToPixelsAtDpi(25.4, 300), 300);

  const phys = normalizedToPhysicalPlacement(
    zone,
    { x: 0.2, y: -0.1, scale: 0.8, rotation: 0 },
    'M',
    1,
  );
  assert.equal(phys.withinSafeBounds, true);
  assert.equal(phys.clipped, false);

  const inv = physicalToNormalizedCoords(zone, phys.centerXmm, phys.centerYmm, phys.widthMm, 'M');
  assert.ok(Math.abs(inv.x - 0.2) < 0.01);
  assert.ok(Math.abs(inv.y - -0.1) < 0.01);
  assert.ok(Math.abs(inv.scale - 0.8) < 0.01);

  const uv = mapCanvasPointToZoneUv(zone, 0.5, 0.5);
  assert.equal(uv.u, 0.5);
  assert.equal(uv.v, 0.5);

  assert.equal(auditArtworkDpi(3000, 3000, 200, 200).status, 'ok');
  assert.equal(auditArtworkDpi(1500, 1500, 200, 200).status, 'warning');
  assert.equal(auditArtworkDpi(500, 500, 200, 200).status, 'low');
});

test('all 9 printing techniques expose valid profiles, compatibility gates, and bulk pricing', () => {
  assert.equal(PRINT_TECHNIQUES.length, 9);
  assert.equal(isPrintTechniqueCompatible('sublimation', 'cotton', true).compatible, false);
  assert.equal(isPrintTechniqueCompatible('sublimation', 'poly_drape', false).compatible, false);
  assert.equal(isPrintTechniqueCompatible('sublimation', 'poly_drape', true).compatible, true);

  const single = calculateTechniqueSurchargeUsd('screen_print', 40000, 1);
  const bulk = calculateTechniqueSurchargeUsd('screen_print', 40000, 25);
  assert.ok(bulk < single, 'bulk 25+ discount should reduce unit print surcharge');
});

test('SVG sanitizer strips XXE, scripts, event handlers, foreignObject, and external URLs', () => {
  const dirty = `<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>
  <svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)" viewBox="0 0 100 100">
    <script>alert('xss')</script>
    <foreignObject width="10" height="10"><body>bad</body></foreignObject>
    <image href="https://evil.example/tracker.png" />
    <circle cx="50" cy="50" r="30" fill="#2563EB" onclick="evil()" />
  </svg>`;
  const res = sanitizeSvgPayload(dirty);
  assert.ok(res.removedCount >= 4);
  assert.doesNotMatch(res.sanitized, /<!DOCTYPE|<!ENTITY|<script|<foreignObject|onload=|onclick=|evil\.example/i);
  assert.match(res.sanitized, /<circle/);
});

test('production engine generates real PNG 300 DPI, CMYK ICC TIFF, sanitized SVG, and PDF sheet buffers', async () => {
  const bundle = await generateProductionBundle({
    jobId: 'test_prod_01',
    orderId: 'ORD-TEST-1',
    garmentType: 'tshirt',
    garmentLabel: 'Classic Crewneck Tee',
    garmentColorHex: '#15161A',
    size: 'M',
    manifestId: 'manifest_tshirt_v1',
    manifestVersion: '1.0.0',
    technique: 'embroidery',
    zone: {
      side: 'front',
      label: 'Front Chest',
      widthMm: 280,
      heightMm: 360,
      bleedMm: 3,
      safeMarginMm: 10,
      minDpi: 150,
      recommendedDpi: 300,
      uvRect: { u0: 0.1, v0: 0.1, u1: 0.9, v1: 0.9 },
    },
    layers: [
      {
        id: 'l1',
        label: 'Test Crest',
        side: 'front',
        x: 0,
        y: 0,
        scale: 0.75,
        rotation: 0,
        customText: 'ASCENT',
        textColor: '#2563EB',
      },
    ],
  });

  assert.equal(bundle.artifacts.length, 4);
  const pngMeta = bundle.artifacts.find((a) => a.format === 'png_300dpi')!;
  const tiffMeta = bundle.artifacts.find((a) => a.format === 'tiff_cmyk_icc')!;
  const svgMeta = bundle.artifacts.find((a) => a.format === 'svg_sanitized')!;
  const pdfMeta = bundle.artifacts.find((a) => a.format === 'pdf_sheet')!;

  assert.ok(bundle.buffers[pngMeta.id].subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])));
  assert.equal(tiffMeta.colorSpace, 'CMYK');
  assert.ok(bundle.buffers[tiffMeta.id].length > 500);
  assert.match(bundle.buffers[svgMeta.id].toString('utf8'), /<svg/);
  assert.equal(bundle.buffers[pdfMeta.id].subarray(0, 5).toString('utf8'), '%PDF-');
  assert.equal(pngMeta.sha256.length, 64);
});
