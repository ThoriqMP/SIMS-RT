import { Router } from 'express';
import { getDb } from '../db/database';
import { AuthRequest, requireAuth, requireRoles } from '../middleware/auth';

const router = Router();

// FR-4.1 Katalog Inventaris RT
router.get('/', requireAuth, (req, res) => {
  const db = getDb();
  const { kondisi, kategori, search } = req.query as Record<string, string | undefined>;

  let sql = 'SELECT * FROM inventaris WHERE 1=1';
  const params: Array<string> = [];
  if (kondisi) {
    sql += ' AND kondisi = ?';
    params.push(kondisi);
  }
  if (kategori) {
    sql += ' AND kategori = ?';
    params.push(kategori);
  }
  if (search) {
    sql += ' AND (nama_barang LIKE ? OR kode_aset LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }
  sql += ' ORDER BY kode_aset ASC';

  const items = db.prepare(sql).all(...params);
  res.json({ items });
});

router.post('/', requireAuth, requireRoles('SEKRETARIS', 'KETUA_RT'), (req, res) => {
  const { kode_aset, nama_barang, kategori, jumlah_total, lokasi_penyimpanan, kondisi, keterangan } = req.body;
  if (!kode_aset || !nama_barang || !kategori) {
    res.status(400).json({ error: 'Kode aset, nama barang, dan kategori wajib diisi.' });
    return;
  }

  const total = Math.max(1, Number(jumlah_total || 1));
  const db = getDb();
  try {
    const result = db
      .prepare(
        `INSERT INTO inventaris (kode_aset, nama_barang, kategori, jumlah_total, stok_tersedia, lokasi_penyimpanan, kondisi, keterangan)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(kode_aset).trim(),
        String(nama_barang).trim(),
        kategori,
        total,
        total,
        lokasi_penyimpanan || 'Gudang Sekretariat RT',
        kondisi || 'Baik',
        keterangan || ''
      );
    const created = db.prepare('SELECT * FROM inventaris WHERE id = ?').get(Number(result.lastInsertRowid));
    res.status(201).json({ item: created });
  } catch (err: any) {
    if (String(err.message).includes('UNIQUE')) {
      res.status(409).json({ error: 'Kode aset sudah digunakan.' });
      return;
    }
    throw err;
  }
});

router.put('/:id', requireAuth, requireRoles('SEKRETARIS', 'KETUA_RT'), (req, res) => {
  const { id } = req.params;
  const body = req.body;
  const db = getDb();

  const existing = db.prepare('SELECT * FROM inventaris WHERE id = ?').get(Number(id)) as Record<string, any> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Barang inventaris tidak ditemukan.' });
    return;
  }

  const newTotal = body.jumlah_total !== undefined ? Math.max(0, Number(body.jumlah_total)) : existing.jumlah_total;
  const delta = newTotal - existing.jumlah_total;
  const newStok =
    body.stok_tersedia !== undefined
      ? Math.max(0, Math.min(newTotal, Number(body.stok_tersedia)))
      : Math.max(0, Math.min(newTotal, existing.stok_tersedia + delta));

  db.prepare(
    `UPDATE inventaris SET
       nama_barang = COALESCE(?, nama_barang),
       kategori = COALESCE(?, kategori),
       jumlah_total = ?,
       stok_tersedia = ?,
       lokasi_penyimpanan = COALESCE(?, lokasi_penyimpanan),
       kondisi = COALESCE(?, kondisi),
       keterangan = COALESCE(?, keterangan),
       updated_at = datetime('now','localtime')
     WHERE id = ?`
  ).run(
    body.nama_barang ?? null,
    body.kategori ?? null,
    newTotal,
    newStok,
    body.lokasi_penyimpanan ?? null,
    body.kondisi ?? null,
    body.keterangan ?? null,
    Number(id)
  );

  const updated = db.prepare('SELECT * FROM inventaris WHERE id = ?').get(Number(id));
  res.json({ item: updated });
});

// FR-4.2 Peminjaman Aset
router.get('/peminjaman/list', requireAuth, (req: AuthRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const { status } = req.query as Record<string, string | undefined>;

  let sql = `
    SELECT p.*, i.kode_aset, i.nama_barang, i.stok_tersedia
    FROM peminjaman_aset p
    JOIN inventaris i ON p.inventaris_id = i.id
    WHERE 1=1
  `;
  const params: Array<string | number> = [];

  if (user.role === 'WARGA') {
    sql += ' AND (p.peminjam_user_id = ? OR (p.kk_id IS NOT NULL AND p.kk_id = ?))';
    params.push(user.id, user.kk_id || -1);
  }
  if (status) {
    sql += ' AND p.status = ?';
    params.push(status);
  }
  sql += ' ORDER BY p.id DESC';

  const items = db.prepare(sql).all(...params);
  res.json({ items });
});

router.post('/peminjaman', requireAuth, (req: AuthRequest, res) => {
  const { inventaris_id, jumlah, tanggal_pinjam, tanggal_rencana_kembali, keperluan } = req.body;
  if (!inventaris_id || !jumlah || !tanggal_pinjam || !tanggal_rencana_kembali || !keperluan) {
    res.status(400).json({ error: 'Semua data pengajuan peminjaman wajib diisi.' });
    return;
  }

  const qty = Number(jumlah);
  if (!Number.isFinite(qty) || qty <= 0) {
    res.status(400).json({ error: 'Jumlah peminjaman harus minimal 1.' });
    return;
  }

  const db = getDb();
  const inv = db.prepare('SELECT * FROM inventaris WHERE id = ?').get(Number(inventaris_id)) as
    | Record<string, any>
    | undefined;
  if (!inv) {
    res.status(404).json({ error: 'Barang inventaris tidak ditemukan.' });
    return;
  }
  if (inv.stok_tersedia < qty) {
    res.status(400).json({ error: `Stok tersedia hanya ${inv.stok_tersedia} unit.` });
    return;
  }

  const user = req.user!;
  const result = db
    .prepare(
      `INSERT INTO peminjaman_aset (inventaris_id, peminjam_user_id, kk_id, nama_peminjam, jumlah, tanggal_pinjam, tanggal_rencana_kembali, keperluan, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Menunggu')`
    )
    .run(Number(inventaris_id), user.id, user.kk_id, user.nama, qty, tanggal_pinjam, tanggal_rencana_kembali, keperluan);

  const created = db.prepare('SELECT * FROM peminjaman_aset WHERE id = ?').get(Number(result.lastInsertRowid));
  res.status(201).json({ item: created });
});

// Approve / Reject / Return -> otomatis kurangi atau kembalikan stok tersedia
router.patch('/peminjaman/:id/status', requireAuth, requireRoles('SEKRETARIS', 'KETUA_RT'), (req: AuthRequest, res) => {
  const { id } = req.params;
  const { action, catatan } = req.body as { action: 'setujui' | 'tolak' | 'kembalikan'; catatan?: string };
  const db = getDb();

  const pinjam = db.prepare('SELECT * FROM peminjaman_aset WHERE id = ?').get(Number(id)) as
    | Record<string, any>
    | undefined;
  if (!pinjam) {
    res.status(404).json({ error: 'Data peminjaman tidak ditemukan.' });
    return;
  }

  const inv = db.prepare('SELECT * FROM inventaris WHERE id = ?').get(pinjam.inventaris_id) as Record<string, any>;

  db.exec('BEGIN TRANSACTION');
  try {
    if (action === 'setujui') {
      if (pinjam.status !== 'Menunggu') {
        db.exec('ROLLBACK');
        res.status(400).json({ error: 'Hanya peminjaman berstatus Menunggu yang dapat disetujui.' });
        return;
      }
      if (inv.stok_tersedia < pinjam.jumlah) {
        db.exec('ROLLBACK');
        res.status(400).json({ error: `Stok tidak mencukupi (tersedia ${inv.stok_tersedia}).` });
        return;
      }
      db.prepare("UPDATE inventaris SET stok_tersedia = stok_tersedia - ?, updated_at = datetime('now','localtime') WHERE id = ?").run(
        pinjam.jumlah,
        inv.id
      );
      db.prepare("UPDATE peminjaman_aset SET status = 'Dipinjam', catatan = COALESCE(?, catatan), approved_by = ? WHERE id = ?").run(
        catatan ?? null,
        req.user!.id,
        Number(id)
      );
    } else if (action === 'kembalikan') {
      if (pinjam.status !== 'Dipinjam') {
        db.exec('ROLLBACK');
        res.status(400).json({ error: 'Hanya peminjaman aktif (Dipinjam) yang dapat dikembalikan.' });
        return;
      }
      db.prepare(
        `UPDATE inventaris SET
           stok_tersedia = MIN(jumlah_total, stok_tersedia + ?),
           updated_at = datetime('now','localtime')
         WHERE id = ?`
      ).run(pinjam.jumlah, inv.id);
      db.prepare(
        `UPDATE peminjaman_aset SET
           status = 'Dikembalikan',
           tanggal_dikembalikan = date('now','localtime'),
           catatan = COALESCE(?, catatan)
         WHERE id = ?`
      ).run(catatan ?? null, Number(id));
    } else if (action === 'tolak') {
      db.prepare("UPDATE peminjaman_aset SET status = 'Ditolak', catatan = COALESCE(?, catatan), approved_by = ? WHERE id = ?").run(
        catatan ?? 'Pengajuan ditolak',
        req.user!.id,
        Number(id)
      );
    } else {
      db.exec('ROLLBACK');
      res.status(400).json({ error: 'Aksi tidak valid.' });
      return;
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const updated = db.prepare('SELECT * FROM peminjaman_aset WHERE id = ?').get(Number(id));
  res.json({ item: updated });
});

export default router;
