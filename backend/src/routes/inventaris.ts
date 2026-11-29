import { Router } from 'express';
import { getDb, nowDateTimeStr, todayDateStr } from '../db/database';
import { AuthRequest, asyncHandler, requireAuth, requireRoles } from '../middleware/auth';

const router = Router();

// FR-4.1 Katalog Inventaris RT
router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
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

    const items = await db.all(sql, ...params);
    res.json({ items });
  })
);

router.post(
  '/',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT'),
  asyncHandler(async (req, res) => {
    const { kode_aset, nama_barang, kategori, jumlah_total, lokasi_penyimpanan, kondisi, keterangan } = req.body;
    if (!kode_aset || !nama_barang || !kategori) {
      res.status(400).json({ error: 'Kode aset, nama barang, dan kategori wajib diisi.' });
      return;
    }

    const total = Math.max(1, Number(jumlah_total || 1));
    const db = getDb();
    try {
      const result = await db.run(
        `INSERT INTO inventaris (kode_aset, nama_barang, kategori, jumlah_total, stok_tersedia, lokasi_penyimpanan, kondisi, keterangan)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        String(kode_aset).trim(),
        String(nama_barang).trim(),
        kategori,
        total,
        total,
        lokasi_penyimpanan || 'Gudang Sekretariat RT',
        kondisi || 'Baik',
        keterangan || ''
      );
      const created = await db.get('SELECT * FROM inventaris WHERE id = ?', result.lastInsertRowid);
      res.status(201).json({ item: created });
    } catch (err: any) {
      if (String(err?.message || '').includes('UNIQUE') || err?.code === '23505') {
        res.status(409).json({ error: 'Kode aset sudah digunakan.' });
        return;
      }
      throw err;
    }
  })
);

router.put(
  '/:id',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT'),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const body = req.body;
    const db = getDb();

    const existing = await db.get<Record<string, any>>('SELECT * FROM inventaris WHERE id = ?', Number(id));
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

    await db.run(
      `UPDATE inventaris SET
         nama_barang = COALESCE(?, nama_barang),
         kategori = COALESCE(?, kategori),
         jumlah_total = ?,
         stok_tersedia = ?,
         lokasi_penyimpanan = COALESCE(?, lokasi_penyimpanan),
         kondisi = COALESCE(?, kondisi),
         keterangan = COALESCE(?, keterangan),
         updated_at = ?
       WHERE id = ?`,
      body.nama_barang ?? null,
      body.kategori ?? null,
      newTotal,
      newStok,
      body.lokasi_penyimpanan ?? null,
      body.kondisi ?? null,
      body.keterangan ?? null,
      nowDateTimeStr(),
      Number(id)
    );

    const updated = await db.get('SELECT * FROM inventaris WHERE id = ?', Number(id));
    res.json({ item: updated });
  })
);

// FR-4.2 Peminjaman Aset
router.get(
  '/peminjaman/list',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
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

    const items = await db.all(sql, ...params);
    res.json({ items });
  })
);

router.post(
  '/peminjaman',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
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
    const inv = await db.get<Record<string, any>>('SELECT * FROM inventaris WHERE id = ?', Number(inventaris_id));
    if (!inv) {
      res.status(404).json({ error: 'Barang inventaris tidak ditemukan.' });
      return;
    }
    if (inv.stok_tersedia < qty) {
      res.status(400).json({ error: `Stok tersedia hanya ${inv.stok_tersedia} unit.` });
      return;
    }

    const user = req.user!;
    const result = await db.run(
      `INSERT INTO peminjaman_aset (inventaris_id, peminjam_user_id, kk_id, nama_peminjam, jumlah, tanggal_pinjam, tanggal_rencana_kembali, keperluan, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Menunggu')`,
      Number(inventaris_id),
      user.id,
      user.kk_id,
      user.nama,
      qty,
      tanggal_pinjam,
      tanggal_rencana_kembali,
      keperluan
    );

    const created = await db.get('SELECT * FROM peminjaman_aset WHERE id = ?', result.lastInsertRowid);
    res.status(201).json({ item: created });
  })
);

// Approve / Reject / Return -> otomatis kurangi atau kembalikan stok tersedia
router.patch(
  '/peminjaman/:id/status',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = req.params;
    const { action, catatan } = req.body as { action: 'setujui' | 'tolak' | 'kembalikan'; catatan?: string };
    const db = getDb();

    const pinjam = await db.get<Record<string, any>>('SELECT * FROM peminjaman_aset WHERE id = ?', Number(id));
    if (!pinjam) {
      res.status(404).json({ error: 'Data peminjaman tidak ditemukan.' });
      return;
    }

    const inv = (await db.get<Record<string, any>>('SELECT * FROM inventaris WHERE id = ?', pinjam.inventaris_id))!;
    const nowTs = nowDateTimeStr();
    const today = todayDateStr();

    const outcome = await db.transaction(async (tx) => {
      if (action === 'setujui') {
        if (pinjam.status !== 'Menunggu') {
          return { errorStatus: 400, error: 'Hanya peminjaman berstatus Menunggu yang dapat disetujui.' } as const;
        }
        if (inv.stok_tersedia < pinjam.jumlah) {
          return { errorStatus: 400, error: `Stok tidak mencukupi (tersedia ${inv.stok_tersedia}).` } as const;
        }
        await tx.run(
          'UPDATE inventaris SET stok_tersedia = stok_tersedia - ?, updated_at = ? WHERE id = ?',
          pinjam.jumlah,
          nowTs,
          inv.id
        );
        await tx.run(
          "UPDATE peminjaman_aset SET status = 'Dipinjam', catatan = COALESCE(?, catatan), approved_by = ? WHERE id = ?",
          catatan ?? null,
          req.user!.id,
          Number(id)
        );
      } else if (action === 'kembalikan') {
        if (pinjam.status !== 'Dipinjam') {
          return { errorStatus: 400, error: 'Hanya peminjaman aktif (Dipinjam) yang dapat dikembalikan.' } as const;
        }
        await tx.run(
          `UPDATE inventaris SET
             stok_tersedia = CASE WHEN stok_tersedia + ? > jumlah_total THEN jumlah_total ELSE stok_tersedia + ? END,
             updated_at = ?
           WHERE id = ?`,
          pinjam.jumlah,
          pinjam.jumlah,
          nowTs,
          inv.id
        );
        await tx.run(
          `UPDATE peminjaman_aset SET
             status = 'Dikembalikan',
             tanggal_dikembalikan = ?,
             catatan = COALESCE(?, catatan)
           WHERE id = ?`,
          today,
          catatan ?? null,
          Number(id)
        );
      } else if (action === 'tolak') {
        await tx.run(
          "UPDATE peminjaman_aset SET status = 'Ditolak', catatan = COALESCE(?, catatan), approved_by = ? WHERE id = ?",
          catatan ?? 'Pengajuan ditolak',
          req.user!.id,
          Number(id)
        );
      } else {
        return { errorStatus: 400, error: 'Aksi tidak valid.' } as const;
      }

      return { ok: true } as const;
    });

    if ('error' in outcome) {
      res.status(outcome.errorStatus!).json({ error: outcome.error });
      return;
    }

    const updated = await db.get('SELECT * FROM peminjaman_aset WHERE id = ?', Number(id));
    res.json({ item: updated });
  })
);

export default router;
