import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, RequestHandler, Response } from 'express';
import QRCode from './vendor/qrcode.mjs';
import sharp from 'sharp';
import {
  getPrintZoneForGarment,
  validateGarmentManifest,
  type GarmentAssetManifest,
} from '../src/lib/garmentManifest.ts';
import { buildGarmentPriceOverrides } from '../src/lib/adminPricing.ts';
import { applyEventDiscountToProduct, resolveActiveStoreEvent } from '../src/lib/events.ts';
import {
  getPrintSizeCategory,
  MAX_ITEM_QUANTITY,
  resolveEffectiveLayerTier,
  validateAndRecomputeCartOrder,
} from '../src/lib/pricing.ts';
import {
  mmToPixelsAtDpi,
  normalizedToPhysicalPlacement,
  scaleZoneForSize,
} from '../src/lib/printCoordinates.ts';
import {
  PRINT_TECHNIQUES,
  getPrintTechnique,
  type PrintTechniqueId,
} from '../src/lib/printTechniques.ts';
import { validate3dModelBuffer } from '../src/lib/productAssets.ts';
import {
  VALID_GARMENT_TYPES,
  type DesignSide,
  type GarmentSize,
  type GarmentType,
  type PlacedDesign,
} from '../src/types/studio.ts';
import { ORDER_STATUS_LABELS } from '../src/lib/marketplace.ts';
import {
  jobsForOrder,
  reviewProductionJob,
  syncOrderReviewFromJobs,
} from '../src/lib/orderWorkflow.ts';
import {
  appendAuditLog,
  type AscentStoreData,
  type MarketplaceOrderMeta,
  type ProductionJobRecord,
  type TryOnJobRecord,
} from './marketplaceStore.ts';
import { generateProductionBundle, type ProductionLayerInput } from './productionEngine.ts';
import {
  clearActiveIccProfile,
  readActiveIccProfile,
  saveActiveIccProfile,
  verifyIccProfileWithSharp,
} from './iccProfiles.ts';
import { keepFile } from './cloudStore.ts';
import { readOrderDesignAssetFile } from './orderDesignAssets.ts';
import {
  PRODUCTION_ARTIFACT_DIR,
  remakeMissingPrintFiles,
  runProductionJob,
  saveSourceArtwork,
  trimProductionJobs,
} from './productionQueue.ts';

interface VerifiedUser {
  uid: string;
  email: string;
  displayName?: string;
}

interface RegisterCustomizationDeps {
  app: Express;
  readStore: () => AscentStoreData;
  writeStore: (next: AscentStoreData) => void;
  verifyBearer: (req: Request) => Promise<VerifiedUser | null>;
  requireAdmin: (req: Request, res: Response) => Promise<VerifiedUser | null>;
  writeLimiter: RequestHandler;
}

const ARTIFACT_DIR = PRODUCTION_ARTIFACT_DIR;
const PRIVATE_TRYON_DIR = path.resolve(process.cwd(), '.data', 'private-tryon');
const PRODUCT_MODELS_DIR = path.resolve(process.cwd(), '.data', 'product-models');

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function resolveSafeFile(baseDir: string, filename: string): string | null {
  const safeBase = path.resolve(baseDir);
  const cleanName = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '');
  if (!cleanName) return null;
  const resolved = path.resolve(safeBase, cleanName);
  if (!resolved.startsWith(safeBase + path.sep)) return null;
  return resolved;
}

function sha256Token(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function safeTokenMatch(provided: string, expectedHash?: string): boolean {
  if (!provided || !expectedHash) return false;
  const a = Buffer.from(sha256Token(provided), 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function sanitizeUploadedRasterPhoto(
  rawDataUrl: string,
  maxBytes: number,
  label: string,
): Promise<{ buffer: Buffer; ext: 'png' | 'jpg' | 'webp'; width: number; height: number }> {
  const mimeMatch = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/.exec(rawDataUrl);
  if (!mimeMatch) {
    throw new Error(`${label} must be a valid PNG, JPEG, or WebP image.`);
  }
  const inputBuf = Buffer.from(mimeMatch[2], 'base64');
  if (inputBuf.length > maxBytes) {
    throw new Error(`${label} must be ${Math.round(maxBytes / (1024 * 1024))} MB or smaller.`);
  }
  // Decode magic bytes, prevent decompression bombs, verify dimensions, and strip EXIF/metadata
  const meta = await sharp(inputBuf, { limitInputPixels: 40_000_000 }).metadata();
  if (
    !meta.format ||
    !['png', 'jpeg', 'webp'].includes(meta.format) ||
    !meta.width ||
    !meta.height
  ) {
    throw new Error(`${label} failed image integrity verification.`);
  }
  const pipeline = sharp(inputBuf, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize({ width: 4096, height: 4096, fit: 'inside', withoutEnlargement: true });
  if (meta.format === 'png') {
    const out = await pipeline.png().toBuffer();
    return { buffer: out, ext: 'png', width: meta.width, height: meta.height };
  }
  if (meta.format === 'webp') {
    const out = await pipeline.webp({ quality: 90 }).toBuffer();
    return { buffer: out, ext: 'webp', width: meta.width, height: meta.height };
  }
  const out = await pipeline.jpeg({ quality: 90 }).toBuffer();
  return { buffer: out, ext: 'jpg', width: meta.width, height: meta.height };
}

export function registerCustomizationRoutes({
  app,
  readStore,
  writeStore,
  verifyBearer,
  requireAdmin,
  writeLimiter,
}: RegisterCustomizationDeps): void {
  // Public catalog of published garment manifests
  app.get('/api/customization/manifests', (_req: Request, res: Response) => {
    const store = readStore();
    const published = store.garmentManifests.filter((m) => m.status === 'published');
    res.json({ manifests: published, count: published.length });
  });

  // Public registry of all 9 printing technique profiles
  app.get('/api/customization/print-techniques', (_req: Request, res: Response) => {
    res.json({ techniques: PRINT_TECHNIQUES });
  });

  // Authoritative server-side print customization pricing
  app.post('/api/customization/price', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      garmentType?: GarmentType;
      size?: GarmentSize;
      technique?: PrintTechniqueId;
      quantity?: number;
      layers?: Array<Partial<PlacedDesign>>;
    };
    const store = readStore();
    const garmentType: GarmentType =
      body.garmentType && VALID_GARMENT_TYPES.includes(body.garmentType) ? body.garmentType : 'tshirt';
    const size: GarmentSize = body.size || 'M';
    const tech = getPrintTechnique(body.technique);
    const quantity = Math.max(1, Math.min(MAX_ITEM_QUANTITY, Math.floor(Number(body.quantity) || 1)));
    const layers = (Array.isArray(body.layers) ? body.layers : [])
      .filter((l) => l && typeof l === 'object')
      .slice(0, 100) as PlacedDesign[];

    // The same calculation checkout uses, so the proof can never show a different price.
    const event = resolveActiveStoreEvent(store.events, new Date());
    const [item] = validateAndRecomputeCartOrder(
      [{ id: 'proof', quantity, config: { garment: garmentType, size, printTechnique: tech.id, layers } }],
      undefined,
      {
        priceOverrides: buildGarmentPriceOverrides(
          store.products.map((p) => applyEventDiscountToProduct(p, event)),
        ),
        customizationPricing: store.settings.customizationPricing,
        bulkPricingTiers: store.settings.bulkPricingTiers,
      },
    ).items;

    res.json({
      garmentType,
      size,
      technique: tech.id,
      techniqueLabel: tech.label,
      quantity,
      basePriceUsd: item.basePrice,
      printSurchargeUsd: item.printSurchargeUsd ?? 0,
      customizationUsd: item.customizationTotal,
      bulkDiscountPercent: item.bulkDiscountPercent ?? 0,
      unitPriceUsd: item.unitPrice,
      totalUsd: item.lineSubtotal,
      requiresDigitization: Boolean(tech.constraints.requiresDigitization),
    });
  });

  // Generate server-side printer-ready files (300 DPI PNG, CMYK ICC TIFF, sanitized SVG, PDF sheet)
  app.post('/api/production/generate', writeLimiter, async (req: Request, res: Response) => {
    try {
      const user = await verifyBearer(req);
      const body = (req.body ?? {}) as {
        orderId?: string;
        sku?: string;
        garmentType?: GarmentType;
        garmentLabel?: string;
        garmentColorHex?: string;
        size?: GarmentSize;
        technique?: PrintTechniqueId;
        zoneSide?: DesignSide;
        layers?: ProductionLayerInput[];
      };

      const store = readStore();
      const garmentType: GarmentType = body.garmentType || 'tshirt';
      const zoneSide: DesignSide =
        body.zoneSide === 'back' ||
        body.zoneSide === 'left_sleeve' ||
        body.zoneSide === 'right_sleeve'
          ? body.zoneSide
          : 'front';
      const manifest =
        store.garmentManifests.find((m) => m.garmentType === garmentType && m.status === 'published') ??
        store.garmentManifests[0];
      const zone = getPrintZoneForGarment(store.garmentManifests, garmentType, zoneSide);
      const jobId = `prod_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;

      const activeIcc = readActiveIccProfile();
      const bundle = await generateProductionBundle({
        jobId,
        orderId: body.orderId ? String(body.orderId).slice(0, 64) : undefined,
        sku: body.sku ? String(body.sku).slice(0, 64) : undefined,
        garmentType,
        garmentLabel: String(body.garmentLabel || manifest?.label || garmentType).slice(0, 80),
        garmentColorHex: /^#[0-9a-fA-F]{6}$/.test(String(body.garmentColorHex || ''))
          ? String(body.garmentColorHex)
          : '#15161A',
        size: body.size || 'M',
        manifestId: manifest?.id || `manifest_${garmentType}_v1`,
        manifestVersion: manifest?.version || '1.0.0',
        technique: body.technique || 'dtg',
        zone,
        layers: Array.isArray(body.layers) ? body.layers.slice(0, 12) : [],
        ...(activeIcc ? { customIccProfilePath: activeIcc.filePath } : {}),
      });

      ensureDir(ARTIFACT_DIR);
      for (const art of bundle.artifacts) {
        const safePath = resolveSafeFile(ARTIFACT_DIR, art.filename);
        const buf = bundle.buffers[art.id];
        if (safePath && buf) {
          fs.writeFileSync(safePath, buf);
        }
      }

      const guestAccessToken = user ? undefined : crypto.randomBytes(24).toString('hex');
      const incomingLayers = Array.isArray(body.layers) ? body.layers.slice(0, 12) : [];
      const record: ProductionJobRecord = {
        id: jobId,
        orderId: body.orderId ? String(body.orderId).slice(0, 64) : undefined,
        ownerUid: user?.uid,
        ...(guestAccessToken ? { accessTokenHash: sha256Token(guestAccessToken) } : {}),
        garmentType,
        garmentLabel: String(body.garmentLabel || manifest?.label || garmentType).slice(0, 80),
        garmentColorHex: /^#[0-9a-fA-F]{6}$/.test(String(body.garmentColorHex || ''))
          ? String(body.garmentColorHex)
          : '#15161A',
        size: body.size || 'M',
        manifestId: manifest?.id || `manifest_${garmentType}_v1`,
        manifestVersion: manifest?.version || '1.0.0',
        technique: body.technique || 'dtg',
        zoneSide,
        status: 'completed',
        artifacts: bundle.artifacts,
        dpiWarnings: bundle.dpiWarnings,
        retries: 0,
        sourceLayers: incomingLayers.map((l) => {
          const artworkRef =
            l.dataUrl || l.svgText
              ? saveSourceArtwork(jobId, l.id, { dataUrl: l.dataUrl, svgText: l.svgText })
              : undefined;
          return {
            id: l.id,
            label: l.label,
            side: l.side,
            x: l.x,
            y: l.y,
            scale: l.scale,
            rotation: l.rotation,
            mirrored: Boolean(l.mirrored),
            opacity: typeof l.opacity === 'number' ? l.opacity : 1,
            ...(artworkRef ? { artworkRef } : {}),
            customText: l.customText,
            textColor: l.textColor,
          };
        }),
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      // Read again: orders may have been saved while the files were being generated.
      const latest = readStore();
      latest.productionJobs = trimProductionJobs([record, ...latest.productionJobs]);
      writeStore(latest);

      const { accessTokenHash: _hiddenHash, ...publicRecord } = record;
      res.json({
        ok: true,
        job: publicRecord,
        ...(guestAccessToken ? { accessToken: guestAccessToken } : {}),
      });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to generate production files.',
      });
    }
  });

  // Download generated print artifact securely (requires owner, admin, OR valid per-job accessToken)
  app.get('/api/production/artifacts/:artifactId/download', async (req: Request, res: Response) => {
    const artifactId = String(req.params.artifactId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const store = readStore();
    const job = store.productionJobs.find((j) => j.artifacts.some((a) => a.id === artifactId));
    let meta = job?.artifacts.find((a) => a.id === artifactId);
    if (!job || !meta) {
      res.status(404).json({ error: 'Production artifact not found.' });
      return;
    }

    const providedToken = String(req.header('X-Production-Token') || req.query.token || '').trim();
    const tokenAuthorized = safeTokenMatch(providedToken, job.accessTokenHash);
    if (!tokenAuthorized) {
      if (job.ownerUid) {
        const user = await verifyBearer(req);
        if (!user || user.uid !== job.ownerUid) {
          const admin = await requireAdmin(req, res);
          if (!admin) return;
        }
      } else {
        const admin = await requireAdmin(req, res);
        if (!admin) return;
      }
    }

    const safePath = resolveSafeFile(ARTIFACT_DIR, meta.filename);
    if (safePath && !fs.existsSync(safePath)) {
      const remade = await remakeMissingPrintFiles(job, readStore, writeStore);
      meta = remade?.artifacts.find((a) => a.id === artifactId) ?? meta;
    }
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Artifact file expired or missing on disk.' });
      return;
    }

    res.setHeader('Content-Type', meta.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${meta.filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Artifact-Sha256', meta.sha256);
    res.sendFile(safePath);
  });

  // Real scannable QR handoff for desktop -> mobile WebAR
  app.post('/api/ar/qr', writeLimiter, async (req: Request, res: Response) => {
    try {
      const rawUrl = String((req.body as { url?: string } | undefined)?.url || '').trim();
      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        res.status(400).json({ error: 'Valid AR URL required.' });
        return;
      }
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        res.status(400).json({ error: 'Only http(s) URLs are allowed for QR codes.' });
        return;
      }
      const dataUrl = await QRCode.toDataURL(parsed.toString(), {
        width: 280,
        margin: 2,
        color: { dark: '#0B1130', light: '#FFFFFF' },
      });
      res.json({ ok: true, dataUrl, targetUrl: parsed.toString() });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to generate QR code.',
      });
    }
  });

  // Honest AI Virtual Try-On worker status
  app.get('/api/tryon/status', (_req: Request, res: Response) => {
    const workerConfigured = Boolean(process.env.VTON_WORKER_URL?.trim());
    res.json({
      workerConfigured,
      mode: workerConfigured ? 'live_external_gpu' : 'blueprint_pending_gpu',
      modelLicense: 'FASHN VTON v1.5 Core (Apache-2.0) — restricted parser excluded',
      message: workerConfigured
        ? 'Isolated GPU worker connected.'
        : 'Isolated GPU worker blueprint ready. Configure VTON_WORKER_URL to enable live photo rendering.',
    });
  });

  // Create AI Virtual Try-On job with explicit consent, Sharp EXIF stripping, & per-job guest privacy token
  app.post('/api/tryon/jobs', writeLimiter, async (req: Request, res: Response) => {
    try {
      const user = await verifyBearer(req);
      const body = (req.body ?? {}) as {
        consentAccepted?: boolean;
        garmentType?: GarmentType;
        garmentColorHex?: string;
        garmentPreviewLabel?: string;
        personPhotoDataUrl?: string;
        garmentReferenceDataUrl?: string;
      };

      if (!body.consentAccepted) {
        res.status(400).json({
          error: 'Explicit customer consent is required before uploading a personal photograph.',
        });
        return;
      }

      const personPhoto = await sanitizeUploadedRasterPhoto(
        String(body.personPhotoDataUrl || ''),
        8 * 1024 * 1024,
        'Personal photograph',
      );

      let garmentRef: { buffer: Buffer; ext: 'png' | 'jpg' | 'webp' } | null = null;
      if (body.garmentReferenceDataUrl) {
        garmentRef = await sanitizeUploadedRasterPhoto(
          String(body.garmentReferenceDataUrl),
          6 * 1024 * 1024,
          'Garment reference preview',
        );
      }

      const jobId = `vton_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
      const ownerUid = user?.uid || `guest_${jobId}`;
      const deleteToken = user ? undefined : crypto.randomBytes(24).toString('hex');

      ensureDir(PRIVATE_TRYON_DIR);
      const safePhotoPath = resolveSafeFile(PRIVATE_TRYON_DIR, `${jobId}.${personPhoto.ext}`);
      if (safePhotoPath) {
        fs.writeFileSync(safePhotoPath, personPhoto.buffer);
      }
      if (garmentRef) {
        const safeRefPath = resolveSafeFile(PRIVATE_TRYON_DIR, `${jobId}_garment.${garmentRef.ext}`);
        if (safeRefPath) {
          fs.writeFileSync(safeRefPath, garmentRef.buffer);
        }
      }

      const now = Date.now();
      const workerUrl = process.env.VTON_WORKER_URL?.trim();
      const job: TryOnJobRecord = {
        id: jobId,
        ownerUid,
        ...(deleteToken ? { deleteTokenHash: sha256Token(deleteToken) } : {}),
        garmentType: body.garmentType || 'tshirt',
        garmentColorHex: /^#[0-9a-fA-F]{6}$/.test(String(body.garmentColorHex || ''))
          ? String(body.garmentColorHex)
          : '#15161A',
        garmentPreviewLabel: String(body.garmentPreviewLabel || 'Custom Garment').slice(0, 80),
        status: workerUrl ? 'queued' : 'awaiting_worker',
        consentTimestamp: now,
        retentionExpiresAt: now + 24 * 3600_000,
        hasPrivatePhoto: true,
        hasGarmentReference: Boolean(garmentRef),
        note: workerUrl
          ? 'Queued for isolated Apache-2.0 GPU inference worker.'
          : 'EXIF-stripped photo stored privately with 24h auto-expiry. Connect VTON_WORKER_URL (infrastructure/vton-worker/) to run live GPU try-on rendering.',
        createdAt: now,
        updatedAt: now,
      };

      const store = readStore();
      store.tryOnJobs = [job, ...store.tryOnJobs].slice(0, 150);
      writeStore(store);

      const { deleteTokenHash: _hiddenHash, ...publicJob } = job;
      res.status(202).json({
        ok: true,
        job: publicJob,
        ...(deleteToken ? { deleteToken } : {}),
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to process try-on photograph.',
      });
    }
  });

  app.get('/api/tryon/jobs', async (req: Request, res: Response) => {
    const user = await verifyBearer(req);
    if (!user) {
      // Never expose other guests' jobs to unauthenticated callers
      res.json({ jobs: [] });
      return;
    }
    const store = readStore();
    const jobs = store.tryOnJobs
      .filter((j) => j.ownerUid === user.uid && j.status !== 'deleted')
      .map(({ deleteTokenHash: _h, ...rest }) => rest);
    res.json({ jobs });
  });

  app.delete('/api/tryon/jobs/:id/photo', writeLimiter, async (req: Request, res: Response) => {
    const jobId = String(req.params.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const user = await verifyBearer(req);
    const requested = readStore().tryOnJobs.find((j) => j.id === jobId);
    if (!requested) {
      res.status(404).json({ error: 'Try-on job not found.' });
      return;
    }

    const providedDeleteToken = String(
      req.header('X-Tryon-Delete-Token') || req.query.token || '',
    ).trim();
    const tokenAuthorized = safeTokenMatch(providedDeleteToken, requested.deleteTokenHash);
    const ownerAuthorized = Boolean(user && user.uid === requested.ownerUid);
    if (!tokenAuthorized && !ownerAuthorized) {
      const admin = await requireAdmin(req, res);
      if (!admin) return;
    }

    for (const ext of ['png', 'jpg', 'webp']) {
      for (const suffix of ['', '_garment']) {
        const p = resolveSafeFile(PRIVATE_TRYON_DIR, `${jobId}${suffix}.${ext}`);
        if (p && fs.existsSync(p)) {
          fs.unlinkSync(p);
        }
      }
    }
    // Read again: orders may have been saved while the request was being authorized.
    const store = readStore();
    const job = store.tryOnJobs.find((j) => j.id === jobId);
    if (!job) {
      res.status(404).json({ error: 'Try-on job not found.' });
      return;
    }
    job.hasPrivatePhoto = false;
    job.hasGarmentReference = false;
    job.status = 'deleted';
    job.photoDeletedAt = Date.now();
    job.updatedAt = Date.now();
    job.note = 'Private customer photograph permanently deleted.';
    appendAuditLog(
      store,
      user?.uid || job.ownerUid,
      user?.email || 'customer',
      'tryon.photo_deleted',
      'tryon_job',
      jobId,
      'Deleted private try-on photo on customer request',
    );
    writeStore(store);
    const { deleteTokenHash: _h, ...publicJob } = job;
    res.json({ ok: true, job: publicJob });
  });

  // --- ADMIN PROTECTED CUSTOMIZATION & PRODUCTION ROUTES ---
  app.get('/api/admin/customization/manifests', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const store = readStore();
    res.json({ manifests: store.garmentManifests });
  });

  app.post('/api/admin/customization/manifests', writeLimiter, async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const payload = (req.body ?? {}) as Partial<GarmentAssetManifest>;
    const validation = validateGarmentManifest(payload);
    if (!validation.ok) {
      res.status(400).json({ error: validation.errors.join(' ') });
      return;
    }
    const store = readStore();
    const existingIdx = store.garmentManifests.findIndex((m) => m.id === payload.id);
    const baseManifest = existingIdx >= 0 ? store.garmentManifests[existingIdx] : undefined;
    const updated: GarmentAssetManifest = {
      ...(baseManifest ?? {
        productIds: [],
        lodLevels: [],
        rigged: false,
        animations: [],
        dimensionsMm: { width: 540, height: 710, depth: 60 },
        sizeMeasurementsMm: {
          XS: { chest: 480, length: 650, sleeve: 200 },
          S: { chest: 510, length: 680, sleeve: 210 },
          M: { chest: 540, length: 710, sleeve: 220 },
          L: { chest: 575, length: 740, sleeve: 232 },
          XL: { chest: 610, length: 765, sleeve: 244 },
          XXL: { chest: 650, length: 790, sleeve: 256 },
        },
        materialSlots: [{ slot: 'body', fabric: 'cotton', colorable: true, maps: {} }],
        supportedPrintTechniques: ['dtg', 'dtf', 'screen_print'],
        printZones: [],
        license: { spdx: 'MIT', attribution: 'ASCENT SHOP', commercialAllowed: true },
      }),
      ...payload,
      id: payload.id!,
      garmentType: payload.garmentType!,
      label: payload.label!.trim(),
      version: payload.version!,
      status: payload.status ?? 'draft',
      assetSource: payload.assetSource ?? 'procedural',
      units: 'mm',
      updatedAt: Date.now(),
      updatedBy: admin.email,
    } as GarmentAssetManifest;

    if (existingIdx >= 0) {
      store.garmentManifests[existingIdx] = updated;
    } else {
      store.garmentManifests.unshift(updated);
    }
    appendAuditLog(
      store,
      admin.uid,
      admin.email,
      'manifest.upsert',
      'garment_manifest',
      updated.id,
      `Saved ${updated.garmentType} v${updated.version} (${updated.status})`,
    );
    writeStore(store);
    res.json({ ok: true, manifest: updated });
  });

  // Admin: Upload validated GLB/GLTF/USDZ asset directly onto a garment manifest
  app.post(
    '/api/admin/customization/manifests/:id/upload-asset',
    writeLimiter,
    async (req: Request, res: Response) => {
      const admin = await requireAdmin(req, res);
      if (!admin) return;
      const manifestId = String(req.params.id ?? '');
      const store = readStore();
      const idx = store.garmentManifests.findIndex((m) => m.id === manifestId);
      if (idx === -1) {
        res.status(404).json({ error: 'Garment manifest not found.' });
        return;
      }
      const origName =
        typeof req.body?.filename === 'string' ? req.body.filename.trim().toLowerCase() : '';
      const ext = origName.endsWith('.glb')
        ? 'glb'
        : origName.endsWith('.gltf')
          ? 'gltf'
          : origName.endsWith('.usdz')
            ? 'usdz'
            : null;
      if (!ext) {
        res.status(400).json({ error: 'Upload a valid .glb, .gltf, or .usdz model file.' });
        return;
      }
      const rawB64 = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64.trim() : '';
      const cleanedB64 = rawB64.includes('base64,') ? rawB64.split('base64,')[1] : rawB64;
      if (!cleanedB64 || !/^[A-Za-z0-9+/=\s]+$/.test(cleanedB64)) {
        res.status(400).json({ error: 'Invalid base64 model payload.' });
        return;
      }
      const buffer = Buffer.from(cleanedB64, 'base64');
      const check = validate3dModelBuffer(buffer, ext);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }

      ensureDir(PRODUCT_MODELS_DIR);
      const safeId = manifestId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'manifest';
      const filename = `${safeId}_${Date.now()}.${ext}`;
      const destPath = resolveSafeFile(PRODUCT_MODELS_DIR, filename);
      if (!destPath) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }
      fs.writeFileSync(destPath, buffer);
      keepFile(destPath);
      const assetUrl = `/api/product-models/${filename}`;

      const manifest = store.garmentManifests[idx];
      if (ext === 'usdz') {
        manifest.usdzUrl = assetUrl;
      } else {
        manifest.glbUrl = assetUrl;
        manifest.assetSource = 'licensed_glb';
      }
      manifest.updatedAt = Date.now();
      manifest.updatedBy = admin.email;
      appendAuditLog(
        store,
        admin.uid,
        admin.email,
        'manifest.asset_upload',
        'garment_manifest',
        manifest.id,
        `Uploaded ${ext.toUpperCase()} (${Math.round(buffer.byteLength / 1024)} KB) for ${manifest.label}`,
      );
      writeStore(store);
      res.json({ ok: true, assetUrl, format: ext, byteLength: buffer.byteLength, manifest });
    },
  );

  app.get('/api/admin/production/jobs', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const store = readStore();
    res.json({ jobs: store.productionJobs });
  });

  app.post('/api/admin/production/jobs/:id/retry', writeLimiter, async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const jobId = String(req.params.id || '');
    const store = readStore();
    const job = store.productionJobs.find((j) => j.id === jobId);
    if (!job) {
      res.status(404).json({ error: 'Production job not found.' });
      return;
    }
    job.retries += 1;
    job.status = 'queued';
    job.updatedAt = Date.now();
    appendAuditLog(store, admin.uid, admin.email, 'production.retry', 'production_job', jobId, `Retry #${job.retries}`);
    writeStore(store);

    const updated = await runProductionJob(jobId, readStore, writeStore);
    res.json({ ok: true, job: updated ?? job });
  });

  app.patch('/api/admin/production/jobs/:id/review', writeLimiter, async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const jobId = String(req.params.id || '');
    const store = readStore();
    const idx = store.productionJobs.findIndex((j) => j.id === jobId);
    if (idx === -1) {
      res.status(404).json({ error: 'Production job not found.' });
      return;
    }
    const body = (req.body ?? {}) as {
      artworkStatus?: 'approved' | 'rejected';
      artworkNote?: string;
      qcStatus?: 'passed' | 'failed';
      qcNote?: string;
    };
    if (!body.artworkStatus && !body.qcStatus) {
      res.status(400).json({ error: 'Provide an artwork review decision or a quality check result.' });
      return;
    }
    let updatedJob: ProductionJobRecord;
    try {
      updatedJob = reviewProductionJob({
        job: store.productionJobs[idx],
        artworkStatus: body.artworkStatus,
        artworkNote: body.artworkNote,
        qcStatus: body.qcStatus,
        qcNote: body.qcNote,
        actorEmail: admin.email,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to save production review.',
      });
      return;
    }
    store.productionJobs[idx] = updatedJob;

    // Sync to linked order metadata when present
    const linkedOrder = store.orders.find((o) => o.id === updatedJob.orderId);
    if (updatedJob.orderId && linkedOrder) {
      const meta: MarketplaceOrderMeta = store.orderMeta[updatedJob.orderId] ?? {
        orderId: updatedJob.orderId,
        marketplaceStatus: 'order_placed',
        timeline: [
          {
            status: 'order_placed',
            label: ORDER_STATUS_LABELS.order_placed,
            timestamp: linkedOrder.createdAt,
          },
        ],
        paymentState: linkedOrder.paymentMethod === 'cash_whatsapp' ? 'pending_cod' : 'confirmed',
      };
      store.orderMeta[updatedJob.orderId] = syncOrderReviewFromJobs({
        meta,
        jobs: jobsForOrder(linkedOrder, store.productionJobs),
        actorEmail: admin.email,
      });
    }

    const parts: string[] = [];
    if (body.artworkStatus) parts.push(`Artwork ${body.artworkStatus}`);
    if (body.qcStatus) parts.push(`QC ${body.qcStatus}`);
    appendAuditLog(
      store,
      admin.uid,
      admin.email,
      'production.review',
      'production_job',
      jobId,
      `${updatedJob.garmentLabel}: ${parts.join(' · ')}`,
    );
    writeStore(store);
    res.json({ ok: true, job: updatedJob });
  });

  // Admin: Upload custom shop CMYK ICC / ICM color profile
  app.post('/api/admin/customization/icc-profile', writeLimiter, async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const filename = String((req.body as { filename?: string } | undefined)?.filename || '').trim();
    if (!/\.(icc|icm)$/i.test(filename)) {
      res.status(400).json({ error: 'Upload a valid .icc or .icm color profile file.' });
      return;
    }
    const rawB64 = String((req.body as { dataBase64?: string } | undefined)?.dataBase64 || '').trim();
    const cleanedB64 = rawB64.includes('base64,') ? rawB64.split('base64,')[1] : rawB64;
    if (!cleanedB64 || !/^[A-Za-z0-9+/=\s]+$/.test(cleanedB64)) {
      res.status(400).json({ error: 'Invalid base64 ICC profile payload.' });
      return;
    }
    const buffer = Buffer.from(cleanedB64, 'base64');
    const check = await verifyIccProfileWithSharp(buffer);
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }
    const meta = saveActiveIccProfile(buffer, filename, admin.email);
    const store = readStore();
    appendAuditLog(
      store,
      admin.uid,
      admin.email,
      'icc.upload',
      'icc_profile',
      meta.filename,
      `Uploaded CMYK ICC profile "${meta.label}" (${Math.round(meta.byteLength / 1024)} KB)`,
    );
    writeStore(store);
    res.json({ ok: true, activeIccProfile: meta });
  });

  app.delete('/api/admin/customization/icc-profile', writeLimiter, async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const cleared = clearActiveIccProfile();
    const store = readStore();
    appendAuditLog(store, admin.uid, admin.email, 'icc.clear', 'icc_profile', 'active', 'Reverted to built-in CMYK ICC profile');
    writeStore(store);
    res.json({ ok: true, cleared });
  });

  // Admin: Ping env-configured VTON_WORKER_URL (never accepts user-supplied URLs to prevent SSRF)
  app.post('/api/admin/customization/ping-vton-worker', writeLimiter, async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const rawUrl = process.env.VTON_WORKER_URL?.trim();
    if (!rawUrl) {
      res.json({
        configured: false,
        reachable: false,
        message: 'VTON_WORKER_URL is not configured yet. Deploy infrastructure/vton-worker/ on a GPU host first.',
      });
      return;
    }
    try {
      const parsed = new URL('/health', rawUrl);
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3500);
      const pingRes = await fetch(parsed.toString(), { signal: ctrl.signal });
      clearTimeout(timer);
      res.json({
        configured: true,
        reachable: pingRes.ok,
        status: pingRes.status,
        message: pingRes.ok ? 'GPU worker responded healthy.' : `GPU worker returned HTTP ${pingRes.status}.`,
      });
    } catch {
      res.json({
        configured: true,
        reachable: false,
        message: 'Unable to reach VTON_WORKER_URL /health endpoint.',
      });
    }
  });

  app.get('/api/admin/customization/health', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const store = readStore();
    const workerConfigured = Boolean(process.env.VTON_WORKER_URL?.trim());
    const activeIcc = readActiveIccProfile();
    res.json({
      manifestsCount: store.garmentManifests.length,
      publishedManifestsCount: store.garmentManifests.filter((m) => m.status === 'published').length,
      licensedGlbCount: store.garmentManifests.filter((m) => m.assetSource === 'licensed_glb').length,
      usdzCount: store.garmentManifests.filter((m) => Boolean(m.usdzUrl)).length,
      productionJobsCount: store.productionJobs.length,
      failedProductionJobsCount: store.productionJobs.filter((j) => j.status === 'failed').length,
      tryOnJobsCount: store.tryOnJobs.length,
      vtonWorkerConfigured: workerConfigured,
      activeIccProfile: activeIcc?.meta ?? null,
      arSupport: { standardWebAr: true, mediapipeLiveBeta: true },
      printFormats: ['png_300dpi', 'pdf_sheet', 'svg_sanitized', 'tiff_cmyk_icc'],
    });
  });

  // ---------------------------------------------------------------------------
  // Admin-Only Read-Only 3D Order Design Viewer, Original Assets & Print Files
  // ---------------------------------------------------------------------------

  app.get('/api/admin/orders/:orderId/design-bundle', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const rawId = String(req.params.orderId ?? '').trim();
    if (!rawId || rawId.length > 120) {
      res.status(400).json({ error: 'Invalid order identifier.' });
      return;
    }

    let store = readStore();
    const order = store.orders.find(
      (o) => o.id === rawId || o.orderNumber.toUpperCase() === rawId.toUpperCase(),
    );
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    // Read-only guarantee: never mutate order.customizationSnapshot.
    // Ensure queued/missing print artifacts on disk are ready for admin inspection/download.
    const linkedJobs = jobsForOrder(order, store.productionJobs);
    for (const job of linkedJobs) {
      const missingArtifactOnDisk =
        job.status === 'completed' &&
        job.artifacts.some((a) => {
          const safePath = resolveSafeFile(ARTIFACT_DIR, a.filename);
          return !safePath || !fs.existsSync(safePath);
        });
      if (job.status === 'queued' || missingArtifactOnDisk) {
        await remakeMissingPrintFiles(job, readStore, writeStore).catch(() => null);
      }
    }

    store = readStore();
    const freshOrder =
      store.orders.find((o) => o.id === order.id) ?? order;
    const freshJobs = jobsForOrder(freshOrder, store.productionJobs);
    const orderMeta = store.orderMeta[freshOrder.id] ?? null;
    const snapshot = freshOrder.customizationSnapshot ?? null;
    const assetsById = new Map(
      (snapshot?.assets ?? []).map((a) => [a.assetId, a]),
    );

    const itemDetails = (snapshot?.items ?? []).map((item, itemIndex) => {
      const itemJobs = freshJobs.filter(
        (j) =>
          j.orderItemIndex === itemIndex ||
          (j.orderItemIndex === undefined && j.garmentType === item.garment),
      );
      const layersWithMetrics = item.layers.map((layer, layerIdx) => {
        const zone = getPrintZoneForGarment(store.garmentManifests, item.garment, layer.side);
        const sizedZone = scaleZoneForSize(zone, item.size);
        const asset = layer.assetId ? assetsById.get(layer.assetId) : undefined;
        const aspectRatio =
          asset?.width && asset?.height && asset.height > 0
            ? asset.width / asset.height
            : 1;
        const phys = normalizedToPhysicalPlacement(
          zone,
          {
            x: layer.x,
            y: layer.y,
            scale: layer.scale,
            rotation: layer.rotation,
          },
          item.size,
          aspectRatio,
        );
        const resolvedTier = resolveEffectiveLayerTier({
          kind: layer.kind,
          sizeTier: layer.sizeTier,
          scale: layer.scale,
        });
        const printSizeCategory =
          layer.printSizeCategory ?? getPrintSizeCategory(resolvedTier, layer.scale);

        return {
          ...layer,
          layerOrder: typeof layer.layerOrder === 'number' ? layer.layerOrder : layerIdx,
          sizeTier: resolvedTier,
          printSizeCategory,
          metrics: {
            zoneLabel: sizedZone.label,
            zoneWidthMm: sizedZone.widthMm,
            zoneHeightMm: sizedZone.heightMm,
            centerXmm: phys.centerXmm,
            centerYmm: phys.centerYmm,
            widthMm: phys.widthMm,
            heightMm: phys.heightMm,
            widthCm: Math.round((phys.widthMm / 10) * 100) / 100,
            heightCm: Math.round((phys.heightMm / 10) * 100) / 100,
            pixelWidthAt300Dpi: mmToPixelsAtDpi(phys.widthMm, 300),
            pixelHeightAt300Dpi: mmToPixelsAtDpi(phys.heightMm, 300),
            rotationDeg: phys.rotationDeg,
            withinSafeBounds: phys.withinSafeBounds,
            withinBleedBounds: phys.withinBleedBounds,
          },
          asset: asset ?? null,
        };
      });

      const printSizeCategories = Array.from(
        new Set(layersWithMetrics.map((l) => l.printSizeCategory)),
      );

      return {
        itemIndex,
        item,
        printSizeCategories,
        layers: layersWithMetrics,
        productionJobs: itemJobs.map((j) => ({
          id: j.id,
          zoneSide: j.zoneSide,
          status: j.status,
          technique: j.technique,
          dpiWarnings: j.dpiWarnings,
          artifacts: j.artifacts.map((a) => ({
            id: a.id,
            kind: a.format,
            filename: a.filename,
            mimeType: a.mimeType,
            byteLength: a.byteLength,
            widthPx: a.widthPx,
            heightPx: a.heightPx,
            dpi: a.dpi,
            colorSpace: a.colorSpace,
            createdAt: a.createdAt,
          })),
        })),
      };
    });

    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.json({
      ok: true,
      readOnly: true,
      order: freshOrder,
      orderMeta,
      snapshot,
      itemDetails,
      originalAssets: snapshot?.assets ?? [],
    });
  });

  // Strictly admin-only immutable original uploaded image / SVG download or inline preview
  app.get('/api/admin/orders/:orderId/assets/:assetId', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const rawOrderId = String(req.params.orderId ?? '').trim();
    const rawAssetId = String(req.params.assetId ?? '').trim();
    if (!rawOrderId || !/^[a-zA-Z0-9_-]{4,80}$/.test(rawAssetId)) {
      res.status(400).json({ error: 'Invalid asset request.' });
      return;
    }

    const store = readStore();
    const order = store.orders.find(
      (o) => o.id === rawOrderId || o.orderNumber.toUpperCase() === rawOrderId.toUpperCase(),
    );
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const asset = order.customizationSnapshot?.assets?.find((a) => a.assetId === rawAssetId);
    if (!asset) {
      res.status(404).json({ error: 'Order design asset not found.' });
      return;
    }

    const loaded = await readOrderDesignAssetFile(order.id, asset.fileName);
    if (!loaded) {
      res.status(404).json({ error: 'Stored order design asset file is unavailable.' });
      return;
    }

    const isDownload = req.query.download === '1' || req.query.download === 'true';
    const safeDownloadName = path
      .basename(asset.originalFileName || asset.fileName)
      .replace(/[^a-zA-Z0-9._-]/g, '_');

    res.setHeader('Content-Type', asset.mimeType || 'application/octet-stream');
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader(
      'Content-Disposition',
      isDownload
        ? `attachment; filename="${safeDownloadName}"`
        : `inline; filename="${safeDownloadName}"`,
    );
    res.send(loaded.buffer);
  });

  // Strictly admin-only order-scoped print-ready production artifact download / preview (PNG/PDF/SVG/TIFF)
  app.get('/api/admin/orders/:orderId/artifacts/:artifactId', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const rawOrderId = String(req.params.orderId ?? '').trim();
    const rawArtifactId = String(req.params.artifactId ?? '').trim();
    if (!rawOrderId || !rawArtifactId || rawArtifactId.length > 160) {
      res.status(400).json({ error: 'Invalid artifact request.' });
      return;
    }

    let store = readStore();
    const order = store.orders.find(
      (o) => o.id === rawOrderId || o.orderNumber.toUpperCase() === rawOrderId.toUpperCase(),
    );
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const orderJobs = jobsForOrder(order, store.productionJobs);
    let matchedJob = orderJobs.find((j) => j.artifacts.some((a) => a.id === rawArtifactId));
    let matchedArtifact = matchedJob?.artifacts.find((a) => a.id === rawArtifactId);

    if (!matchedJob || !matchedArtifact) {
      res.status(404).json({ error: 'Production artifact not found for this order.' });
      return;
    }

    let safePath = resolveSafeFile(ARTIFACT_DIR, matchedArtifact.filename);
    if (!safePath || !fs.existsSync(safePath)) {
      const remade = await remakeMissingPrintFiles(matchedJob, readStore, writeStore).catch(() => null);
      if (remade) {
        matchedJob = remade;
        matchedArtifact =
          remade.artifacts.find((a) => a.id === rawArtifactId) ??
          remade.artifacts.find((a) => a.format === matchedArtifact!.format);
        safePath = matchedArtifact ? resolveSafeFile(ARTIFACT_DIR, matchedArtifact.filename) : null;
      }
    }

    if (!safePath || !matchedArtifact || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Print file is currently unavailable on disk.' });
      return;
    }

    const isDownload = req.query.download === '1' || req.query.download === 'true';
    const safeName = path.basename(matchedArtifact.filename).replace(/[^a-zA-Z0-9._-]/g, '_');

    res.setHeader('Content-Type', matchedArtifact.mimeType || 'application/octet-stream');
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader(
      'Content-Disposition',
      isDownload ? `attachment; filename="${safeName}"` : `inline; filename="${safeName}"`,
    );
    res.sendFile(safePath);
  });
}
