import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import type { NextFunction, Request, Response } from 'express';
import { mergeChanges } from './storeMerge.ts';

/**
 * Keeps the store in a database, for hosts whose disk is wiped on every restart.
 *
 * - The whole store is held in memory, so reading it stays instant and synchronous.
 * - Every save is one all-or-nothing database commit of the sections that changed.
 * - Requests that change data only answer "ok" after that commit (`waitForSaves`). If it fails,
 *   the change is undone in memory too, so the shop never shows something that wasn't saved.
 * - If another server saved in the meantime, both sets of changes are kept.
 */

/** Firestore allows 1 MiB per document. */
const CHUNK_BYTES = 900_000;
/** Firestore allows 10 MiB per commit, and data grows by a third on the way there. */
const COMMIT_BYTES = 5_400_000;

export interface StoreManifest {
  revision: string;
  /** Section name → IDs of the pieces that hold it. IDs contain a hash, so pieces never change. */
  sections: Record<string, string[]>;
}

export interface CloudBackend {
  readManifest(): Promise<StoreManifest | null>;
  /** Null for a piece that doesn't exist. */
  readChunks(ids: string[]): Promise<Array<Buffer | null>>;
  writeChunks(chunks: Map<string, Buffer>): Promise<void>;
  deleteChunks(ids: string[]): Promise<void>;
  /** Commits everything or nothing. Throws RevisionConflict if the saved revision isn't `expected`. */
  commit(
    expected: string | null,
    next: StoreManifest,
    chunks: Map<string, Buffer>,
    obsolete: string[],
  ): Promise<void>;
}

export class RevisionConflict extends Error {}
export class SaveFailed extends Error {
  constructor(cause?: unknown) {
    super('We could not save this. Nothing was changed. Please try again in a minute.', { cause });
  }
}

interface RequestSaves {
  store: Promise<void>[];
  files: Promise<void>[];
}
const requestSaves = new AsyncLocalStorage<RequestSaves>();

function track(kind: keyof RequestSaves, save: Promise<void>): void {
  save.catch(() => {}); // Reported by whoever waits for it, and logged where it failed.
  requestSaves.getStore()?.[kind].push(save);
}

/** Holds the answer to a request that changed data until the change is saved. */
export function waitForSaves(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  const saves: RequestSaves = { store: [], files: [] };
  const sendJson = res.json.bind(res);
  res.json = (body) => {
    const pending = [...saves.files, ...saves.store];
    if (pending.length === 0 || res.statusCode >= 400) return sendJson(body);
    Promise.all(pending).then(
      () => sendJson(body),
      () => {
        res.status(503);
        sendJson({ ok: false, error: new SaveFailed().message });
      },
    );
    return res;
  };
  requestSaves.run(saves, next);
}

/** Waits for the files this request saved. Throws if one of them couldn't be saved. */
export async function filesSaved(): Promise<void> {
  try {
    await Promise.all(requestSaves.getStore()?.files ?? []);
  } catch (err) {
    throw new SaveFailed(err);
  }
}

const sha = (data: string | Buffer) => crypto.createHash('sha256').update(data).digest('hex').slice(0, 32);

function split(prefix: string, data: Buffer): Map<string, Buffer> {
  const chunks = new Map<string, Buffer>();
  for (let i = 0; i === 0 || i * CHUNK_BYTES < data.length; i++) {
    chunks.set(`${prefix}_${i}`, data.subarray(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES));
  }
  return chunks;
}

/** Looks hold large pictures, so each one is its own section and saving one doesn't resend them all. */
function toSections(text: string): Map<string, string> {
  const store = JSON.parse(text) as Record<string, unknown>;
  const sections = new Map<string, string>();
  for (const [key, value] of Object.entries(store)) {
    if (key === 'looks' && Array.isArray(value)) {
      const order: string[] = [];
      value.forEach((look) => {
        const json = JSON.stringify(look);
        order.push(`look-${sha(String((look as { id?: unknown })?.id ?? json))}`);
        sections.set(order[order.length - 1], json);
      });
      sections.set('looksOrder', JSON.stringify([...new Set(order)]));
    } else {
      sections.set(key, JSON.stringify(value));
    }
  }
  return sections;
}

function fromSections(sections: Map<string, string>): string {
  const store: Record<string, unknown> = {};
  for (const [key, json] of sections) {
    if (key === 'looksOrder') {
      store.looks = (JSON.parse(json) as string[]).map((name) => JSON.parse(sections.get(name)!));
    } else if (!key.startsWith('look-')) {
      store[key] = JSON.parse(json);
    }
  }
  return JSON.stringify(store);
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout;
  return Promise.race([
    work,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`No answer from the database after ${ms / 1000}s.`)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface Batch {
  promise: Promise<void>;
  resolve: () => void;
  reject: (err: unknown) => void;
}

function newBatch(): Batch {
  let resolve!: () => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<void>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  promise.catch(() => {});
  return { promise, resolve, reject };
}

export interface CloudStoreOptions {
  backend: CloudBackend;
  /** The store to start with when the database is still empty. */
  initial: () => object;
  retryDelaysMs?: number[];
  timeoutMs?: number;
  lazyDelayMs?: number;
}

export class CloudStore {
  private readonly backend: CloudBackend;
  private readonly retryDelaysMs: number[];
  private readonly timeoutMs: number;
  private readonly lazyDelayMs: number;
  /** What the shop sees now. */
  private text = '';
  /** What the database is known to hold. */
  private saved: { manifest: StoreManifest; text: string } | null = null;
  /** The text each object handed out by read() was made from. */
  private readonly origins = new WeakMap<object, string>();
  /** The save that will include everything written since the current one started. */
  private next: Batch | null = null;
  private saving = false;
  private lazyTimer: NodeJS.Timeout | null = null;

  private constructor(options: CloudStoreOptions) {
    this.backend = options.backend;
    this.retryDelaysMs = options.retryDelaysMs ?? [300, 1500];
    this.timeoutMs = options.timeoutMs ?? 10_000;
    this.lazyDelayMs = options.lazyDelayMs ?? 20_000;
  }

  /** Throws if the database can't be read. It never falls back to an empty store. */
  static async open(options: CloudStoreOptions): Promise<{ store: CloudStore; created: boolean }> {
    const store = new CloudStore(options);
    let created = false;
    store.saved = await store.retry(() => store.load());
    if (store.saved) {
      store.text = store.saved.text;
    } else {
      store.text = JSON.stringify(options.initial());
      created = true;
      await store.flush();
    }
    return { store, created };
  }

  read<T extends object>(): T {
    const data = JSON.parse(this.text) as T;
    this.origins.set(data, this.text);
    return data;
  }

  /** Whether this text appears anywhere in the store. */
  mentions(text: string): boolean {
    return this.text.includes(text);
  }

  /** `source` is the object from read() that `data` was made from, when they differ. */
  linkOrigin(data: object, source: object): void {
    const origin = this.origins.get(source);
    if (origin !== undefined) this.origins.set(data, origin);
  }

  /** Lazy saves are for statistics: they wait a little so that many changes become one save. */
  write(data: object, options: { lazy?: boolean } = {}): void {
    const mine = JSON.stringify(data);
    const origin = this.origins.get(data);
    this.origins.set(data, mine);
    // Something else was saved since this data was read: keep both changes.
    this.text =
      origin !== undefined && origin !== this.text
        ? JSON.stringify(mergeChanges(JSON.parse(origin), JSON.parse(mine), JSON.parse(this.text)))
        : mine;
    if (options.lazy) {
      this.lazyTimer ??= setTimeout(() => void this.flush().catch(() => {}), this.lazyDelayMs);
      this.lazyTimer.unref();
      return;
    }
    track('store', this.flush());
  }

  /** Saves everything written so far. */
  flush(): Promise<void> {
    this.next ??= newBatch();
    const { promise } = this.next;
    if (!this.saving) void this.saveAll();
    return promise;
  }

  private async saveAll(): Promise<void> {
    this.saving = true;
    while (this.next) {
      // Lets everything written in this moment go into one save.
      await new Promise((resolve) => setImmediate(resolve));
      const batch: Batch = this.next;
      this.next = null;
      if (this.lazyTimer) clearTimeout(this.lazyTimer);
      this.lazyTimer = null;
      try {
        await this.save();
        batch.resolve();
      } catch (err) {
        console.error('[store] Save failed; the change was undone:', err instanceof Error ? err.message : err);
        if (this.saved) this.text = this.saved.text;
        batch.reject(new SaveFailed(err));
        // Changes made meanwhile were built on this one, so they are undone too.
        const later = this.next as Batch | null;
        this.next = null;
        later?.reject(new SaveFailed(err));
      }
    }
    this.saving = false;
  }

  private async save(): Promise<void> {
    const snapshot = this.text;
    if (snapshot === this.saved?.text) return;
    const revision = crypto.randomUUID();
    let next = snapshot;
    await this.retry(async () => {
      for (;;) {
        const { manifest, chunks, obsolete } = this.plan(next, revision);
        try {
          await this.commit(manifest, chunks, obsolete);
          this.saved = { manifest, text: next };
          return;
        } catch (err) {
          if (!(err instanceof RevisionConflict)) throw err;
        }
        const theirs = await this.load();
        if (!theirs) throw new Error('The saved store has disappeared.');
        // An earlier attempt got through although it looked like it had failed.
        const alreadySaved = theirs.manifest.revision === revision;
        if (!alreadySaved) {
          next = this.saved
            ? JSON.stringify(mergeChanges(JSON.parse(this.saved.text), JSON.parse(next), JSON.parse(theirs.text)))
            : theirs.text;
        }
        this.saved = theirs;
        if (alreadySaved || next === theirs.text) return;
      }
    });
    if (next !== snapshot) {
      this.text =
        this.text === snapshot
          ? next
          : JSON.stringify(mergeChanges(JSON.parse(snapshot), JSON.parse(this.text), JSON.parse(next)));
    }
  }

  /** What has to be written and deleted to turn the saved store into `text`. */
  private plan(text: string, revision: string) {
    const before = this.saved?.manifest.sections ?? {};
    const manifest: StoreManifest = { revision, sections: {} };
    const chunks = new Map<string, Buffer>();
    for (const [name, json] of toSections(text)) {
      const prefix = `${name}_${sha(json)}`;
      if (before[name]?.[0]?.startsWith(`${prefix}_`)) {
        manifest.sections[name] = before[name];
        continue;
      }
      const pieces = split(prefix, gzipSync(json));
      manifest.sections[name] = [...pieces.keys()];
      for (const [id, data] of pieces) chunks.set(id, data);
    }
    const kept = new Set(Object.values(manifest.sections).flat());
    const obsolete = Object.values(before).flat().filter((id) => !kept.has(id));
    return { manifest, chunks, obsolete };
  }

  private async commit(manifest: StoreManifest, chunks: Map<string, Buffer>, obsolete: string[]): Promise<void> {
    let inCommit = chunks;
    let total = 0;
    for (const data of chunks.values()) total += data.length;
    if (total > COMMIT_BYTES) {
      // Too big for one commit. New pieces mean nothing until the manifest names them.
      await writeInBatches(this.backend, chunks, this.timeoutMs);
      inCommit = new Map();
    }
    const expected = this.saved?.manifest.revision ?? null;
    await withTimeout(this.backend.commit(expected, manifest, inCommit, obsolete), this.timeoutMs);
  }

  private async load(): Promise<{ manifest: StoreManifest; text: string } | null> {
    const manifest = await withTimeout(this.backend.readManifest(), this.timeoutMs);
    if (!manifest) return null;
    const names = Object.keys(manifest.sections);
    const found = await withTimeout(
      Promise.all(names.map((name) => this.backend.readChunks(manifest.sections[name]))),
      this.timeoutMs * 3,
    );
    const sections = new Map<string, string>();
    names.forEach((name, i) => {
      if (found[i].some((piece) => piece === null)) {
        // Normal for a moment when another server saves while we read; the retry sorts it out.
        throw new Error(`The saved store is incomplete (${name}).`);
      }
      const json = gunzipSync(Buffer.concat(found[i] as Buffer[])).toString('utf8');
      if (!manifest.sections[name][0].startsWith(`${name}_${sha(json)}_`)) {
        throw new Error(`The saved store is damaged (${name}).`);
      }
      sections.set(name, json);
    });
    return { manifest, text: fromSections(sections) };
  }

  private async retry<T>(work: () => Promise<T>): Promise<T> {
    return retry(work, this.retryDelaysMs);
  }
}

async function retry<T>(work: () => Promise<T>, delaysMs: number[]): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await work();
    } catch (err) {
      if (attempt >= delaysMs.length) throw err;
      await pause(delaysMs[attempt]);
    }
  }
}

async function writeInBatches(backend: CloudBackend, chunks: Map<string, Buffer>, timeoutMs: number): Promise<void> {
  let batch = new Map<string, Buffer>();
  let size = 0;
  const send = async () => {
    if (batch.size > 0) await withTimeout(backend.writeChunks(batch), timeoutMs * 2);
    batch = new Map();
    size = 0;
  };
  for (const [id, data] of chunks) {
    if (size + data.length > COMMIT_BYTES) await send();
    batch.set(id, data);
    size += data.length;
  }
  await send();
}

/**
 * Copies of uploaded files (order artwork, product pictures, 3D models, banners, print profile).
 * Files are still used from disk; after a restart they are fetched again the first time they're needed.
 */
let files: { backend: CloudBackend; root: string } | null = null;

export function configureCloudFiles(backend: CloudBackend | null, root: string): void {
  files = backend ? { backend, root } : null;
}

const fileKey = (root: string, file: string) => `file-${sha(path.relative(root, file).replace(/\\/g, '/'))}`;

/** Copies a file that was just written to disk to the database. The request's answer waits for it. */
export function keepFile(file: string): void {
  if (files) track('files', uploadFile(files, file));
}

async function uploadFile({ backend, root }: NonNullable<typeof files>, file: string): Promise<void> {
  const data = fs.readFileSync(file);
  const key = fileKey(root, file);
  const pieces = split(`${key}_${sha(data)}`, data);
  try {
    await retry(() => writeInBatches(backend, pieces, 10_000), [500]);
    // Last, so that a half-saved file is never mistaken for a complete one.
    const index = Buffer.from(JSON.stringify([...pieces.keys()]));
    await retry(() => withTimeout(backend.writeChunks(new Map([[key, index]])), 10_000), [500]);
  } catch (err) {
    console.error('[store] A file could not be saved:', err instanceof Error ? err.message : err);
    throw err;
  }
}

/** Makes sure the file is on disk, fetching it if needed. False if it exists nowhere. */
export async function fetchFile(file: string, options: { refresh?: boolean } = {}): Promise<boolean> {
  if (!options.refresh && fs.existsSync(file)) return true;
  if (!files) return fs.existsSync(file);
  const { backend, root } = files;
  const [index] = await withTimeout(backend.readChunks([fileKey(root, file)]), 10_000);
  if (!index) return fs.existsSync(file);
  const pieces = await withTimeout(backend.readChunks(JSON.parse(index.toString('utf8')) as string[]), 30_000);
  if (pieces.some((piece) => piece === null)) return fs.existsSync(file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmp, Buffer.concat(pieces as Buffer[]));
  fs.renameSync(tmp, file);
  return true;
}

export function forgetFile(file: string): void {
  if (!files) return;
  const { backend, root } = files;
  const key = fileKey(root, file);
  const remove = async () => {
    const [index] = await backend.readChunks([key]);
    if (index) await backend.deleteChunks([key, ...(JSON.parse(index.toString('utf8')) as string[])]);
  };
  track('files', withTimeout(remove(), 15_000));
}
