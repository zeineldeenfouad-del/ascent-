import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { getPrintZoneForGarment } from '../src/lib/garmentManifest.ts';
import type { PrintTechniqueId } from '../src/lib/printTechniques.ts';
import type { DesignSide, GarmentSize, GarmentType, OrderRecord } from '../src/types/studio.ts';
import type { AscentStoreData, ProductionJobRecord } from './marketplaceStore.ts';
import { fetchFile, keepFile } from './cloudStore.ts';
import { readActiveIccProfile } from './iccProfiles.ts';
import { generateProductionBundle, type ProductionLayerInput } from './productionEngine.ts';

export const PRODUCTION_ARTIFACT_DIR = path.join(os.tmpdir(), 'ascent-production-artifacts');
export const PRODUCTION_SOURCE_DIR = path.resolve(process.cwd(), '.data', 'production-sources');

export interface TransientLayerArtwork {
  dataUrl?: string;
  svgText?: string;
  mirrored?: boolean;
  customText?: string;
  textColor?: string;
}

export function resolveSafeArtifactPath(filename: string): string | null {
  const safeBase = path.resolve(PRODUCTION_ARTIFACT_DIR);
  const cleanName = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '');
  if (!cleanName) return null;
  const resolved = path.resolve(safeBase, cleanName);
  if (!resolved.startsWith(safeBase + path.sep)) return null;
  return resolved;
}

export function resolveSafeSourcePath(filename: string): string | null {
  const safeBase = path.resolve(PRODUCTION_SOURCE_DIR);
  const cleanName = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '');
  if (!cleanName) return null;
  const resolved = path.resolve(safeBase, cleanName);
  if (!resolved.startsWith(safeBase + path.sep)) return null;
  return resolved;
}

export function saveSourceArtwork(
  jobId: string,
  layerId: string,
  payload: { dataUrl?: string; svgText?: string },
): string | undefined {
  if (!payload.dataUrl && !payload.svgText) return undefined;
  if (!fs.existsSync(PRODUCTION_SOURCE_DIR)) {
    fs.mkdirSync(PRODUCTION_SOURCE_DIR, { recursive: true });
  }
  const safeJob = jobId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  const safeLayer = layerId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'layer';
  const ref = `${safeJob}_${safeLayer}_${crypto.randomBytes(2).toString('hex')}.json`;
  const dest = resolveSafeSourcePath(ref);
  if (!dest) return undefined;
  fs.writeFileSync(
    dest,
    JSON.stringify({
      dataUrl: payload.dataUrl,
      svgText: payload.svgText,
    }),
  );
  return ref;
}

async function loadSourceArtwork(ref?: string): Promise<{ dataUrl?: string; svgText?: string }> {
  if (!ref) return {};
  const file = resolveSafeSourcePath(ref);
  // Printing without it would produce a sheet with the design missing.
  if (!file || !(await fetchFile(file))) throw new Error('The artwork for this print is missing.');
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as {
      dataUrl?: string;
      svgText?: string;
    };
    return {
      ...(typeof raw.dataUrl === 'string' ? { dataUrl: raw.dataUrl } : {}),
      ...(typeof raw.svgText === 'string' ? { svgText: raw.svgText } : {}),
    };
  } catch {
    return {};
  }
}

export async function runProductionJob(
  jobId: string,
  readStore: () => AscentStoreData,
  writeStore: (next: AscentStoreData) => void,
): Promise<ProductionJobRecord | null> {
  const storeStart = readStore();
  const jobIdx = storeStart.productionJobs.findIndex((j) => j.id === jobId);
  if (jobIdx < 0) return null;
  const job = storeStart.productionJobs[jobIdx];
  job.status = 'processing';
  job.updatedAt = Date.now();
  writeStore(storeStart);

  try {
    const zone = getPrintZoneForGarment(storeStart.garmentManifests, job.garmentType, job.zoneSide);
    const layers: ProductionLayerInput[] = [];
    for (const l of job.sourceLayers ?? []) {
      const savedArt = await loadSourceArtwork(l.artworkRef);
      layers.push({
        id: l.id,
        label: l.label,
        side: l.side,
        x: l.x,
        y: l.y,
        scale: l.scale,
        rotation: l.rotation,
        mirrored: Boolean(l.mirrored),
        opacity: typeof l.opacity === 'number' ? l.opacity : 1,
        ...(savedArt.dataUrl ? { dataUrl: savedArt.dataUrl } : {}),
        ...(savedArt.svgText ? { svgText: savedArt.svgText } : {}),
        customText: l.customText,
        textColor: l.textColor,
      });
    }

    const activeIcc = readActiveIccProfile();
    const bundle = await generateProductionBundle({
      jobId: job.id,
      orderId: job.orderId,
      garmentType: job.garmentType,
      garmentLabel: job.garmentLabel,
      garmentColorHex: job.garmentColorHex,
      size: job.size,
      manifestId: job.manifestId,
      manifestVersion: job.manifestVersion,
      technique: job.technique,
      zone,
      layers,
      ...(activeIcc ? { customIccProfilePath: activeIcc.filePath } : {}),
    });

    if (!fs.existsSync(PRODUCTION_ARTIFACT_DIR)) {
      fs.mkdirSync(PRODUCTION_ARTIFACT_DIR, { recursive: true });
    }
    for (const art of bundle.artifacts) {
      const safePath = resolveSafeArtifactPath(art.filename);
      const buf = bundle.buffers[art.id];
      if (safePath && buf) {
        fs.writeFileSync(safePath, buf);
      }
    }

    const storeDone = readStore();
    const target = storeDone.productionJobs.find((j) => j.id === jobId);
    if (!target) return null;
    target.status = 'completed';
    target.artifacts = bundle.artifacts;
    target.dpiWarnings = bundle.dpiWarnings;
    target.errorMessage = undefined;
    target.updatedAt = Date.now();
    writeStore(storeDone);
    return target;
  } catch (err) {
    const storeErr = readStore();
    const target = storeErr.productionJobs.find((j) => j.id === jobId);
    if (!target) return null;
    target.status = 'failed';
    target.errorMessage = err instanceof Error ? err.message : 'Production bundle generation failed.';
    target.updatedAt = Date.now();
    writeStore(storeErr);
    return target;
  }
}

/**
 * Print files are large, so they are only on disk. When a restart removed them, this makes them
 * again from the saved artwork of the order.
 */
export async function remakeMissingPrintFiles(
  job: ProductionJobRecord,
  readStore: () => AscentStoreData,
  writeStore: (next: AscentStoreData) => void,
): Promise<ProductionJobRecord | null> {
  if (job.orderItemIndex === undefined) return null;
  const done = await runProductionJob(job.id, readStore, writeStore);
  return done?.status === 'completed' ? done : null;
}

/** Keeps every job that belongs to a placed order, and the newest 250 of the rest (previews). */
export function trimProductionJobs(jobs: ProductionJobRecord[]): ProductionJobRecord[] {
  let others = 0;
  return jobs.filter((j) => j.orderItemIndex !== undefined || ++others <= 250);
}

export function enqueueOrderProductionJobs(
  order: OrderRecord,
  store: AscentStoreData,
  transientMap: Record<string, TransientLayerArtwork> = {},
): string[] {
  const snap = order.customizationSnapshot;
  if (!snap || !Array.isArray(snap.items) || snap.items.length === 0) return [];
  const createdIds: string[] = [];
  const now = Date.now();

  for (let idx = 0; idx < snap.items.length; idx++) {
    const item = snap.items[idx];
    if (!item.layers || item.layers.length === 0) continue;

    // Group visible layers by side so each print zone produces its own printer-ready sheet
    const visibleLayers = item.layers.filter((l) => l.visible !== false);
    const sides = Array.from(new Set(visibleLayers.map((l) => l.side)));
    for (const side of sides) {
      const zoneLayers = visibleLayers.filter((l) => l.side === side);
      const jobId = `prod_${now.toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
      const record: ProductionJobRecord = {
        id: jobId,
        orderId: order.id,
        orderItemIndex: idx,
        garmentType: item.garment as GarmentType,
        garmentLabel:
          item.productTitle ||
          `${item.garment.replace(/_/g, ' ')}`.replace(/\b\w/g, (c) => c.toUpperCase()),
        garmentColorHex:
          item.fabricToneHex && /^#[0-9a-fA-F]{6}$/.test(item.fabricToneHex)
            ? item.fabricToneHex
            : item.color === 'white'
              ? '#F3F2EC'
              : '#15161A',
        size: (item.size || 'M') as GarmentSize,
        manifestId: item.manifestId || `manifest_${item.garment}_v1`,
        manifestVersion: item.manifestVersion || '1.0.0',
        technique: (item.printTechnique || 'dtg') as PrintTechniqueId,
        zoneSide: side as DesignSide,
        status: 'queued',
        artifacts: [],
        dpiWarnings: [],
        retries: 0,
        sourceLayers: zoneLayers.map((l) => {
          const transient = transientMap[l.id];
          const artworkRef =
            transient && (transient.dataUrl || transient.svgText)
              ? saveSourceArtwork(jobId, l.id, {
                  dataUrl: transient.dataUrl,
                  svgText: transient.svgText,
                })
              : undefined;
          const artworkFile = artworkRef && resolveSafeSourcePath(artworkRef);
          if (artworkFile) keepFile(artworkFile);
          return {
            id: l.id,
            label: l.label,
            side: l.side,
            x: l.x,
            y: l.y,
            scale: l.scale,
            rotation: l.rotation,
            mirrored: Boolean(transient?.mirrored),
            opacity: typeof l.opacity === 'number' ? l.opacity : 1,
            ...(artworkRef ? { artworkRef } : {}),
            customText:
              transient?.customText ??
              (l.kind === 'custom_name' || l.kind === 'jersey_number' ? l.label : undefined),
            textColor:
              transient?.textColor ?? (item.color === 'white' ? '#0F172A' : '#FFFFFF'),
          };
        }),
        createdAt: now,
        updatedAt: now,
      };
      store.productionJobs = trimProductionJobs([record, ...store.productionJobs]);
      createdIds.push(jobId);
    }
  }

  return createdIds;
}

/** Makes the print files in the background, once the order has been written to the store. */
export function startProductionJobs(
  jobIds: string[],
  readStore: () => AscentStoreData,
  writeStore: (next: AscentStoreData) => void,
): void {
  if (jobIds.length === 0) return;
  setImmediate(() => {
    void (async () => {
      for (const id of jobIds) {
        await runProductionJob(id, readStore, writeStore);
      }
    })();
  });
}
