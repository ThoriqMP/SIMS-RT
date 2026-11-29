import crypto from 'node:crypto';
import { Request, Response, NextFunction, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { AuthUser, UserRole } from '../types';
import { getDb } from '../db/database';
import { decryptJson, encryptJson } from '../services/crypto';

const JWT_SECRET = process.env.JWT_SECRET || 'simrt-secret-key-2026-dev';
const JWT_INVITE_SECRET = process.env.JWT_INVITE_SECRET || `${JWT_SECRET}:global-invite-v1`;
const JWT_ISSUER = 'sim-rt-api';
const JWT_AUDIENCE = 'sim-rt-client';
const JWT_INVITE_AUDIENCE = 'sim-rt-invite';
const JWT_AAD = 'simrt-jwt-v1';

export interface AuthRequest extends Request {
  user?: AuthUser;
}

export function asyncHandler(
  fn: (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req as AuthRequest, res, next)).catch(next);
  };
}

interface EncryptedJwtClaims {
  id: number;
  role: UserRole;
  kk_id: number | null;
  warga_id: number | null;
  nama: string;
}

export function signToken(user: AuthUser): string {
  const enc = encryptJson<EncryptedJwtClaims>(
    {
      id: user.id,
      role: user.role,
      kk_id: user.kk_id,
      warga_id: user.warga_id,
      nama: user.nama,
    },
    JWT_AAD
  );

  return jwt.sign(
    {
      id: user.id,
      enc,
    },
    JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: '7d',
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      jwtid: crypto.randomUUID(),
    }
  );
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  const queryToken = typeof req.query.token === 'string' ? req.query.token : undefined;
  const rawToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : queryToken;

  if (!rawToken) {
    res.status(401).json({ error: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.' });
    return;
  }

  try {
    const payload = jwt.verify(rawToken, JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }) as { id: number; enc?: string };

    if (!payload.enc) {
      res.status(401).json({ error: 'Format token tidak memenuhi standar keamanan.' });
      return;
    }

    const claims = decryptJson<EncryptedJwtClaims>(payload.enc, JWT_AAD);
    if (claims.id !== payload.id) {
      res.status(401).json({ error: 'Integritas token tidak valid.' });
      return;
    }

    const db = getDb();
    const user = await db.get<AuthUser & { is_active: number; approval_status?: string }>(
      'SELECT id, warga_id, kk_id, nik, no_wa, nama, role, foto_url, is_active, approval_status FROM users WHERE id = ?',
      payload.id
    );

    if (!user || !user.is_active || (user.approval_status && user.approval_status !== 'APPROVED')) {
      res.status(401).json({ error: 'Akun tidak ditemukan, dinonaktifkan, atau belum disetujui.' });
      return;
    }

    req.user = {
      id: user.id,
      warga_id: user.warga_id,
      kk_id: user.kk_id,
      nik: user.nik,
      no_wa: user.no_wa,
      nama: user.nama,
      role: user.role,
      foto_url: user.foto_url || '',
    };
    next();
  } catch {
    res.status(401).json({ error: 'Sesi atau token tidak valid. Silakan login ulang.' });
  }
}

export function requireRoles(...roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Autentikasi diperlukan.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk tindakan ini.' });
      return;
    }
    next();
  };
}

export function isPengurus(role: UserRole): boolean {
  return ['SEKRETARIS', 'KETUA_RT', 'BENDAHARA'].includes(role);
}

export function maskNikOrKk(value: string | null | undefined): string {
  if (!value) return '-';
  if (value.length <= 6) return '******';
  return `${value.slice(0, 4)}********${value.slice(-4)}`;
}

export const INVITE_PURPOSE = 'GLOBAL_WARGA_INVITATION';

export interface InviteJwtPayload {
  jti: string;
  purpose: string;
  iat?: number;
  exp?: number;
}

export function signInviteToken(jti: string, expiresInSeconds: number): string {
  return jwt.sign(
    {
      jti,
      purpose: INVITE_PURPOSE,
    },
    JWT_INVITE_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: expiresInSeconds,
      issuer: JWT_ISSUER,
      audience: JWT_INVITE_AUDIENCE,
    }
  );
}

export function verifyInviteToken(token: string): InviteJwtPayload {
  const decoded = jwt.verify(token, JWT_INVITE_SECRET, {
    algorithms: ['HS256'],
    issuer: JWT_ISSUER,
    audience: JWT_INVITE_AUDIENCE,
  }) as InviteJwtPayload;

  if (!decoded || decoded.purpose !== INVITE_PURPOSE || !decoded.jti) {
    throw new Error('Token undangan tidak valid.');
  }
  return decoded;
}
