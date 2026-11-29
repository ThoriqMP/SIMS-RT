import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { getDb } from '../db/database';
import { AuthRequest, asyncHandler, requireAuth, requireRoles, signToken } from '../middleware/auth';
import { saveUploadedFile, upload } from '../middleware/upload';
import { AuthUser } from '../types';

const router = Router();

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
    const userRow = await db.get<AuthUser & { password_hash: string; is_active: number }>(
      `SELECT id, warga_id, kk_id, nik, no_wa, nama, password_hash, role, is_active
       FROM users
       WHERE nik = ? OR no_wa = ?`,
      cleanId,
      cleanId
    );

    if (!userRow || !userRow.is_active) {
      res.status(401).json({ error: 'NIK/Nomor WhatsApp atau kata sandi salah.' });
      return;
    }

    const valid = bcrypt.compareSync(password, userRow.password_hash);
    if (!valid) {
      res.status(401).json({ error: 'NIK/Nomor WhatsApp atau kata sandi salah.' });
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
    };

    const token = signToken(authUser);
    res.json({ token, user: authUser });
  })
);

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { nik, no_wa, nama, password } = req.body as {
      nik?: string;
      no_wa?: string;
      nama?: string;
      password?: string;
    };

    if ((!nik && !no_wa) || !nama || !password) {
      res.status(400).json({ error: 'Nama, minimal NIK atau No. WhatsApp, dan kata sandi wajib diisi.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }

    const db = getDb();
    const cleanNik = nik?.trim() || null;
    const cleanWa = no_wa?.trim() || null;

    const dup = await db.get<{ id: number }>(
      'SELECT id FROM users WHERE (nik IS NOT NULL AND nik = ?) OR (no_wa IS NOT NULL AND no_wa = ?)',
      cleanNik || '',
      cleanWa || ''
    );
    if (dup) {
      res.status(409).json({ error: 'NIK atau Nomor WhatsApp sudah terdaftar.' });
      return;
    }

    const matchedWarga = cleanNik
      ? await db.get<{ id: number; kk_id: number; nama_lengkap: string }>(
          'SELECT id, kk_id, nama_lengkap FROM warga WHERE nik = ?',
          cleanNik
        )
      : undefined;

    const passwordHash = bcrypt.hashSync(password, 10);
    const result = await db.run(
      `INSERT INTO users (warga_id, kk_id, nik, no_wa, nama, password_hash, role)
       VALUES (?, ?, ?, ?, ?, ?, 'WARGA')`,
      matchedWarga?.id ?? null,
      matchedWarga?.kk_id ?? null,
      cleanNik,
      cleanWa,
      matchedWarga?.nama_lengkap || nama.trim(),
      passwordHash
    );

    const user = (await db.get<AuthUser>(
      'SELECT id, warga_id, kk_id, nik, no_wa, nama, role FROM users WHERE id = ?',
      result.lastInsertRowid
    )) as AuthUser;

    const token = signToken(user);
    res.status(201).json({
      token,
      user,
      linkedWarga: Boolean(matchedWarga),
    });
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

export default router;
