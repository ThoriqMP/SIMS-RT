import { Router } from 'express';
import { getDb } from '../db/database';
import { AuthRequest, requireAuth, requireRoles } from '../middleware/auth';
import { upload } from '../middleware/upload';
import { broadcastEmergencyToPengurus } from '../services/waService';

const router = Router();

// FR-5.1 Daftar pengaduan & laporan darurat
router.get('/', requireAuth, (req: AuthRequest, res) => {
  const db = getDb();
  const { status, kategori, is_darurat } = req.query as Record<string, string | undefined>;

  let sql = `
    SELECT p.*, u.nama as ditangani_oleh
    FROM pengaduan p
    LEFT JOIN users u ON p.handled_by = u.id
    WHERE 1=1
  `;
  const params: Array<string | number> = [];

  if (status) {
    sql += ' AND p.status = ?';
    params.push(status);
  }
  if (kategori) {
    sql += ' AND p.kategori = ?';
    params.push(kategori);
  }
  if (is_darurat === '1' || is_darurat === 'true') {
    sql += ' AND p.is_darurat = 1';
  }

  sql += ' ORDER BY p.is_darurat DESC, p.id DESC';
  const items = db.prepare(sql).all(...params);
  res.json({ items });
});

// FR-5.2 Peringatan darurat aktif untuk pengurus & dasbor
router.get('/darurat-aktif', requireAuth, (_req, res) => {
  const db = getDb();
  const alerts = db
    .prepare(
      `SELECT id, nama_pelapor, kategori, judul, deskripsi, lokasi, status, created_at
       FROM pengaduan
       WHERE is_darurat = 1 AND status != 'Selesai'
       ORDER BY id DESC`
    )
    .all();
  res.json({ alerts });
});

// FR-5.1 & FR-5.2 Kirim pengaduan atau Panic Button
router.post('/', requireAuth, upload.single('foto'), async (req: AuthRequest, res) => {
  const { kategori, judul, deskripsi, lokasi, is_darurat } = req.body;
  const daruratFlag = is_darurat === true || is_darurat === 'true' || is_darurat === '1' || is_darurat === 1 ? 1 : 0;

  if (!judul || !deskripsi || !lokasi) {
    res.status(400).json({ error: 'Judul, deskripsi, dan lokasi kejadian wajib diisi.' });
    return;
  }

  const db = getDb();
  const user = req.user!;
  const fotoUrl = req.file ? `/uploads/${req.file.filename}` : '';

  const result = db
    .prepare(
      `INSERT INTO pengaduan (pelapor_user_id, nama_pelapor, kategori, judul, deskripsi, lokasi, foto_url, is_darurat, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Menunggu')`
    )
    .run(user.id, user.nama, kategori || (daruratFlag ? 'Darurat' : 'Fasilitas Umum'), judul, deskripsi, lokasi, fotoUrl, daruratFlag);

  if (daruratFlag === 1) {
    await broadcastEmergencyToPengurus(user.nama, judul, lokasi, deskripsi);
  }

  const created = db.prepare('SELECT * FROM pengaduan WHERE id = ?').get(Number(result.lastInsertRowid));
  res.status(201).json({ item: created });
});

// FR-5.1 Tindak lanjut pengurus (Menunggu -> Diproses -> Selesai)
router.patch('/:id/status', requireAuth, requireRoles('SEKRETARIS', 'KETUA_RT', 'BENDAHARA'), (req: AuthRequest, res) => {
  const { id } = req.params;
  const { status, tanggapan } = req.body as { status: 'Menunggu' | 'Diproses' | 'Selesai'; tanggapan?: string };
  const db = getDb();

  const existing = db.prepare('SELECT id FROM pengaduan WHERE id = ?').get(Number(id));
  if (!existing) {
    res.status(404).json({ error: 'Tiket pengaduan tidak ditemukan.' });
    return;
  }

  db.prepare(
    `UPDATE pengaduan SET
       status = COALESCE(?, status),
       tanggapan = COALESCE(?, tanggapan),
       handled_by = ?,
       handled_at = datetime('now','localtime')
     WHERE id = ?`
  ).run(status ?? null, tanggapan ?? null, req.user!.id, Number(id));

  const updated = db.prepare('SELECT * FROM pengaduan WHERE id = ?').get(Number(id));
  res.json({ item: updated });
});

export default router;
