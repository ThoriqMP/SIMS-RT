import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBlindIndex,
  decryptAES256GCM,
  decryptJson,
  encryptAES256GCM,
  encryptJson,
} from '../src/services/crypto';
import { signToken } from '../src/middleware/auth';
import { validateRequestHeaders } from '../src/middleware/security';

function runHeaderMiddleware(headers: Record<string, string>) {
  let statusCode = 200;
  let body: any = null;
  let calledNext = false;

  const req = { headers } as any;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: any) {
      body = payload;
      return this;
    },
  } as any;

  validateRequestHeaders(req, res, () => {
    calledNext = true;
  });

  return { statusCode, body, calledNext };
}

test('AES-256-GCM encrypts, decrypts, and rejects tampered ciphertext or AAD', () => {
  const secret = '3273010101800001';
  const encrypted = encryptAES256GCM(secret, 'warga-nik');
  assert.ok(encrypted.startsWith('enc:v1:'));
  assert.notEqual(encrypted, secret);
  assert.equal(decryptAES256GCM(encrypted, 'warga-nik'), secret);

  assert.throws(() => decryptAES256GCM(encrypted, 'wrong-aad'));

  const tampered = `${encrypted.slice(0, -2)}AA`;
  assert.throws(() => decryptAES256GCM(tampered, 'warga-nik'));
});

test('JWT embeds encrypted claims so role/nama are not plaintext in token payload', () => {
  const token = signToken({
    id: 1,
    warga_id: 10,
    kk_id: 2,
    nik: '3273010101620001',
    no_wa: '081234567801',
    nama: 'H. Budi Santoso',
    role: 'KETUA_RT',
    foto_url: '',
  });

  const [, payloadB64] = token.split('.');
  const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  assert.equal(decoded.id, 1);
  assert.equal(decoded.role, undefined);
  assert.equal(decoded.nama, undefined);
  assert.ok(typeof decoded.enc === 'string' && decoded.enc.startsWith('enc:v1:'));

  const decrypted = decryptJson<{ role: string; nama: string }>(decoded.enc, 'simrt-jwt-v1');
  assert.equal(decrypted.role, 'KETUA_RT');
  assert.equal(decrypted.nama, 'H. Budi Santoso');
});

test('HMAC-SHA256 blind index is deterministic and case-insensitive', () => {
  assert.equal(createBlindIndex('Budi@Example.com'), createBlindIndex('  budi@example.com '));
  assert.notEqual(createBlindIndex('3273010101620001'), createBlindIndex('3273010101620002'));
});

test('validateRequestHeaders allows known headers and blocks unrecognized or dangerous headers', () => {
  const ok = runHeaderMiddleware({
    host: 'localhost:5173',
    authorization: 'Bearer token123',
    'content-type': 'application/json',
    'x-simrt-client': 'simrt-web-1.1',
    'sec-fetch-site': 'same-origin',
    'x-vercel-id': 'sin1::abc',
  });
  assert.equal(ok.calledNext, true);
  assert.equal(ok.statusCode, 200);

  const unknown = runHeaderMiddleware({
    host: 'localhost:5173',
    'x-unknown-evil': '1',
  });
  assert.equal(unknown.calledNext, false);
  assert.equal(unknown.statusCode, 400);

  const override = runHeaderMiddleware({
    host: 'localhost:5173',
    'x-http-method-override': 'DELETE',
  });
  assert.equal(override.calledNext, false);
  assert.equal(override.statusCode, 400);

  const crlf = runHeaderMiddleware({
    host: 'localhost:5173',
    'user-agent': 'bad\r\nX-Injected: true',
  });
  assert.equal(crlf.calledNext, false);
  assert.equal(crlf.statusCode, 400);

  const oversized = runHeaderMiddleware({
    host: 'localhost:5173',
    'user-agent': 'a'.repeat(9000),
  });
  assert.equal(oversized.calledNext, false);
  assert.equal(oversized.statusCode, 431);
});
