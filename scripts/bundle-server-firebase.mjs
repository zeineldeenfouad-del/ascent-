import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const root = process.cwd();
const outDir = path.join(root, 'server', 'vendor');
mkdirSync(outDir, { recursive: true });

const bundles = [
  {
    name: 'firestore-lite',
    code: [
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
  },
  {
    name: 'pdf-lib',
    code: "export { PDFDocument, StandardFonts, rgb } from 'pdf-lib';\n",
  },
  {
    name: 'qrcode',
    code: "import QRCode from 'qrcode';\nexport default QRCode;\n",
  },
  {
    name: 'genai',
    code: "export { GoogleGenAI } from '@google/genai';\n",
  },
];

for (const item of bundles) {
  const entryFile = path.join(root, `.tmp-${item.name}-entry.mjs`);
  const outFile = path.join(outDir, `${item.name}.mjs`);
  writeFileSync(entryFile, item.code, 'utf8');
  try {
    await build({
      entryPoints: [entryFile],
      bundle: true,
      platform: 'node',
      format: 'esm',
      minify: true,
      outfile: outFile,
      target: 'node20',
      // Keep Node built-ins external and allow CJS deps (like qrcode/pngjs) to require() cleanly in ESM
      banner: {
        js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);",
      },
    });
  } finally {
    rmSync(entryFile, { force: true });
  }
}
