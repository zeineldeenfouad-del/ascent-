import crypto from 'node:crypto';
import type { AdminLoginEvent, AdminTrustedDevice } from '../src/types/marketplace.ts';

export interface AdminSecurityStoreState {
  totpEnabled: boolean;
  totpSecretBase32?: string;
  pendingTotpSecretBase32?: string;
  requireTrustedDevice: boolean;
  sessionTtlMinutes: number;
  recoveryCodeHashes: string[];
  trustedDevices: AdminTrustedDevice[];
  recentLogins: AdminLoginEvent[];
  ownerPasscodeHash?: string;
  ownerPasscodeSalt?: string;
  ownerPasscodeEmail?: string;
  ownerPasscodeUpdatedAt?: number;
}

export const DEFAULT_ADMIN_SECURITY_STATE: AdminSecurityStoreState = {
  totpEnabled: false,
  requireTrustedDevice: false,
  sessionTtlMinutes: 60,
  recoveryCodeHashes: [],
  trustedDevices: [],
  recentLogins: [],
};

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateBase32Secret(byteLength = 20): string {
  const bytes = crypto.randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(input: string): Buffer {
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function generateTotpCode(secretBase32: string, timestampMs: number = Date.now()): string {
  const counter = Math.floor(timestampMs / 1000 / 30);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuf.writeUInt32BE(counter >>> 0, 4);

  const key = decodeBase32(secretBase32);
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(
  secretBase32: string,
  candidate: string,
  timestampMs: number = Date.now(),
  windowSteps = 1,
): boolean {
  const clean = String(candidate ?? '').replace(/\D/g, '');
  if (clean.length !== 6) return false;
  for (let delta = -windowSteps; delta <= windowSteps; delta++) {
    const expected = generateTotpCode(secretBase32, timestampMs + delta * 30_000);
    if (
      expected.length === clean.length &&
      crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(clean))
    ) {
      return true;
    }
  }
  return false;
}

export function buildTotpOtpauthUri(secretBase32: string, accountEmail: string): string {
  const issuer = encodeURIComponent('Ascent Shop Admin');
  const label = encodeURIComponent(`Ascent Shop Admin:${accountEmail}`);
  return `otpauth://totp/${label}?secret=${secretBase32}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
}

export function hashRecoveryCode(code: string): string {
  const normalized = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(normalized, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyRecoveryCode(code: string, storedHash: string): boolean {
  const normalized = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(normalized, salt, 32);
  const expected = Buffer.from(keyHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function generateRecoveryCodes(count = 6): { plainCodes: string[]; hashes: string[] } {
  const plainCodes: string[] = [];
  const hashes: string[] = [];
  for (let i = 0; i < count; i++) {
    const raw = crypto.randomBytes(4).toString('hex').toUpperCase();
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
    plainCodes.push(formatted);
    hashes.push(hashRecoveryCode(formatted));
  }
  return { plainCodes, hashes };
}

export function sanitizeDeviceId(raw?: string | string[]): string {
  const val = Array.isArray(raw) ? raw[0] : raw;
  const clean = String(val ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return clean || 'dev_browser_default';
}

export function recordAdminLoginAttempt(
  state: AdminSecurityStoreState,
  entry: Omit<AdminLoginEvent, 'id' | 'createdAt'>,
): void {
  const evt: AdminLoginEvent = {
    ...entry,
    id: `alog_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
    createdAt: Date.now(),
  };
  state.recentLogins = [evt, ...state.recentLogins].slice(0, 120);
}

export function hashOwnerPasscode(passcode: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyOwnerPasscode(candidate: string, salt: string, expectedHashHex: string): boolean {
  if (!candidate || !salt || !expectedHashHex) return false;
  try {
    const derived = crypto.scryptSync(candidate, salt, 64);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function verifyEnvPasscode(candidate: string, configuredEnvPasscode: string): boolean {
  if (!candidate || !configuredEnvPasscode) return false;
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(configuredEnvPasscode).digest();
  return crypto.timingSafeEqual(a, b);
}

