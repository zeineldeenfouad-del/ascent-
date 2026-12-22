import fs from 'fs';
import path from 'path';

/**
 * Safe reading and writing of the JSON store file.
 *
 * - Writes go to a temporary file that is renamed into place, so a crash or full disk
 *   mid-write can never leave a half-written store.
 * - The previous good version is kept next to it as `<file>.bak`.
 * - A damaged store is never treated as an empty one: it is set aside as
 *   `<file>.damaged-<time>` and the backup is used. If there is no usable backup, reading
 *   throws, so nothing can overwrite what is left of the real data.
 */

const RETRYABLE = new Set(['EBUSY', 'EPERM', 'EACCES']);

/** Antivirus and backup tools on Windows briefly lock files, so retry for about half a second. */
function withRetry<T>(action: () => T): T {
  for (let attempt = 1; ; attempt++) {
    try {
      return action();
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code ?? '';
      if (attempt >= 6 || !RETRYABLE.has(code)) throw err;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, attempt * 30);
    }
  }
}

function readText(file: string): string | null {
  try {
    return withRetry(() => fs.readFileSync(file, 'utf8'));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
}

function parseObject<T extends object>(text: string | null): T | null {
  if (text === null) return null;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as T) : null;
  } catch {
    return null;
  }
}

function replaceFile(file: string, text: string): void {
  const tmp = `${file}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeFileSync(fd, text, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  withRetry(() => fs.renameSync(tmp, file));
}

/** Returns the stored data, or null when no store has been saved yet. */
export function readStoreFile<T extends object>(file: string): T | null {
  const text = readText(file);
  const data = parseObject<T>(text);
  if (data) return data;

  const backup = `${file}.bak`;
  const backupText = readText(backup);
  if (text === null && backupText === null) return null;

  const problem = text === null ? 'is missing' : 'is damaged';
  const recovered = parseObject<T>(backupText);
  if (!recovered || backupText === null) {
    throw new Error(
      `The store file ${file} ${problem} and there is no usable backup at ${backup}. ` +
        'Nothing was overwritten. Restore the file from your own backup, then restart.',
    );
  }
  if (text !== null) {
    const aside = `${file}.damaged-${Date.now()}`;
    withRetry(() => fs.copyFileSync(file, aside));
    console.error(`[store] ${file} is damaged. A copy was kept at ${aside}.`);
  }
  replaceFile(file, backupText);
  console.error(
    `[store] ${file} ${problem}; restored the backup from ${backup}. The most recent change may be missing.`,
  );
  return recovered;
}

/** Saves the data, keeping the previous version as the backup. */
export function writeStoreFile(file: string, data: object): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const text = JSON.stringify(data, null, 2);
  if (fs.existsSync(file)) {
    withRetry(() => fs.copyFileSync(file, `${file}.bak`));
  }
  replaceFile(file, text);
}
