import { Router } from 'express';
import { getDb } from '../db/database';
import { AuthRequest, requireAuth, requireRoles } from '../middleware/auth';
import { upload } from '../middleware/upload';

const router = Router();

// Galeri Kegiatan dapat dibaca publik, namun pembuatan & penghapusan hanya untuk akun terdaftar RT 03
router.get('/', (req, res) => {
  const db = getDb();
  const { kategori } = req.query as { kategori?: string };

  let sql = `
    SELECT g.*, COALESCE(u.nama, 'Pengurus RT') as diwartakan_oleh, u.role as author_role
    FROM galeri_kegiatan g
    LEFT JOIN users u ON g.created_by = u.id
    WHERE 1=1
  `;
  const params: string[] = [];
  if (kategori && kategori !== 'Semua') {
    sql += ' AND g.kategori = ?';
    params.push(kategori);
  }
  sql += ' ORDER BY g.tanggal_kegiatan DESC, g.id DESC';

  const items = db.prepare(sql).all(...params);
  res.json({ items });
});

// Hanya akun terdaftar warga/pengurus RT 03 yang dapat mewartakan foto ke galeri
router.post(
  '/',
  requireAuth,
  requireRoles('WARGA', 'KETUA_RT', 'SEKRETARIS', 'BENDAHARA'),
  upload.single('foto'),
  (req: AuthRequest, res) => {
    const { judul, kategori, deskripsi, tanggal_kegiatan, lokasi, foto_url } = req.body;
    const resolvedFotoUrl = req.file ? `/uploads/${req.file.filename}` : foto_url;

    if (!judul || !deskripsi || !tanggal_kegiatan || !resolvedFotoUrl) {
      res.status(400).json({ error: 'Judul, deskripsi, tanggal kegiatan, dan foto wajib diisi.' });
      return;
    }

    const db = getDb();
    const result = db
      .prepare(
        `INSERT INTO galeri_kegiatan (judul, kategori, deskripsi, tanggal_kegiatan, lokasi, foto_url, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(judul).trim(),
        kategori || 'Kerja Bakti',
        String(deskripsi).trim(),
        tanggal_kegiatan,
        lokasi || 'Lingkungan RT 003 Wahana Cikarang',
        resolvedFotoUrl,
        req.user!.id
      );

    const item = db
      .prepare(
        `SELECT g.*, COALESCE(u.nama, 'Warga RT 003') as diwartakan_oleh, u.role as author_role
         FROM galeri_kegiatan g
         LEFT JOIN users u ON g.created_by = u.id
         WHERE g.id = ?`
      )
      .get(Number(result.lastInsertRowid));

    res.status(201).json({ item });
  }
);

// Penulis sendiri atau Ketua/Sekretaris dapat menghapus dokumentasi
router.delete('/:id', requireAuth, (req: AuthRequest, res) => {
  const db = getDb();
  const item = db.prepare('SELECT id, created_by FROM galeri_kegiatan WHERE id = ?').get(Number(req.params.id)) as
    | { id: number; created_by: number | null }
    | undefined;

  if (!item) {
    res.status(404).json({ error: 'Dokumentasi tidak ditemukan.' });
    return;
  }

  const user = req.user!;
  const canDelete = item.created_by === user.id || ['KETUA_RT', 'SEKRETARIS'].includes(user.role);
  if (!canDelete) {
    res.status(403).json({ error: 'Anda tidak berhak menghapus dokumentasi ini.' });
    return;
  }

  db.prepare('DELETE FROM galeri_kegiatan WHERE id = ?').run(item.id);
  res.json({ ok: true });
});

export default router;
