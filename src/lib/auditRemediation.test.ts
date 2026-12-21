import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import { verifyIccProfileWithSharp, validateIccProfileBuffer } from '../../server/iccProfiles.ts';
import { generateProductionBundle } from '../../server/productionEngine.ts';
import { sanitizeSvgPayload } from '../../server/svgSanitizer.ts';
import { buildDefaultPrintZones } from './garmentManifest.ts';

test('Multi-pass SVG sanitizer blocks nested script, feImage, animateMotion, external refs, and CSS exploits', () => {
  const malicious = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">\0',
    '<scr<script>ipt>alert(1)</script></scr<script>ipt>',
    '<feImage href="https://evil.example/ssrf.png"/>',
    '<animateMotion path="M0,0 L10,10" onbegin="alert(1)"/>',
    '<animateTransform attributeName="transform" type="rotate"/>',
    '<image href="file:///etc/passwd" width="10" height="10"/>',
    '<use xlink:href="javascript:alert(1)"/>',
    '<path d="M0 0 L10 10" style="fill:url(https://evil.example/x.svg);background:expression(alert(1));behavior:url(x.htc)"/>',
    '<style>@import url("https://evil.example/x.css");</style>',
    '<circle cx="50" cy="50" r="20" fill="#2563EB"/>',
    '</svg>',
  ].join('');

  const result = sanitizeSvgPayload(malicious);
  assert.ok(result.removedCount >= 5, `expected multiple threats stripped, got ${result.removedCount}`);
  assert.ok(!/script/i.test(result.sanitized), 'script tag survived');
  assert.ok(!/feimage/i.test(result.sanitized), 'feImage tag survived');
  assert.ok(!/animatemotion/i.test(result.sanitized), 'animateMotion tag survived');
  assert.ok(!/animatetransform/i.test(result.sanitized), 'animateTransform tag survived');
  assert.ok(!/onbegin/i.test(result.sanitized), 'event handler survived');
  assert.ok(!/javascript:/i.test(result.sanitized), 'javascript scheme survived');
  assert.ok(!/file:\/\//i.test(result.sanitized), 'file scheme survived');
  assert.ok(!/evil\.example/i.test(result.sanitized), 'external URL survived');
  assert.ok(!/expression\(/i.test(result.sanitized), 'CSS expression survived');
  assert.ok(!/behavior:/i.test(result.sanitized), 'CSS behavior survived');
  assert.ok(!/@import/i.test(result.sanitized), '@import survived');
  assert.ok(/<circle/i.test(result.sanitized), 'valid vector artwork was removed');
});

test('ICC verification rejects fake acsp header buffers that libvips/Little CMS cannot load', async () => {
  const fake = Buffer.alloc(256, 0);
  fake.write('acsp', 36, 'ascii');
  // Header-only check accepts synthetic magic bytes
  assert.equal(validateIccProfileBuffer(fake).ok, true);
  // Real libvips/Little CMS check MUST reject it
  const realCheck = await verifyIccProfileWithSharp(fake);
  assert.equal(realCheck.ok, false);
});

test('Production bundle emits true 4-channel CMYK 300 DPI TIFF, combines multiple SVGs, handles Arabic/Kurdish PDF metadata, and applies opacity/mirror', async () => {
  const zone = buildDefaultPrintZones(['front'], 'tshirt')[0];
  const sampleRaster = await sharp({
    create: { width: 600, height: 600, channels: 4, background: { r: 37, g: 99, b: 235, alpha: 1 } },
  })
    .png()
    .toBuffer();

  const bundle = await generateProductionBundle({
    jobId: 'audit_verify_001',
    orderId: 'ORD-AUDIT-001',
    garmentType: 'tshirt',
    garmentLabel: 'تیشێرت کوردی / قميص عربي Tee',
    garmentColorHex: '#15161A',
    size: 'L',
    manifestId: 'manifest_tshirt_v1',
    manifestVersion: '1.0.0',
    technique: 'dtg',
    zone,
    layers: [
      {
        id: 'svg_one',
        label: 'شعار الصعود',
        side: 'front',
        x: -0.2,
        y: 0.1,
        scale: 0.5,
        rotation: 10,
        mirrored: true,
        opacity: 0.75,
        svgText: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="35" fill="#F59E0B"/></svg>',
      },
      {
        id: 'svg_two',
        label: 'بەرزبوونەوە',
        side: 'front',
        x: 0.25,
        y: -0.15,
        scale: 0.45,
        rotation: -5,
        opacity: 0.9,
        svgText: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="15" y="15" width="70" height="70" fill="#10B981"/></svg>',
      },
      {
        id: 'raster_one',
        label: 'Cobalt Patch',
        side: 'front',
        x: 0,
        y: 0.25,
        scale: 0.4,
        rotation: 0,
        mirrored: true,
        opacity: 0.65,
        dataUrl: `data:image/png;base64,${sampleRaster.toString('base64')}`,
      },
    ],
  });

  const tiffArt = bundle.artifacts.find((a) => a.format === 'tiff_cmyk_icc');
  const pngArt = bundle.artifacts.find((a) => a.format === 'png_300dpi');
  const svgArt = bundle.artifacts.find((a) => a.format === 'svg_sanitized');
  const pdfArt = bundle.artifacts.find((a) => a.format === 'pdf_sheet');

  assert.ok(tiffArt && pngArt && svgArt && pdfArt, 'all 4 production formats must be generated');

  // Verify TIFF is genuinely 4-channel CMYK at 300 DPI with embedded ICC profile
  const tiffBuf = bundle.buffers[tiffArt.id];
  const tiffMeta = await sharp(tiffBuf).metadata();
  assert.equal(tiffMeta.space, 'cmyk', `expected cmyk TIFF, got ${tiffMeta.space}`);
  assert.equal(tiffMeta.channels, 4, `expected 4 channels, got ${tiffMeta.channels}`);
  assert.ok(
    (tiffMeta.density ?? 0) >= 299 && (tiffMeta.density ?? 0) <= 301,
    `expected ~300 DPI TIFF (libtiff metric rounding 299-301), got ${tiffMeta.density}`,
  );
  assert.ok((tiffMeta.icc?.byteLength ?? 0) > 100_000, 'expected substantial embedded CMYK ICC profile');

  // Verify PNG is 300 DPI RGBA
  const pngMeta = await sharp(bundle.buffers[pngArt.id]).metadata();
  assert.ok(
    (pngMeta.density ?? 0) >= 299 && (pngMeta.density ?? 0) <= 301,
    `expected ~300 DPI PNG, got ${pngMeta.density}`,
  );
  assert.equal(pngMeta.hasAlpha, true, 'expected transparent PNG alpha channel');

  // Verify combined SVG preserves BOTH vector layers
  const svgString = bundle.buffers[svgArt.id].toString('utf8');
  assert.ok(svgString.includes('<circle'), 'first SVG layer missing from combined export');
  assert.ok(svgString.includes('<rect'), 'second SVG layer missing from combined export');

  // Verify PDF sheet generated cleanly despite Arabic/Kurdish metadata
  const pdfBuf = bundle.buffers[pdfArt.id];
  assert.ok(pdfBuf.subarray(0, 5).toString('ascii') === '%PDF-', 'invalid PDF header');
  assert.ok(pdfBuf.byteLength > 1000, 'PDF sheet suspiciously small');
});
