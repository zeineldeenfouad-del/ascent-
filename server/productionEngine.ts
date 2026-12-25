import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, StandardFonts, rgb } from './vendor/pdf-lib.mjs';
import sharp, { type OverlayOptions } from 'sharp';
import {
  auditArtworkDpi,
  mmToPixelsAtDpi,
  normalizedToPhysicalPlacement,
  scaleZoneForSize,
  type PrintZoneMmSpec,
} from '../src/lib/printCoordinates.ts';
import { getPrintTechnique, type PrintTechniqueId } from '../src/lib/printTechniques.ts';
import type { DesignSide, GarmentSize, GarmentType } from '../src/types/studio.ts';
import { sanitizeSvgPayload } from './svgSanitizer.ts';

export type ProductionArtifactFormat = 'png_300dpi' | 'pdf_sheet' | 'svg_sanitized' | 'tiff_cmyk_icc';

export interface ProductionLayerInput {
  id: string;
  label: string;
  side: DesignSide;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  mirrored?: boolean;
  opacity?: number;
  dataUrl?: string;
  svgText?: string;
  customText?: string;
  textColor?: string;
}

export interface ProductionJobInput {
  jobId: string;
  orderId?: string;
  sku?: string;
  garmentType: GarmentType;
  garmentLabel: string;
  garmentColorHex: string;
  size: GarmentSize;
  manifestId: string;
  manifestVersion: string;
  technique: PrintTechniqueId;
  zone: PrintZoneMmSpec;
  layers: ProductionLayerInput[];
  customIccProfilePath?: string;
}

export interface GeneratedArtifactMeta {
  id: string;
  format: ProductionArtifactFormat;
  filename: string;
  mimeType: string;
  byteLength: number;
  sha256: string;
  widthPx?: number;
  heightPx?: number;
  widthMm: number;
  heightMm: number;
  dpi?: number;
  colorSpace: 'sRGB' | 'CMYK' | 'vector';
  createdAt: number;
}

export interface ProductionBundleResult {
  jobId: string;
  zoneSide: DesignSide;
  artifacts: GeneratedArtifactMeta[];
  buffers: Record<string, Buffer>;
  dpiWarnings: string[];
}

const MAX_INPUT_PIXELS = 64_000_000; // Decompression-bomb safeguard (~8000x8000)

function sha256Hex(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function parseImageDataUrl(dataUrl: string): Buffer | null {
  const m = /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,([A-Za-z0-9+/=\s]+)$/.exec(
    dataUrl.trim(),
  );
  if (!m) return null;
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 15 * 1024 * 1024) {
    throw new Error('Artwork upload exceeds the 15 MB limit.');
  }
  return buf;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * pdf-lib StandardFonts.Helvetica only supports WinAnsi (Latin-1 + basic punctuation).
 * Replace unsupported codepoints (e.g., Arabic/Kurdish) with a readable marker so PDF
 * sheet export never crashes; full Unicode text renders inside PNG/TIFF/SVG assets.
 */
function toPdfSafeText(input: string): string {
  let out = '';
  let hadNonLatin = false;
  for (const ch of String(input ?? '')) {
    const code = ch.codePointAt(0) ?? 0;
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) {
      out += ch;
    } else if (code === 0x00d7) {
      out += 'x';
    } else {
      hadNonLatin = true;
    }
  }
  const cleaned = out.replace(/\s+/g, ' ').trim();
  if (hadNonLatin) {
    return cleaned ? `${cleaned} [Unicode in PNG/SVG/TIFF]` : '[Unicode text - see PNG/SVG/TIFF]';
  }
  return cleaned;
}

function buildTextSvgLayer(text: string, widthPx: number, heightPx: number, color = '#FFFFFF'): string {
  const fontSize = Math.max(24, Math.min(240, Math.round(heightPx * 0.24)));
  const safeColor = /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : '#FFFFFF';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${widthPx} ${heightPx}">
  <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="${fontSize}" fill="${safeColor}">${escapeXml(text.slice(0, 120))}</text>
</svg>`;
}

/**
 * Generates deterministic, printer-ready production files from original artwork (never 3D screenshots):
 * 1) Transparent 300 DPI PNG
 * 2) True 4-channel CMYK TIFF with embedded ICC color profile (via sharp / libvips Little CMS)
 * 3) Combined Sanitized Vector SVG covering all vector/text layers with mm transforms
 * 4) Print-ready PDF production sheet with mm dimensions, bleed/safe bounds, and DPI audit
 */
export async function generateProductionBundle(
  input: ProductionJobInput,
): Promise<ProductionBundleResult> {
  const sizedZone = scaleZoneForSize(input.zone, input.size);
  const tech = getPrintTechnique(input.technique);
  const targetDpi = 300;
  // Support true 300 DPI on standard chest/back platens up to ~381mm (4500px longest side)
  const fullW = mmToPixelsAtDpi(sizedZone.widthMm, targetDpi);
  const fullH = mmToPixelsAtDpi(sizedZone.heightMm, targetDpi);
  const scaleDown = Math.min(1, 4500 / Math.max(fullW, fullH));
  const canvasW = Math.max(64, Math.round(fullW * scaleDown));
  const canvasH = Math.max(64, Math.round(fullH * scaleDown));
  const effectiveDensity = Math.round(targetDpi * scaleDown);

  const dpiWarnings: string[] = [];
  const composites: OverlayOptions[] = [];
  const svgGroups: string[] = [];
  const layerReportRows: Array<{
    label: string;
    xMm: number;
    yMm: number;
    wMm: number;
    hMm: number;
    rot: number;
    dpiText: string;
    boundsText: string;
  }> = [];

  for (const layer of input.layers) {
    if (layer.side !== input.zone.side) continue;

    let sourceBuf: Buffer | null = null;
    let sourceSvg: string | null = null;
    let sourceW = 0;
    let sourceH = 0;

    if (layer.svgText) {
      const clean = sanitizeSvgPayload(layer.svgText);
      sourceSvg = clean.sanitized;
      sourceBuf = Buffer.from(clean.sanitized, 'utf8');
      sourceW = 1800;
      sourceH = 1800;
    } else if (layer.dataUrl) {
      const parsed = parseImageDataUrl(layer.dataUrl);
      if (parsed) {
        if (layer.dataUrl.startsWith('data:image/svg+xml')) {
          const clean = sanitizeSvgPayload(parsed.toString('utf8'));
          sourceSvg = clean.sanitized;
          sourceBuf = Buffer.from(clean.sanitized, 'utf8');
          sourceW = 1800;
          sourceH = 1800;
        } else {
          const meta = await sharp(parsed, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
          sourceBuf = parsed;
          sourceW = meta.width ?? 1000;
          sourceH = meta.height ?? 1000;
        }
      }
    } else if (layer.customText) {
      const txtSvg = buildTextSvgLayer(layer.customText, 1200, 420, layer.textColor);
      sourceSvg = txtSvg;
      sourceBuf = Buffer.from(txtSvg, 'utf8');
      sourceW = 1200;
      sourceH = 420;
    }

    const aspect = sourceH > 0 ? sourceW / sourceH : 1;
    const opacity =
      typeof layer.opacity === 'number' && Number.isFinite(layer.opacity)
        ? Math.max(0.1, Math.min(1, layer.opacity))
        : 1;
    const phys = normalizedToPhysicalPlacement(
      input.zone,
      {
        x: layer.x,
        y: layer.y,
        scale: layer.scale,
        rotation: layer.rotation,
        mirrored: layer.mirrored,
      },
      input.size,
      aspect,
    );

    if (sourceSvg) {
      const inner = sourceSvg
        .replace(/^[\s\S]*?<svg\b[^>]*>/i, '')
        .replace(/<\/svg\s*>[\s\S]*$/i, '');
      const tx = sizedZone.widthMm / 2 + phys.centerXmm;
      const ty = sizedZone.heightMm / 2 + phys.centerYmm;
      const sx = (layer.mirrored ? -1 : 1) * (phys.widthMm / Math.max(1, sourceW));
      const sy = phys.heightMm / Math.max(1, sourceH);
      svgGroups.push(
        `<g opacity="${opacity.toFixed(2)}" transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) rotate(${phys.rotationDeg}) scale(${sx.toFixed(5)} ${sy.toFixed(5)}) translate(${-sourceW / 2} ${-sourceH / 2})">${inner}</g>`,
      );
    }

    const dpiAudit =
      sourceW > 0 && sourceH > 0
        ? auditArtworkDpi(sourceW, sourceH, phys.widthMm, phys.heightMm, sizedZone.minDpi, 300)
        : null;
    if (dpiAudit && dpiAudit.status !== 'ok') {
      dpiWarnings.push(`${layer.label}: ${dpiAudit.message}`);
    }
    if (!phys.withinSafeBounds) {
      dpiWarnings.push(`${layer.label}: extends outside safe margin (${sizedZone.safeMarginMm} mm).`);
    }

    layerReportRows.push({
      label: layer.label,
      xMm: phys.centerXmm,
      yMm: phys.centerYmm,
      wMm: phys.widthMm,
      hMm: phys.heightMm,
      rot: phys.rotationDeg,
      dpiText: dpiAudit ? `${dpiAudit.minEffectiveDpi} DPI (${dpiAudit.status})` : 'Vector / N/A',
      boundsText: phys.withinSafeBounds ? 'OK' : phys.withinBleedBounds ? 'In Bleed' : 'Clipped',
    });

    if (sourceBuf) {
      const drawW = Math.max(16, Math.round((phys.widthMm / sizedZone.widthMm) * canvasW));
      const drawH = Math.max(16, Math.round((phys.heightMm / sizedZone.heightMm) * canvasH));
      let pipeline = sharp(sourceBuf, { limitInputPixels: MAX_INPUT_PIXELS })
        .resize(drawW, drawH, { fit: 'inside', withoutEnlargement: false })
        .ensureAlpha();
      if (layer.mirrored) pipeline = pipeline.flop();
      if (phys.rotationDeg !== 0) {
        pipeline = pipeline.rotate(phys.rotationDeg, {
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        });
      }
      let rendered = await pipeline.png().toBuffer({ resolveWithObject: true });

      // Apply layer opacity deterministically to the alpha channel
      if (opacity < 0.999) {
        const rawRes = await sharp(rendered.data).raw().toBuffer({ resolveWithObject: true });
        if (rawRes.info.channels === 4) {
          for (let i = 3; i < rawRes.data.length; i += 4) {
            rawRes.data[i] = Math.round(rawRes.data[i] * opacity);
          }
          rendered = await sharp(rawRes.data, {
            raw: { width: rawRes.info.width, height: rawRes.info.height, channels: 4 },
          })
            .png()
            .toBuffer({ resolveWithObject: true });
        }
      }

      const left = Math.round(canvasW / 2 + (phys.centerXmm / sizedZone.widthMm) * canvasW - rendered.info.width / 2);
      const top = Math.round(canvasH / 2 + (phys.centerYmm / sizedZone.heightMm) * canvasH - rendered.info.height / 2);
      if (left < canvasW && top < canvasH && left + rendered.info.width > 0 && top + rendered.info.height > 0) {
        const cropLeft = Math.max(0, -left);
        const cropTop = Math.max(0, -top);
        const visibleW = Math.min(rendered.info.width - cropLeft, canvasW - Math.max(0, left));
        const visibleH = Math.min(rendered.info.height - cropTop, canvasH - Math.max(0, top));
        if (visibleW > 0 && visibleH > 0) {
          const cropped =
            cropLeft > 0 || cropTop > 0 || visibleW !== rendered.info.width || visibleH !== rendered.info.height
              ? await sharp(rendered.data)
                  .extract({ left: cropLeft, top: cropTop, width: visibleW, height: visibleH })
                  .toBuffer()
              : rendered.data;
          composites.push({
            input: cropped,
            left: Math.max(0, left),
            top: Math.max(0, top),
          });
        }
      }
    }
  }

  // 1. Transparent 300 DPI PNG
  const pngBuffer = await sharp({
    create: {
      width: canvasW,
      height: canvasH,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    .withMetadata({ density: effectiveDensity })
    .png({ compressionLevel: 6 })
    .toBuffer();

  // 2. True 4-channel CMYK TIFF with ICC Color Profile
  // CRITICAL: in sharp 0.35 / libvips, `.withMetadata({ density })` MUST precede
  // `.toColourspace('cmyk').withIccProfile(...)` — otherwise sharp resets output to 3ch sRGB.
  let tiffPipeline = sharp(pngBuffer, { limitInputPixels: MAX_INPUT_PIXELS })
    .flatten({ background: '#FFFFFF' })
    .withMetadata({ density: effectiveDensity })
    .toColourspace('cmyk');

  if (input.customIccProfilePath && fs.existsSync(input.customIccProfilePath)) {
    tiffPipeline = tiffPipeline.withIccProfile(path.resolve(input.customIccProfilePath));
  } else {
    tiffPipeline = tiffPipeline.withIccProfile('cmyk');
  }
  const tiffBuffer = await tiffPipeline.tiff({ compression: 'lzw' }).toBuffer();
  const tiffMeta = await sharp(tiffBuffer).metadata();
  if (tiffMeta.space !== 'cmyk' || tiffMeta.channels !== 4) {
    throw new Error(
      `CMYK ICC TIFF conversion verification failed (got space=${tiffMeta.space}, channels=${tiffMeta.channels}).`,
    );
  }

  // 3. Combined Sanitized Vector SVG export (all vector/text layers preserved with mm placement)
  const combinedSvg =
    svgGroups.length > 0
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="${sizedZone.widthMm}mm" height="${sizedZone.heightMm}mm" viewBox="0 0 ${sizedZone.widthMm} ${sizedZone.heightMm}">
  ${svgGroups.join('\n  ')}
</svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" width="${sizedZone.widthMm}mm" height="${sizedZone.heightMm}mm" viewBox="0 0 ${sizedZone.widthMm} ${sizedZone.heightMm}">
  <rect x="${sizedZone.safeMarginMm}" y="${sizedZone.safeMarginMm}" width="${Math.max(10, sizedZone.widthMm - sizedZone.safeMarginMm * 2)}" height="${Math.max(10, sizedZone.heightMm - sizedZone.safeMarginMm * 2)}" fill="none" stroke="#2563EB" stroke-dasharray="3 3" stroke-width="0.6"/>
  <text x="${sizedZone.widthMm / 2}" y="${sizedZone.heightMm / 2}" text-anchor="middle" font-family="sans-serif" font-size="10" fill="#334155">${escapeXml(input.garmentLabel)} - ${escapeXml(sizedZone.label)} (${sizedZone.widthMm}x${sizedZone.heightMm} mm)</text>
</svg>`;
  const sanitizedSvgRes = sanitizeSvgPayload(combinedSvg);
  const svgBuffer = Buffer.from(sanitizedSvgRes.sanitized, 'utf8');

  // 4. Print-ready PDF Production Sheet (pdf-lib, WinAnsi-safe text metadata)
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 portrait
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);

  page.drawText('ASCENT SHOP - PRINT PRODUCTION SHEET', {
    x: 40,
    y: 798,
    size: 16,
    font: fontBold,
    color: rgb(0.06, 0.1, 0.24),
  });
  page.drawText(
    toPdfSafeText(`Job: ${input.jobId}   Order: ${input.orderId ?? 'Studio Proof'}   SKU: ${input.sku ?? input.garmentType}`),
    { x: 40, y: 778, size: 9.5, font: fontReg, color: rgb(0.28, 0.33, 0.41) },
  );
  page.drawText(
    toPdfSafeText(`Garment: ${input.garmentLabel} (${input.size})   Manifest: ${input.manifestId}@${input.manifestVersion}   Color: ${input.garmentColorHex}`),
    { x: 40, y: 762, size: 9.5, font: fontReg, color: rgb(0.28, 0.33, 0.41) },
  );
  page.drawText(
    toPdfSafeText(`Zone: ${sizedZone.label} (${sizedZone.widthMm} x ${sizedZone.heightMm} mm)   Bleed: ${sizedZone.bleedMm} mm   Safe: ${sizedZone.safeMarginMm} mm   Method: ${tech.label}`),
    { x: 40, y: 746, size: 9.5, font: fontReg, color: rgb(0.14, 0.39, 0.92) },
  );

  // Draw scaled platen preview box with safe zone & embedded PNG artwork
  const boxMaxW = 300;
  const boxMaxH = 340;
  const boxScale = Math.min(boxMaxW / sizedZone.widthMm, boxMaxH / sizedZone.heightMm);
  const boxW = sizedZone.widthMm * boxScale;
  const boxH = sizedZone.heightMm * boxScale;
  const boxX = 40;
  const boxY = 390;

  page.drawRectangle({
    x: boxX,
    y: boxY,
    width: boxW,
    height: boxH,
    color: rgb(0.95, 0.96, 0.98),
    borderColor: rgb(0.15, 0.39, 0.92),
    borderWidth: 1,
  });
  const safePadX = sizedZone.safeMarginMm * boxScale;
  const safePadY = sizedZone.safeMarginMm * boxScale;
  page.drawRectangle({
    x: boxX + safePadX,
    y: boxY + safePadY,
    width: Math.max(10, boxW - safePadX * 2),
    height: Math.max(10, boxH - safePadY * 2),
    borderColor: rgb(0.49, 0.23, 0.93),
    borderWidth: 0.75,
    borderDashArray: [4, 3],
  });

  const embeddedPng = await pdfDoc.embedPng(pngBuffer);
  page.drawImage(embeddedPng, { x: boxX, y: boxY, width: boxW, height: boxH });

  // Layer placement table
  let tableY = 355;
  page.drawText('LAYER PLACEMENT & RESOLUTION AUDIT', {
    x: 40,
    y: tableY,
    size: 11,
    font: fontBold,
    color: rgb(0.06, 0.1, 0.24),
  });
  tableY -= 18;
  page.drawText('Layer | Center (mm) | Size (mm) | Rot | DPI | Bounds', {
    x: 40,
    y: tableY,
    size: 8.5,
    font: fontBold,
    color: rgb(0.3, 0.35, 0.44),
  });
  tableY -= 14;

  if (layerReportRows.length === 0) {
    page.drawText('No artwork layers on this print zone.', {
      x: 40,
      y: tableY,
      size: 8.5,
      font: fontReg,
      color: rgb(0.45, 0.5, 0.58),
    });
    tableY -= 14;
  } else {
    for (const r of layerReportRows.slice(0, 12)) {
      page.drawText(
        toPdfSafeText(`${r.label.slice(0, 20)} | (${r.xMm}, ${r.yMm}) | ${r.wMm}x${r.hMm} | ${r.rot} deg | ${r.dpiText} | ${r.boundsText}`),
        { x: 40, y: tableY, size: 8.2, font: fontReg, color: rgb(0.15, 0.2, 0.28) },
      );
      tableY -= 13;
    }
  }

  // Manufacturing instructions & warnings
  tableY -= 12;
  page.drawText(toPdfSafeText(`Manufacturing Note: ${tech.constraints.manufacturingNote}`), {
    x: 40,
    y: Math.max(85, tableY),
    size: 8.5,
    font: fontReg,
    color: rgb(0.1, 0.14, 0.22),
  });
  if (dpiWarnings.length > 0) {
    page.drawText(toPdfSafeText(`Checks Flagged: ${dpiWarnings.slice(0, 2).join(' | ').slice(0, 110)}`), {
      x: 40,
      y: Math.max(66, tableY - 16),
      size: 8.2,
      font: fontBold,
      color: rgb(0.75, 0.2, 0.15),
    });
  }
  page.drawText(
    toPdfSafeText(
      `Color note: Screen preview is sRGB. RIP output is 4-channel CMYK TIFF with ICC profile (${effectiveDensity} DPI raster). Generated from source artwork.`,
    ),
    { x: 40, y: 42, size: 7.5, font: fontReg, color: rgb(0.42, 0.47, 0.55) },
  );

  const pdfBytes = await pdfDoc.save();
  const pdfBuffer = Buffer.from(pdfBytes);
  const now = Date.now();
  const baseName = `${input.jobId}_${input.zone.side}`;

  const artifacts: GeneratedArtifactMeta[] = [
    {
      id: `${baseName}_png`,
      format: 'png_300dpi',
      filename: `${baseName}_300dpi.png`,
      mimeType: 'image/png',
      byteLength: pngBuffer.length,
      sha256: sha256Hex(pngBuffer),
      widthPx: canvasW,
      heightPx: canvasH,
      widthMm: sizedZone.widthMm,
      heightMm: sizedZone.heightMm,
      dpi: effectiveDensity,
      colorSpace: 'sRGB',
      createdAt: now,
    },
    {
      id: `${baseName}_tiff`,
      format: 'tiff_cmyk_icc',
      filename: `${baseName}_cmyk.tif`,
      mimeType: 'image/tiff',
      byteLength: tiffBuffer.length,
      sha256: sha256Hex(tiffBuffer),
      widthPx: canvasW,
      heightPx: canvasH,
      widthMm: sizedZone.widthMm,
      heightMm: sizedZone.heightMm,
      dpi: effectiveDensity,
      colorSpace: 'CMYK',
      createdAt: now,
    },
    {
      id: `${baseName}_svg`,
      format: 'svg_sanitized',
      filename: `${baseName}_sanitized.svg`,
      mimeType: 'image/svg+xml',
      byteLength: svgBuffer.length,
      sha256: sha256Hex(svgBuffer),
      widthMm: sizedZone.widthMm,
      heightMm: sizedZone.heightMm,
      colorSpace: 'vector',
      createdAt: now,
    },
    {
      id: `${baseName}_pdf`,
      format: 'pdf_sheet',
      filename: `${baseName}_production_sheet.pdf`,
      mimeType: 'application/pdf',
      byteLength: pdfBuffer.length,
      sha256: sha256Hex(pdfBuffer),
      widthMm: 210,
      heightMm: 297,
      colorSpace: 'sRGB',
      createdAt: now,
    },
  ];

  const buffers: Record<string, Buffer> = {
    [`${baseName}_png`]: pngBuffer,
    [`${baseName}_tiff`]: tiffBuffer,
    [`${baseName}_svg`]: svgBuffer,
    [`${baseName}_pdf`]: pdfBuffer,
  };

  return {
    jobId: input.jobId,
    zoneSide: input.zone.side,
    artifacts,
    buffers,
    dpiWarnings,
  };
}
