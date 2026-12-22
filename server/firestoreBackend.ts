import fs from 'node:fs';
import path from 'node:path';
import { initializeApp } from 'firebase/app';
import {
  Bytes,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  runTransaction,
  setLogLevel,
  writeBatch,
} from 'firebase/firestore/lite';
import { RevisionConflict, type CloudBackend, type StoreManifest } from './cloudStore.ts';

/**
 * Stores the shop's data in the app's own Firestore database, under `server_store/<key>`.
 *
 * AI Studio's free tier doesn't allow giving the server an identity with database access. So the
 * server proves itself with a long secret key that is part of the path: `firestore.rules` only
 * holds the key's hash, and refuses every other path. Never log or send the key anywhere.
 */
export function createFirestoreBackend(key: string, space: 'live' | 'preview'): CloudBackend {
  if (!/^[A-Za-z0-9_-]{40,128}$/.test(key)) {
    throw new Error('STORE_DB_KEY must be 40 to 128 letters, digits, "-" or "_".');
  }
  const configFile = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const { firestoreDatabaseId, ...config } = JSON.parse(fs.readFileSync(configFile, 'utf8')) as {
    firestoreDatabaseId: string;
    projectId: string;
  };
  // The library logs failed requests with their full path, which would put the key in the logs.
  setLogLevel('silent');
  const db = getFirestore(initializeApp(config, 'store-server'), firestoreDatabaseId);
  const emulator = process.env.FIRESTORE_EMULATOR_HOST?.split(':');
  if (emulator) connectFirestoreEmulator(db, emulator[0], Number(emulator[1]));

  const root = `server_store/${key}/${space}`;
  const manifestRef = doc(db, `${root}/manifest`);
  const chunkRef = (id: string) => doc(db, `${root}_data/${id}`);

  /** Database errors can quote the path, and the path holds the key. */
  const guarded = async <T>(work: () => Promise<T>): Promise<T> => {
    try {
      return await work();
    } catch (err) {
      if (err instanceof RevisionConflict) throw err;
      if ((err as { code?: string }).code === 'permission-denied') {
        throw new Error('Firestore refused STORE_DB_KEY. Publish firestore.rules, and check that the key matches the hash in it.');
      }
      const text = err instanceof Error ? err.message : String(err);
      throw new Error(text.replaceAll(key, '[key]'));
    }
  };

  return {
    readManifest: () =>
      guarded(async () => {
        const snap = await getDoc(manifestRef);
        return snap.exists() ? (snap.data() as StoreManifest) : null;
      }),
    readChunks: (ids) =>
      guarded(() =>
        Promise.all(
          ids.map(async (id) => {
            const snap = await getDoc(chunkRef(id));
            return snap.exists() ? Buffer.from((snap.data().data as Bytes).toUint8Array()) : null;
          }),
        ),
      ),
    writeChunks: (chunks) =>
      guarded(async () => {
        const batch = writeBatch(db);
        for (const [id, data] of chunks) batch.set(chunkRef(id), { data: Bytes.fromUint8Array(data) });
        await batch.commit();
      }),
    deleteChunks: (ids) =>
      guarded(async () => {
        const batch = writeBatch(db);
        for (const id of ids) batch.delete(chunkRef(id));
        await batch.commit();
      }),
    commit: (expected, next, chunks, obsolete) =>
      guarded(() =>
        runTransaction(db, async (tx) => {
          const snap = await tx.get(manifestRef);
          const current = snap.exists() ? (snap.data() as StoreManifest).revision : null;
          if (current !== expected) throw new RevisionConflict();
          for (const [id, data] of chunks) tx.set(chunkRef(id), { data: Bytes.fromUint8Array(data) });
          for (const id of obsolete) tx.delete(chunkRef(id));
          tx.set(manifestRef, next);
          // One attempt only: the library's own retries could still save an order after we have
          // given up on it and told the customer that it failed.
        }, { maxAttempts: 1 }),
      ),
  };
}
