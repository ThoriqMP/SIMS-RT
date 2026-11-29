import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { DbClient, getDb, nowDateTimeStr } from '../db/database';
import {
  AuthRequest,
  asyncHandler,
  requireAuth,
  requireRoles,
  signInviteToken,
  signToken,
  verifyInviteToken,
} from '../middleware/auth';
import { createRateLimiter, normalizeWa, sanitizeText } from '../middleware/security';
import { saveUploadedFile, upload } from '../middleware/upload';
import { sendWaNotification } from '../services/waService';
import { ApprovalStatus, AuthUser, UserRole } from '../types';

const router = Router();
const VALID_ROLES: UserRole[] = ['WARGA', 'SEKRETARIS', 'KETUA_RT', 'BENDAHARA', 'RW'];
const ALLOWED_INVITE_HOURS = new Set([1, 6, 24, 72]);
const VALID_STATUS_NIKAH = new Set(['BELUM_KAWIN', 'KAWIN', 'CERAI_HIDUP', 'CERAI_MATI']);

const verifyInviteLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 30,
  keyPrefix: 'invite-verify',
  message: 'Terlalu banyak percobaan verifikasi tautan. Tunggu 1 menit.',
});

const registerInviteLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: 10,
  keyPrefix: 'invite-register',
  message: 'Terlalu banyak percobaan pendaftaran dari IP Anda. Silakan coba lagi nanti.',
});

function isUniqueError(err: any): boolean {
  const msg = String(err?.message || '');
  return msg.includes('UNIQUE') || msg.includes('unique constraint') || err?.code === '23505';
}

async function resolveWargaLink(
  db: DbClient,
  wargaIdInput: unknown,
  nikInput: string | null
): Promise<{ warga_id: number | null; kk_id: number | null }> {
  if (wargaIdInput === null || wargaIdInput === '') {
    if (!nikInput) return { warga_id: null, kk_id: null };
    const matched = await db.get<{ id: number; kk_id: number }>('SELECT id, kk_id FROM warga WHERE nik = ?', nikInput);
    return matched ? { warga_id: matched.id, kk_id: matched.kk_id } : { warga_id: null, kk_id: null };
  }
  const parsed = Number(wargaIdInput);
  if (!Number.isFinite(parsed) || parsed <= 0) return { warga_id: null, kk_id: null };
  const row = await db.get<{ id: number; kk_id: number }>('SELECT id, kk_id FROM warga WHERE id = ?', parsed);
  return row ? { warga_id: row.id, kk_id: row.kk_id } : { warga_id: null, kk_id: null };
}

router.get('/demo-accounts', (_req, res) => {
  res.json({
    accounts: [
      { role: 'KETUA_RT', label: 'Ketua RT', identifier: '081234567801', nama: 'H. Budi Santoso' },
      { role: 'SEKRETARIS', label: 'Sekretaris RT', identifier: '081234567802', nama: 'Rina Marlina' },
      { role: 'BENDAHARA', label: 'Bendahara RT', identifier: '081234567803', nama: 'Ahmad Fauzi' },
      { role: 'WARGA', label: 'Warga (Tetap)', identifier: '081234567804', nama: 'Dedi Kurniawan' },
      { role: 'WARGA', label: 'Warga (Pra-Sejahtera)', identifier: '081234567805', nama: 'Siti Aminah' },
      { role: 'RW', label: 'Pengurus RW', identifier: '081234567809', nama: 'Drs. Hendra Wijaya' },
    ],
  });
});

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { identifier, password } = req.body as { identifier?: string; password?: string };
    if (!identifier || !password) {
      res.status(400).json({ error: 'NIK / Nomor WhatsApp dan kata sandi wajib diisi.' });
      return;
    }

    const cleanId = identifier.trim();
    const db = getDb();
    const userRow = await db.get<
      AuthUser & { password_hash: string; is_active: number; approval_status?: ApprovalStatus; review_note?: string }
    >(
      `SELECT id, warga_id, kk_id, nik, no_wa, nama, password_hash, role, foto_url, is_active, approval_status, review_note
       FROM users
       WHERE nik = ? OR no_wa = ?`,
      cleanId,
      cleanId
    );

    if (!userRow) {
      res.status(401).json({ error: 'NIK/Nomor WhatsApp atau kata sandi salah.' });
      return;
    }

    const valid = bcrypt.compareSync(password, userRow.password_hash);
    if (!valid) {
      res.status(401).json({ error: 'NIK/Nomor WhatsApp atau kata sandi salah.' });
      return;
    }

    if (userRow.approval_status === 'PENDING') {
      res.status(403).json({
        error: 'Akun Anda masih dalam peninjauan pengurus RT. Silakan tunggu persetujuan Ketua RT atau Sekretaris.',
      });
      return;
    }

    if (userRow.approval_status === 'REJECTED') {
      const note = userRow.review_note ? ` Catatan: ${userRow.review_note}` : '';
      res.status(403).json({ error: `Pendaftaran akun Anda ditolak oleh pengurus RT.${note}` });
      return;
    }

    if (!userRow.is_active) {
      res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan oleh pengurus RT.' });
      return;
    }

    const authUser: AuthUser = {
      id: userRow.id,
      warga_id: userRow.warga_id,
      kk_id: userRow.kk_id,
      nik: userRow.nik,
      no_wa: userRow.no_wa,
      nama: userRow.nama,
      role: userRow.role,
      foto_url: userRow.foto_url || '',
      approval_status: userRow.approval_status || 'APPROVED',
    };

    const token = signToken(authUser);
    res.json({ token, user: authUser });
  })
);

interface InviteRecord {
  id: number;
  jti: string;
  short_code: string | null;
  signed_jwt: string | null;
  label: string | null;
  created_by: number;
  max_uses: number | null;
  used_count: number;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
}

function generateShortCode(): string {
  return crypto.randomBytes(6).toString('base64url').slice(0, 8);
}

function getFrontendBaseUrl(req: AuthRequest): string {
  if (process.env.FRONTEND_URL) {
    return process.env.FRONTEND_URL.replace(/\/+$/, '');
  }
  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.startsWith('http')) {
    return origin.replace(/\/+$/, '');
  }
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host') || 'localhost:5173';
  return `${proto}://${host}`;
}

function isInviteUsable(invite: InviteRecord | undefined): { ok: boolean; reason?: string } {
  if (!invite) {
    return { ok: false, reason: 'Tautan undangan tidak ditemukan atau tidak valid.' };
  }
  if (invite.revoked_at) {
    return { ok: false, reason: 'Tautan undangan telah dicabut oleh pengurus RT.' };
  }
  if (new Date(invite.expires_at).getTime() <= Date.now()) {
    return { ok: false, reason: 'Tautan undangan sudah kedaluwarsa.' };
  }
  if (invite.max_uses !== null && invite.used_count >= invite.max_uses) {
    return { ok: false, reason: 'Kuota pendaftaran untuk tautan undangan ini sudah penuh.' };
  }
  return { ok: true };
}

router.post(
  '/invites',
  requireAuth,
  requireRoles('KETUA_RT', 'SEKRETARIS'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { duration_hours, label, max_uses } = req.body as {
      duration_hours?: number;
      label?: string;
      max_uses?: number | null;
    };

    const hours = Number(duration_hours);
    if (!ALLOWED_INVITE_HOURS.has(hours)) {
      res.status(400).json({ error: 'Durasi undangan harus 1, 6, 24, atau 72 jam.' });
      return;
    }

    const cleanLabel = sanitizeText(label, 100) || null;
    let parsedMaxUses: number | null = null;
    if (max_uses !== undefined && max_uses !== null && String(max_uses) !== '') {
      const n = Number(max_uses);
      if (!Number.isInteger(n) || n < 1 || n > 10000) {
        res.status(400).json({ error: 'Batas kuota harus berupa bilangan bulat antara 1 dan 10000.' });
        return;
      }
      parsedMaxUses = n;
    }

    const jti = crypto.randomUUID();
    const shortCode = generateShortCode();
    const expiresAt = new Date(Date.now() + hours * 3600 * 1000).toISOString();
    const token = signInviteToken(jti, hours * 3600);

    const db = getDb();
    const insertRes = await db.run(
      `INSERT INTO registration_invites (jti, short_code, signed_jwt, label, created_by, max_uses, used_count, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
      jti,
      shortCode,
      token,
      cleanLabel,
      req.user!.id,
      parsedMaxUses,
      expiresAt
    );

    const invite = await db.get<InviteRecord>(
      'SELECT * FROM registration_invites WHERE id = ?',
      insertRes.lastInsertRowid
    );
    const url = `${getFrontendBaseUrl(req)}/register-invite?code=${encodeURIComponent(shortCode)}`;

    res.status(201).json({
      invite,
      short_code: shortCode,
      token,
      url,
    });
  })
);

router.get(
  '/invites',
  requireAuth,
  requireRoles('KETUA_RT', 'SEKRETARIS'),
  asyncHandler(async (_req, res) => {
    const db = getDb();
    const items = await db.all(
      `SELECT ri.*, u.nama AS creator_nama
       FROM registration_invites ri
       LEFT JOIN users u ON u.id = ri.created_by
       ORDER BY ri.id DESC
       LIMIT 30`
    );
    res.json({ items });
  })
);

router.post(
  '/invites/:id/revoke',
  requireAuth,
  requireRoles('KETUA_RT', 'SEKRETARIS'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      res.status(400).json({ error: 'ID undangan tidak valid.' });
      return;
    }
    const db = getDb();
    const existing = await db.get<InviteRecord>('SELECT * FROM registration_invites WHERE id = ?', id);
    if (!existing) {
      res.status(404).json({ error: 'Tautan undangan tidak ditemukan.' });
      return;
    }
    if (!existing.revoked_at) {
      await db.run('UPDATE registration_invites SET revoked_at = ? WHERE id = ?', nowDateTimeStr(), id);
    }
    const updated = await db.get<InviteRecord>('SELECT * FROM registration_invites WHERE id = ?', id);
    res.json({ invite: updated, message: 'Tautan undangan berhasil dicabut.' });
  })
);

router.get(
  '/invites/verify',
  verifyInviteLimiter,
  asyncHandler(async (req, res) => {
    const code = typeof req.query.code === 'string' ? req.query.code.trim() : '';
    const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
      if (!code && !token) {
        res.status(401).json({ error: 'Kode atau token undangan tidak ditemukan.' });
        return;
      }

      const db = getDb();
      let invite: InviteRecord | undefined;
      let jwtToVerify = token;

      if (code) {
        invite = await db.get<InviteRecord>('SELECT * FROM registration_invites WHERE short_code = ?', code);
        if (!invite || !invite.signed_jwt) {
          res.status(401).json({ error: 'Kode undangan tidak ditemukan atau tidak valid.' });
          return;
        }
        jwtToVerify = invite.signed_jwt;
      }

      let decoded;
      try {
        decoded = verifyInviteToken(jwtToVerify);
      } catch {
        res.status(401).json({ error: 'Token undangan tidak valid atau telah dimanipulasi.' });
        return;
      }

      if (!invite) {
        invite = await db.get<InviteRecord>('SELECT * FROM registration_invites WHERE jti = ?', decoded.jti);
      }
      const check = isInviteUsable(invite);
      if (!check.ok || !invite) {
        res.status(401).json({ error: check.reason || 'Tautan undangan tidak berlaku.' });
        return;
      }

      res.json({
        valid: true,
        expires_at: invite.expires_at,
        label: invite.label,
        remaining_uses: invite.max_uses !== null ? Math.max(0, invite.max_uses - invite.used_count) : null,
      });
    })
);

router.post(
  '/register-invite',
  registerInviteLimiter,
  asyncHandler(async (req, res) => {
    const body = req.body as {
      code?: string;
      token?: string;
      nama_lengkap?: string;
      nik?: string;
      no_wa?: string;
      tanggal_lahir?: string;
      jenis_kelamin?: string;
      pekerjaan?: string;
      status_nikah?: string;
      password?: string;
    };

    const code = typeof body.code === 'string' ? body.code.trim() : '';
    const token = typeof body.token === 'string' ? body.token.trim() : '';
      if (!code && !token) {
        res.status(401).json({ error: 'Kode atau token undangan wajib disertakan.' });
        return;
      }

        const db = getDb();
        let preDecodedJti = '';
        if (token) {
          try {
            preDecodedJti = verifyInviteToken(token).jti;
          } catch {
            res.status(401).json({ error: 'Token undangan tidak valid atau telah kedaluwarsa.' });
            return;
          }
        }

        const namaLengkap = sanitizeText(body.nama_lengkap, 120);
        const cleanNik = typeof body.nik === 'string' ? body.nik.replace(/\D/g, '') : '';
        const cleanWa = normalizeWa(body.no_wa);
        const tanggalLahir = sanitizeText(body.tanggal_lahir, 20);
        const jenisKelamin = typeof body.jenis_kelamin === 'string' ? body.jenis_kelamin.trim().toUpperCase() : '';
        const pekerjaan = sanitizeText(body.pekerjaan, 100);
        const statusNikah = typeof body.status_nikah === 'string' ? body.status_nikah.trim().toUpperCase() : '';
        const password = typeof body.password === 'string' ? body.password : '';

        if (!namaLengkap || namaLengkap.length < 3) {
          res.status(400).json({ error: 'Nama lengkap minimal 3 karakter.' });
          return;
        }
        if (!/^\d{16}$/.test(cleanNik)) {
          res.status(400).json({ error: 'NIK harus terdiri dari 16 digit angka.' });
          return;
        }
        if (!/^08\d{8,13}$/.test(cleanWa)) {
          res.status(400).json({ error: 'Nomor WhatsApp harus diawali 08 dan terdiri dari 10-15 digit.' });
          return;
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggalLahir) || Number.isNaN(Date.parse(tanggalLahir))) {
          res.status(400).json({ error: 'Tanggal lahir tidak valid (format YYYY-MM-DD).' });
          return;
        }
        if (new Date(tanggalLahir).getTime() > Date.now()) {
          res.status(400).json({ error: 'Tanggal lahir tidak boleh di masa depan.' });
          return;
        }
        if (jenisKelamin !== 'L' && jenisKelamin !== 'P') {
          res.status(400).json({ error: 'Jenis kelamin harus L atau P.' });
          return;
        }
        if (!pekerjaan) {
          res.status(400).json({ error: 'Pekerjaan wajib diisi.' });
          return;
        }
        if (!VALID_STATUS_NIKAH.has(statusNikah)) {
          res.status(400).json({ error: 'Status pernikahan tidak valid.' });
          return;
        }
        if (password.length < 6) {
          res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
          return;
        }

        const passwordHash = bcrypt.hashSync(password, 10);

        try {
          const createdUser = await db.transaction(async (tx) => {
            const invite = code
              ? await tx.get<InviteRecord>('SELECT * FROM registration_invites WHERE short_code = ?', code)
              : await tx.get<InviteRecord>('SELECT * FROM registration_invites WHERE jti = ?', preDecodedJti);

            if (invite?.signed_jwt) {
              try {
                verifyInviteToken(invite.signed_jwt);
              } catch {
                const err: any = new Error('Token undangan tidak valid atau telah kedaluwarsa.');
                err.status = 401;
                throw err;
              }
            }

            const check = isInviteUsable(invite);
            if (!check.ok || !invite) {
              const err: any = new Error(check.reason || 'Tautan undangan tidak berlaku.');
              err.status = 401;
              throw err;
            }

            const dupWarga = await tx.get<{ id: number }>('SELECT id FROM warga WHERE nik = ?', cleanNik);
            if (dupWarga) {
              const err: any = new Error('NIK sudah terdaftar pada data kependudukan warga.');
              err.status = 409;
              throw err;
            }

            const dupUser = await tx.get<{ id: number }>(
              'SELECT id FROM users WHERE nik = ? OR no_wa = ?',
              cleanNik,
              cleanWa
            );
            if (dupUser) {
              const err: any = new Error('NIK atau Nomor WhatsApp sudah terdaftar sebagai akun pengguna.');
              err.status = 409;
              throw err;
            }

            const wargaRes = await tx.run(
              `INSERT INTO warga (kk_id, nik, nama_lengkap, tanggal_lahir, jenis_kelamin, tempat_lahir, pekerjaan, status_nikah, hubungan_keluarga, no_wa)
           VALUES (NULL, ?, ?, ?, ?, '', ?, ?, 'Kepala Keluarga', ?)`,
              cleanNik,
              namaLengkap,
              tanggalLahir,
              jenisKelamin,
              pekerjaan,
              statusNikah,
              cleanWa
            );
            const newWargaId = wargaRes.lastInsertRowid;

            const userRes = await tx.run(
              `INSERT INTO users (warga_id, kk_id, nik, no_wa, nama, password_hash, role, is_active, approval_status)
           VALUES (?, NULL, ?, ?, ?, ?, 'WARGA', 1, 'APPROVED')`,
              newWargaId,
              cleanNik,
              cleanWa,
              namaLengkap,
              passwordHash
            );

            const updateRes = await tx.run(
              `UPDATE registration_invites
           SET used_count = used_count + 1
           WHERE id = ? AND revoked_at IS NULL AND (max_uses IS NULL OR used_count < max_uses)`,
              invite.id
            );
            if (updateRes.changes === 0) {
              const err: any = new Error('Kuota atau masa berlaku tautan undangan telah berakhir.');
              err.status = 401;
              throw err;
            }

            return tx.get<AuthUser>(
              'SELECT id, warga_id, kk_id, nik, no_wa, nama, role, approval_status FROM users WHERE id = ?',
              userRes.lastInsertRowid
            );
          });

          res.status(201).json({
            message: 'Pendaftaran berhasil! Akun warga Anda telah aktif dan siap digunakan untuk masuk.',
            user: createdUser,
          });
        } catch (err: any) {
          if (isUniqueError(err)) {
            res.status(409).json({ error: 'NIK atau Nomor WhatsApp sudah terdaftar.' });
            return;
          }
          if (err?.status) {
            res.status(err.status).json({ error: err.message });
            return;
          }
          throw err;
        }
      })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.user!;
    const warga = user.warga_id ? await db.get('SELECT * FROM warga WHERE id = ?', user.warga_id) : null;
    const kk = user.kk_id ? await db.get('SELECT * FROM kartu_keluarga WHERE id = ?', user.kk_id) : null;
    const settings = await db.get('SELECT * FROM rt_settings WHERE id = 1');
    res.json({ user, warga, kk, settings });
  })
);

router.get(
  '/settings',
  requireAuth,
  asyncHandler(async (_req, res) => {
    const db = getDb();
    const settings = await db.get('SELECT * FROM rt_settings WHERE id = 1');
    res.json({ settings });
  })
);

router.put(
  '/settings',
  requireAuth,
  requireRoles('KETUA_RT', 'SEKRETARIS', 'BENDAHARA'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const body = req.body as Record<string, any>;
    await db.run(
      `UPDATE rt_settings SET
         nama_rt = COALESCE(?, nama_rt),
         rt_nomor = COALESCE(?, rt_nomor),
         rw_nomor = COALESCE(?, rw_nomor),
         kelurahan = COALESCE(?, kelurahan),
         kecamatan = COALESCE(?, kecamatan),
         kota = COALESCE(?, kota),
         alamat_sekretariat = COALESCE(?, alamat_sekretariat),
         ketua_nama = COALESCE(?, ketua_nama),
         sekretaris_nama = COALESCE(?, sekretaris_nama),
         bendahara_nama = COALESCE(?, bendahara_nama),
         periode_jabatan = COALESCE(?, periode_jabatan),
         iuran_kas_rt = COALESCE(?, iuran_kas_rt),
         iuran_sampah = COALESCE(?, iuran_sampah),
         iuran_keamanan = COALESCE(?, iuran_keamanan),
         wa_webhook_url = COALESCE(?, wa_webhook_url)
       WHERE id = 1`,
      body.nama_rt ?? null,
      body.rt_nomor ?? null,
      body.rw_nomor ?? null,
      body.kelurahan ?? null,
      body.kecamatan ?? null,
      body.kota ?? null,
      body.alamat_sekretariat ?? null,
      body.ketua_nama ?? null,
      body.sekretaris_nama ?? null,
      body.bendahara_nama ?? null,
      body.periode_jabatan ?? null,
      body.iuran_kas_rt !== undefined ? Number(body.iuran_kas_rt) : null,
      body.iuran_sampah !== undefined ? Number(body.iuran_sampah) : null,
      body.iuran_keamanan !== undefined ? Number(body.iuran_keamanan) : null,
      body.wa_webhook_url ?? null
    );
    const settings = await db.get('SELECT * FROM rt_settings WHERE id = 1');
    res.json({ settings });
  })
);

router.post(
  '/settings/pengurus-foto',
  requireAuth,
  requireRoles('KETUA_RT', 'SEKRETARIS'),
  upload.single('foto'),
  asyncHandler(async (req, res) => {
    const { jabatan } = req.body as { jabatan?: string };
    if (!req.file) {
      res.status(400).json({ error: 'File foto pengurus wajib diunggah.' });
      return;
    }
    const column =
      jabatan === 'ketua'
        ? 'ketua_foto_url'
        : jabatan === 'sekretaris'
          ? 'sekretaris_foto_url'
          : jabatan === 'bendahara'
            ? 'bendahara_foto_url'
            : null;

    if (!column) {
      res.status(400).json({ error: 'Jabatan harus salah satu dari: ketua, sekretaris, atau bendahara.' });
      return;
    }

    const fotoUrl = await saveUploadedFile(req.file);
    const db = getDb();
    await db.run(`UPDATE rt_settings SET ${column} = ? WHERE id = 1`, fotoUrl);
    const settings = await db.get('SELECT * FROM rt_settings WHERE id = 1');
    res.json({ fotoUrl, settings });
  })
);

// Self-service Ubah Data Diri & Kata Sandi
router.put(
  '/profile',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const db = getDb();
    const userId = req.user!.id;
    const {
      nama,
      nik,
      no_wa,
      current_password,
      new_password,
      jenis_kelamin,
      tempat_lahir,
      tanggal_lahir,
      agama,
      pekerjaan,
    } = req.body as Record<string, string | undefined>;

    const existing = await db.get<AuthUser & { password_hash: string }>(
      'SELECT id, warga_id, kk_id, nik, no_wa, nama, role, password_hash FROM users WHERE id = ?',
      userId
    );
    if (!existing) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }

    const nextNama = nama !== undefined ? nama.trim() : existing.nama;
    const nextNik = nik !== undefined ? nik.trim() || null : existing.nik;
    const nextWa = no_wa !== undefined ? no_wa.trim() || null : existing.no_wa;

    if (!nextNama) {
      res.status(400).json({ error: 'Nama lengkap wajib diisi.' });
      return;
    }
    if (!nextNik && !nextWa) {
      res.status(400).json({ error: 'Minimal NIK atau Nomor WhatsApp harus terisi untuk login.' });
      return;
    }

    let nextPasswordHash = existing.password_hash;
    if (new_password && new_password.trim()) {
      if (!current_password || !bcrypt.compareSync(current_password, existing.password_hash)) {
        res.status(400).json({ error: 'Kata sandi saat ini tidak sesuai.' });
        return;
      }
      if (new_password.trim().length < 6) {
        res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
        return;
      }
      nextPasswordHash = bcrypt.hashSync(new_password.trim(), 10);
    }

    try {
      await db.run(
        'UPDATE users SET nama = ?, nik = ?, no_wa = ?, password_hash = ? WHERE id = ?',
        nextNama,
        nextNik,
        nextWa,
        nextPasswordHash,
        userId
      );

      if (existing.warga_id) {
        await db.run(
          `UPDATE warga SET
             nama_lengkap = ?,
             nik = COALESCE(?, nik),
             no_wa = ?,
             jenis_kelamin = COALESCE(?, jenis_kelamin),
             tempat_lahir = COALESCE(?, tempat_lahir),
             tanggal_lahir = COALESCE(?, tanggal_lahir),
             agama = COALESCE(?, agama),
             pekerjaan = COALESCE(?, pekerjaan),
             updated_at = ?
           WHERE id = ?`,
          nextNama,
          nextNik,
          nextWa || '',
          jenis_kelamin === 'L' || jenis_kelamin === 'P' ? jenis_kelamin : null,
          tempat_lahir?.trim() || null,
          tanggal_lahir?.trim() || null,
          agama?.trim() || null,
          pekerjaan?.trim() || null,
          nowDateTimeStr(),
          existing.warga_id
        );
      }
    } catch (err: any) {
      if (isUniqueError(err)) {
        res.status(409).json({ error: 'NIK atau Nomor WhatsApp sudah digunakan oleh pengguna lain.' });
        return;
      }
      throw err;
    }

    const updatedUser = await db.get<AuthUser>(
      'SELECT id, warga_id, kk_id, nik, no_wa, nama, role, foto_url, approval_status FROM users WHERE id = ?',
      userId
    );
    const warga = updatedUser?.warga_id ? await db.get('SELECT * FROM warga WHERE id = ?', updatedUser.warga_id) : null;
    const kk = updatedUser?.kk_id ? await db.get('SELECT * FROM kartu_keluarga WHERE id = ?', updatedUser.kk_id) : null;

    res.json({ user: updatedUser, warga, kk, message: 'Data diri berhasil diperbarui.' });
  })
);

// Unggah / Ubah Foto Profil Pengguna
router.post(
  '/profile/foto',
  requireAuth,
  upload.single('foto'),
  asyncHandler(async (req: AuthRequest, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'File foto profil wajib dipilih.' });
      return;
    }

    const fotoUrl = await saveUploadedFile(req.file);
    const db = getDb();
    const userId = req.user!.id;

    await db.run('UPDATE users SET foto_url = ? WHERE id = ?', fotoUrl, userId);

    // Sinkronkan juga ke foto struktur pengurus jika akun ini Ketua/Sekretaris/Bendahara
    const rolePhotoCol =
      req.user!.role === 'KETUA_RT'
        ? 'ketua_foto_url'
        : req.user!.role === 'SEKRETARIS'
          ? 'sekretaris_foto_url'
          : req.user!.role === 'BENDAHARA'
            ? 'bendahara_foto_url'
            : null;
    if (rolePhotoCol) {
      await db.run(`UPDATE rt_settings SET ${rolePhotoCol} = ? WHERE id = 1`, fotoUrl);
    }

    const updatedUser = await db.get<AuthUser>(
      'SELECT id, warga_id, kk_id, nik, no_wa, nama, role, foto_url, approval_status FROM users WHERE id = ?',
      userId
    );
    const settings = await db.get('SELECT * FROM rt_settings WHERE id = 1');

    res.json({ fotoUrl, user: updatedUser, settings, message: 'Foto profil berhasil diperbarui.' });
  })
);

// Self-service Kelola Data KK & Anggota Keluarga milik sendiri
router.put(
  '/keluarga',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const kkId = req.user!.kk_id;
    if (!kkId) {
      res.status(400).json({ error: 'Akun Anda belum tertaut ke data Kartu Keluarga.' });
      return;
    }

    const { kepala_keluarga, alamat, status_hunian } = req.body as {
      kepala_keluarga?: string;
      alamat?: string;
      status_hunian?: string;
    };
    const validHunian = ['Tetap', 'Kontrak', 'Kost'].includes(String(status_hunian)) ? status_hunian : null;

    const db = getDb();
    await db.run(
      `UPDATE kartu_keluarga SET
         kepala_keluarga = COALESCE(?, kepala_keluarga),
         alamat = COALESCE(?, alamat),
         status_hunian = COALESCE(?, status_hunian),
         updated_at = ?
       WHERE id = ?`,
      kepala_keluarga?.trim() || null,
      alamat?.trim() || null,
      validHunian,
      nowDateTimeStr(),
      kkId
    );

    const kk = await db.get('SELECT * FROM kartu_keluarga WHERE id = ?', kkId);
    res.json({ kk, message: 'Data Kartu Keluarga berhasil diperbarui.' });
  })
);

router.post(
  '/keluarga/anggota',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const kkId = req.user!.kk_id;
    if (!kkId) {
      res.status(400).json({ error: 'Akun Anda belum tertaut ke data Kartu Keluarga.' });
      return;
    }

    const {
      nik,
      nama_lengkap,
      jenis_kelamin,
      tempat_lahir,
      tanggal_lahir,
      agama,
      pekerjaan,
      hubungan_keluarga,
      no_wa,
    } = req.body as Record<string, string | undefined>;

    if (!nik?.trim() || !nama_lengkap?.trim() || !tempat_lahir?.trim() || !tanggal_lahir?.trim()) {
      res.status(400).json({ error: 'NIK, Nama Lengkap, Tempat Lahir, dan Tanggal Lahir wajib diisi.' });
      return;
    }

    const db = getDb();
    try {
      const result = await db.run(
        `INSERT INTO warga (kk_id, nik, nama_lengkap, jenis_kelamin, tempat_lahir, tanggal_lahir, agama, pekerjaan, hubungan_keluarga, no_wa)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        kkId,
        nik.trim(),
        nama_lengkap.trim(),
        jenis_kelamin === 'P' ? 'P' : 'L',
        tempat_lahir.trim(),
        tanggal_lahir.trim(),
        agama?.trim() || 'Islam',
        pekerjaan?.trim() || 'Belum Bekerja',
        hubungan_keluarga?.trim() || 'Anggota Keluarga',
        no_wa?.trim() || ''
      );
      const item = await db.get('SELECT * FROM warga WHERE id = ?', result.lastInsertRowid);
      res.status(201).json({ item, message: 'Anggota keluarga berhasil ditambahkan.' });
    } catch (err: any) {
      if (isUniqueError(err)) {
        res.status(409).json({ error: 'NIK sudah terdaftar di sistem.' });
        return;
      }
      throw err;
    }
  })
);

router.put(
  '/keluarga/anggota/:id',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const kkId = req.user!.kk_id;
    if (!kkId) {
      res.status(400).json({ error: 'Akun Anda belum tertaut ke data Kartu Keluarga.' });
      return;
    }

    const anggotaId = Number(req.params.id);
    const db = getDb();
    const existing = await db.get<{ id: number; kk_id: number }>('SELECT id, kk_id FROM warga WHERE id = ?', anggotaId);
    if (!existing || existing.kk_id !== kkId) {
      res.status(404).json({ error: 'Anggota keluarga tidak ditemukan pada KK Anda.' });
      return;
    }

    const {
      nama_lengkap,
      jenis_kelamin,
      tempat_lahir,
      tanggal_lahir,
      agama,
      pekerjaan,
      hubungan_keluarga,
      no_wa,
    } = req.body as Record<string, string | undefined>;

    await db.run(
      `UPDATE warga SET
         nama_lengkap = COALESCE(?, nama_lengkap),
         jenis_kelamin = COALESCE(?, jenis_kelamin),
         tempat_lahir = COALESCE(?, tempat_lahir),
         tanggal_lahir = COALESCE(?, tanggal_lahir),
         agama = COALESCE(?, agama),
         pekerjaan = COALESCE(?, pekerjaan),
         hubungan_keluarga = COALESCE(?, hubungan_keluarga),
         no_wa = COALESCE(?, no_wa),
         updated_at = ?
       WHERE id = ?`,
      nama_lengkap?.trim() || null,
      jenis_kelamin === 'L' || jenis_kelamin === 'P' ? jenis_kelamin : null,
      tempat_lahir?.trim() || null,
      tanggal_lahir?.trim() || null,
      agama?.trim() || null,
      pekerjaan?.trim() || null,
      hubungan_keluarga?.trim() || null,
      no_wa !== undefined ? no_wa.trim() : null,
      nowDateTimeStr(),
      anggotaId
    );

    if (req.user!.warga_id === anggotaId && nama_lengkap?.trim()) {
      await db.run('UPDATE users SET nama = ? WHERE id = ?', nama_lengkap.trim(), req.user!.id);
    }

    const item = await db.get('SELECT * FROM warga WHERE id = ?', anggotaId);
    res.json({ item, message: 'Data anggota keluarga berhasil diperbarui.' });
  })
);

// Manajemen Pengguna & Review Pendaftaran Warga Baru (KETUA_RT & SEKRETARIS)
router.get(
  '/users',
  requireAuth,
  requireRoles('KETUA_RT', 'SEKRETARIS'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const { status, role, search } = req.query as Record<string, string | undefined>;

    let sql = `
      SELECT u.id, u.warga_id, u.kk_id, u.nik, u.no_wa, u.nama, u.role, u.is_active,
             u.approval_status, u.review_note, u.reviewed_by, u.reviewed_at, u.created_at,
             w.nama_lengkap as warga_nama, w.nik as warga_nik,
             kk.no_kk, kk.kepala_keluarga, kk.alamat
      FROM users u
      LEFT JOIN warga w ON u.warga_id = w.id
      LEFT JOIN kartu_keluarga kk ON u.kk_id = kk.id
      WHERE 1=1
    `;
    const params: Array<string | number> = [];

    if (status === 'PENDING' || status === 'APPROVED' || status === 'REJECTED') {
      sql += ' AND u.approval_status = ?';
      params.push(status);
    } else if (status === 'INACTIVE') {
      sql += ' AND u.is_active = 0';
    }

    if (role && VALID_ROLES.includes(role as UserRole)) {
      sql += ' AND u.role = ?';
      params.push(role);
    }

    if (search?.trim()) {
      const like = `%${search.trim()}%`;
      sql += ' AND (u.nama LIKE ? OR COALESCE(u.nik, \'\') LIKE ? OR COALESCE(u.no_wa, \'\') LIKE ?)';
      params.push(like, like, like);
    }

    sql += ` ORDER BY CASE WHEN u.approval_status = 'PENDING' THEN 0 WHEN u.is_active = 1 THEN 1 ELSE 2 END, u.id DESC`;
    const items = await db.all(sql, ...params);
    const pendingRow = await db.get<{ cnt: number }>(
      "SELECT COUNT(*) as cnt FROM users WHERE approval_status = 'PENDING'"
    );

    res.json({ items, pendingCount: Number(pendingRow?.cnt || 0) });
  })
);

router.post(
  '/users',
  requireAuth,
  requireRoles('KETUA_RT', 'SEKRETARIS'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { nama, nik, no_wa, password, role, warga_id } = req.body as Record<string, any>;
    const cleanNik = nik ? String(nik).trim() || null : null;
    const cleanWa = no_wa ? String(no_wa).trim() || null : null;
    const cleanRole: UserRole = VALID_ROLES.includes(role) ? role : 'WARGA';

    if (!nama || !String(nama).trim() || (!cleanNik && !cleanWa) || !password || String(password).length < 6) {
      res.status(400).json({ error: 'Nama, minimal NIK/No. WhatsApp, dan kata sandi (min. 6 karakter) wajib diisi.' });
      return;
    }

    const db = getDb();
    const linked = await resolveWargaLink(db, warga_id ?? null, cleanNik);
    const passwordHash = bcrypt.hashSync(String(password), 10);

    try {
      const result = await db.run(
        `INSERT INTO users (warga_id, kk_id, nik, no_wa, nama, password_hash, role, is_active, approval_status, reviewed_by, reviewed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'APPROVED', ?, ?)`,
        linked.warga_id,
        linked.kk_id,
        cleanNik,
        cleanWa,
        String(nama).trim(),
        passwordHash,
        cleanRole,
        req.user!.id,
        nowDateTimeStr()
      );
      const user = await db.get(
        'SELECT id, warga_id, kk_id, nik, no_wa, nama, role, is_active, approval_status, created_at FROM users WHERE id = ?',
        result.lastInsertRowid
      );
      res.status(201).json({ user });
    } catch (err: any) {
      if (isUniqueError(err)) {
        res.status(409).json({ error: 'NIK atau Nomor WhatsApp sudah digunakan oleh akun lain.' });
        return;
      }
      throw err;
    }
  })
);

router.patch(
  '/users/:id/review',
  requireAuth,
  requireRoles('KETUA_RT', 'SEKRETARIS'),
  asyncHandler(async (req: AuthRequest, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const { action, role, warga_id, review_note } = req.body as {
      action?: 'approve' | 'reject';
      role?: UserRole;
      warga_id?: number | null;
      review_note?: string;
    };

    if (action !== 'approve' && action !== 'reject') {
      res.status(400).json({ error: 'Aksi review harus approve atau reject.' });
      return;
    }

    const target = await db.get<{
      id: number;
      nama: string;
      nik: string | null;
      no_wa: string | null;
      role: UserRole;
      warga_id: number | null;
      kk_id: number | null;
    }>('SELECT id, nama, nik, no_wa, role, warga_id, kk_id FROM users WHERE id = ?', id);

    if (!target) {
      res.status(404).json({ error: 'Akun pengguna tidak ditemukan.' });
      return;
    }

    const now = nowDateTimeStr();
    if (action === 'approve') {
      const nextRole = role && VALID_ROLES.includes(role) ? role : target.role;
      const resolved =
        warga_id !== undefined
          ? await resolveWargaLink(db, warga_id, target.nik)
          : target.warga_id
            ? { warga_id: target.warga_id, kk_id: target.kk_id }
            : await resolveWargaLink(db, null, target.nik);

      await db.run(
        `UPDATE users
         SET approval_status = 'APPROVED', is_active = 1, role = ?, warga_id = ?, kk_id = ?,
             review_note = ?, reviewed_by = ?, reviewed_at = ?
         WHERE id = ?`,
        nextRole,
        resolved.warga_id,
        resolved.kk_id,
        (review_note || '').trim(),
        req.user!.id,
        now,
        id
      );

      await sendWaNotification(
        target.no_wa || '-',
        target.nama,
        'AKUN_DISETUJUI',
        `Halo ${target.nama}, pendaftaran akun SIM-RT Anda telah disetujui oleh Pengurus RT. Silakan masuk menggunakan NIK/No. WhatsApp Anda.`
      );
    } else {
      await db.run(
        `UPDATE users
         SET approval_status = 'REJECTED', is_active = 0, review_note = ?, reviewed_by = ?, reviewed_at = ?
         WHERE id = ?`,
        (review_note || '').trim(),
        req.user!.id,
        now,
        id
      );

      await sendWaNotification(
        target.no_wa || '-',
        target.nama,
        'AKUN_DITOLAK',
        `Halo ${target.nama}, mohon maaf pendaftaran akun SIM-RT Anda belum dapat disetujui.${review_note ? ` Alasan: ${review_note}` : ''}`
      );
    }

    const updated = await db.get(
      'SELECT id, warga_id, kk_id, nik, no_wa, nama, role, is_active, approval_status, review_note, reviewed_at FROM users WHERE id = ?',
      id
    );
    res.json({ user: updated });
  })
);

router.put(
  '/users/:id',
  requireAuth,
  requireRoles('KETUA_RT', 'SEKRETARIS'),
  asyncHandler(async (req: AuthRequest, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const { nama, nik, no_wa, role, is_active, warga_id, reset_password } = req.body as Record<string, any>;

    const target = await db.get<{
      id: number;
      nama: string;
      nik: string | null;
      no_wa: string | null;
      role: UserRole;
      is_active: number;
      warga_id: number | null;
      kk_id: number | null;
      password_hash: string;
    }>('SELECT * FROM users WHERE id = ?', id);

    if (!target) {
      res.status(404).json({ error: 'Akun pengguna tidak ditemukan.' });
      return;
    }

    const nextRole = role && VALID_ROLES.includes(role) ? role : target.role;
    const nextActive = is_active !== undefined ? (is_active ? 1 : 0) : target.is_active;

    if (id === req.user!.id) {
      if (!nextActive) {
        res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' });
        return;
      }
      if (!['KETUA_RT', 'SEKRETARIS'].includes(nextRole)) {
        res.status(400).json({ error: 'Anda tidak dapat menurunkan role pengelola akun Anda sendiri.' });
        return;
      }
    }

    const nextNama = nama !== undefined ? String(nama).trim() : target.nama;
    const nextNik = nik !== undefined ? String(nik).trim() || null : target.nik;
    const nextWa = no_wa !== undefined ? String(no_wa).trim() || null : target.no_wa;
    if (!nextNama || (!nextNik && !nextWa)) {
      res.status(400).json({ error: 'Nama serta minimal NIK atau Nomor WhatsApp wajib terisi.' });
      return;
    }

    let nextHash = target.password_hash;
    if (reset_password && String(reset_password).trim()) {
      if (String(reset_password).trim().length < 6) {
        res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
        return;
      }
      nextHash = bcrypt.hashSync(String(reset_password).trim(), 10);
    }

    const resolved =
      warga_id !== undefined
        ? await resolveWargaLink(db, warga_id, nextNik)
        : { warga_id: target.warga_id, kk_id: target.kk_id };

    try {
      await db.run(
        `UPDATE users
         SET nama = ?, nik = ?, no_wa = ?, role = ?, is_active = ?, warga_id = ?, kk_id = ?, password_hash = ?
         WHERE id = ?`,
        nextNama,
        nextNik,
        nextWa,
        nextRole,
        nextActive,
        resolved.warga_id,
        resolved.kk_id,
        nextHash,
        id
      );
    } catch (err: any) {
      if (isUniqueError(err)) {
        res.status(409).json({ error: 'NIK atau Nomor WhatsApp sudah dipakai oleh akun lain.' });
        return;
      }
      throw err;
    }

    const updated = await db.get(
      'SELECT id, warga_id, kk_id, nik, no_wa, nama, role, is_active, approval_status, review_note FROM users WHERE id = ?',
      id
    );
    res.json({ user: updated });
  })
);

export default router;
