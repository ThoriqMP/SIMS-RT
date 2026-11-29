import crypto from 'node:crypto';

const MASTER_KEY_INPUT =
  process.env.DATA_ENCRYPTION_KEY ||
  process.env.JWT_SECRET ||
  'simrt-secret-key-2026-dev-master';

const ENC_PREFIX = 'enc:v1:';

// Derive independent 256-bit keys via HKDF-SHA256 for domain separation
const AES_KEY = Buffer.from(
  crypto.hkdfSync('sha256', MASTER_KEY_INPUT, 'simrt-salt-v1', 'simrt-aes-256-gcm-data', 32)
);

const HMAC_KEY = Buffer.from(
  crypto.hkdfSync('sha256', MASTER_KEY_INPUT, 'simrt-salt-v1', 'simrt-hmac-blind-index', 32)
);

/**
 * Encrypts a UTF-8 string using AES-256-GCM with a random 96-bit IV
 * and optional Additional Authenticated Data (AAD).
 */
export function encryptAES256GCM(plaintext: string, aad?: string): string {
  if (!plaintext) return plaintext;
  if (plaintext.startsWith(ENC_PREFIX)) return plaintext;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', AES_KEY, iv);
  if (aad) {
    cipher.setAAD(Buffer.from(aad, 'utf8'));
  }

  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${ENC_PREFIX}${iv.toString('base64url')}:${authTag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

/**
 * Decrypts an `enc:v1:...` AES-256-GCM payload.
 * Returns legacy plaintext values untouched if not prefixed with `enc:v1:`.
 */
export function decryptAES256GCM(payload: string, aad?: string): string {
  if (!payload || !payload.startsWith(ENC_PREFIX)) {
    return payload;
  }

  const parts = payload.slice(ENC_PREFIX.length).split(':');
  if (parts.length !== 3) {
    throw new Error('Format data terenkripsi tidak valid.');
  }

  const [ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, 'base64url');
  const authTag = Buffer.from(tagB64, 'base64url');
  const ciphertext = Buffer.from(dataB64, 'base64url');

  const decipher = crypto.createDecipheriv('aes-256-gcm', AES_KEY, iv);
  if (aad) {
    decipher.setAAD(Buffer.from(aad, 'utf8'));
  }
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

export function encryptJson<T>(data: T, aad?: string): string {
  return encryptAES256GCM(JSON.stringify(data), aad);
}

export function decryptJson<T>(payload: string, aad?: string): T {
  const raw = decryptAES256GCM(payload, aad);
  return JSON.parse(raw) as T;
}

/**
 * Deterministic HMAC-SHA256 blind index for searching encrypted fields
 * without exposing plaintext values.
 */
export function createBlindIndex(value: string): string {
  return crypto
    .createHmac('sha256', HMAC_KEY)
    .update(value.trim().toLowerCase())
    .digest('hex');
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
