import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const root = process.cwd();
const outDir = path.join(root, 'server', 'vendor');
const entryFile = path.join(root, '.tmp-firestore-lite-entry.mjs');
const outFile = path.join(outDir, 'firestore-lite.mjs');

mkdirSync(outDir, { recursive: true });

writeFileSync(
  entryFile,
  [
    "export { initializeApp } from 'firebase/app';",
    'export {',
    '  Bytes,',
    '  connectFirestoreEmulator,',
    '  doc,',
    '  getDoc,',
    '  getFirestore,',
    '  runTransaction,',
    '  setLogLevel,',
    '  writeBatch,',
    "} from 'firebase/firestore/lite';",
    '',
  ].join('\n'),
  'utf8',
);

try {
  await build({
    entryPoints: [entryFile],
    bundle: true,
    platform: 'node',
    format: 'esm',
    minify: true,
    outfile: outFile,
    target: 'node20',
  });
} finally {
  rmSync(entryFile, { force: true });
}
