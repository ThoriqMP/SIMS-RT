import { Router } from 'express';
import { getDb } from '../db/database';
import { AuthRequest, asyncHandler, requireAuth, requireRoles } from '../middleware/auth';

const router = Router();

// Endpoint publik Portal RT (hanya data agregat & informasi publik—tanpa galeri warga dan tanpa NIK/No. KK)
router.get(
  '/portal',
  asyncHandler(async (_req, res) => {
    const db = getDb();

    const settings = await db.get(
      `SELECT nama_rt, rt_nomor, rw_nomor, kelurahan, kecamatan, kota,
              alamat_sekretariat, ketua_nama, sekretaris_nama, bendahara_nama,
              ketua_foto_url, sekretaris_foto_url, bendahara_foto_url, periode_jabatan,
              iuran_kas_rt, iuran_sampah, iuran_keamanan
       FROM rt_settings WHERE id = 1`
    );

    const kkList = await db.all<{ status_hunian: string }>(
      "SELECT status_hunian FROM kartu_keluarga WHERE status_aktif = 'Aktif'"
    );

    const totalJiwaAktif = (
      (await db.get<{ cnt: number }>("SELECT COUNT(*) as cnt FROM warga WHERE status_hidup = 'Hidup'")) || { cnt: 0 }
    ).cnt;

    const kasTotals = (await db.get<{ total_masuk: number; total_keluar: number }>(
      `SELECT
         COALESCE(SUM(CASE WHEN jenis = 'Masuk' THEN nominal ELSE 0 END), 0) as total_masuk,
         COALESCE(SUM(CASE WHEN jenis = 'Keluar' THEN nominal ELSE 0 END), 0) as total_keluar
       FROM kas_transaksi`
    )) || { total_masuk: 0, total_keluar: 0 };

    const currentMonth = new Date().toISOString().slice(0, 7);
    const tagihanStats = (await db.get<{ total_tagihan: number; lunas: number }>(
      `SELECT
         COUNT(*) as total_tagihan,
         COALESCE(SUM(CASE WHEN status = 'Lunas' THEN 1 ELSE 0 END), 0) as lunas
       FROM iuran_tagihan
       WHERE periode = ?`,
      currentMonth
    )) || { total_tagihan: 0, lunas: 0 };

    const inventaris = await db.all(
      `SELECT id, kode_aset, nama_barang, kategori, jumlah_total, stok_tersedia, kondisi, lokasi_penyimpanan
       FROM inventaris
       ORDER BY kode_aset ASC`
    );

    const pengumuman = await db.all(
      `SELECT p.id, p.judul, p.kategori, p.isi, p.tanggal_kegiatan, p.lokasi, p.is_pinned, p.created_by, p.created_at,
              COALESCE(u.nama, 'Pengurus RT') as diwartakan_oleh
       FROM pengumuman p
       LEFT JOIN users u ON p.created_by = u.id
       ORDER BY p.is_pinned DESC, p.tanggal_kegiatan DESC, p.id DESC
       LIMIT 6`
    );

    const publikasi = await db.all(
      `SELECT id, jenis_laporan, judul, periode_label, qr_token, ringkasan_json, ditandatangani_oleh, jabatan_penandatangan, created_at
       FROM laporan_publikasi
       WHERE is_public = 1
       ORDER BY id DESC
       LIMIT 6`
    );

    const monthlyCashflow = await db.all(
      `SELECT SUBSTR(tanggal, 1, 7) as bulan,
              SUM(CASE WHEN jenis = 'Masuk' THEN nominal ELSE 0 END) as masuk,
              SUM(CASE WHEN jenis = 'Keluar' THEN nominal ELSE 0 END) as keluar
       FROM kas_transaksi
       GROUP BY SUBSTR(tanggal, 1, 7)
       ORDER BY bulan ASC
       LIMIT 6`
    );

    res.json({
      settings,
      stats: {
        totalKkAktif: kkList.length,
        totalJiwaAktif,
        hunian: {
          Tetap: kkList.filter((k) => k.status_hunian === 'Tetap').length,
          Kontrak: kkList.filter((k) => k.status_hunian === 'Kontrak').length,
          Kost: kkList.filter((k) => k.status_hunian === 'Kost').length,
        },
        totalMasuk: kasTotals.total_masuk,
        totalKeluar: kasTotals.total_keluar,
        saldoAkhir: kasTotals.total_masuk - kasTotals.total_keluar,
        periodeSaatIni: currentMonth,
        tagihanLunasCount: tagihanStats.lunas || 0,
        tagihanTotalCount: tagihanStats.total_tagihan || 0,
        monthlyCashflow,
      },
      inventaris,
      pengumuman,
      publikasi,
    });
  })
);

// Endpoint khusus halaman Struktur Pengurus RT
router.get(
  '/pengurus',
  asyncHandler(async (_req, res) => {
    const db = getDb();
    const settings = await db.get(
      `SELECT nama_rt, rt_nomor, rw_nomor, kelurahan, kecamatan, kota,
              alamat_sekretariat, ketua_nama, sekretaris_nama, bendahara_nama,
              ketua_foto_url, sekretaris_foto_url, bendahara_foto_url, periode_jabatan
       FROM rt_settings WHERE id = 1`
    );
    res.json({ settings });
  })
);

// Daftar lengkap pengumuman/artikel dapat dibaca publik
router.get(
  '/pengumuman',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const { kategori } = req.query as { kategori?: string };
    let sql = `
      SELECT p.*, COALESCE(u.nama, 'Pengurus RT') as diwartakan_oleh, u.role as author_role
      FROM pengumuman p
      LEFT JOIN users u ON p.created_by = u.id
      WHERE 1=1
    `;
    const params: string[] = [];
    if (kategori && kategori !== 'Semua') {
      sql += ' AND p.kategori = ?';
      params.push(kategori);
    }
    sql += ' ORDER BY p.is_pinned DESC, p.tanggal_kegiatan DESC, p.id DESC';
    const items = await db.all(sql, ...params);
    res.json({ items });
  })
);

// Pembuatan pengumuman hanya untuk akun terdaftar warga/pengurus RT 03
router.post(
  '/pengumuman',
  requireAuth,
  requireRoles('WARGA', 'KETUA_RT', 'SEKRETARIS', 'BENDAHARA'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { judul, kategori, isi, tanggal_kegiatan, lokasi, is_pinned } = req.body;
    if (!judul || !isi || !tanggal_kegiatan) {
      res.status(400).json({ error: 'Judul, isi pengumuman, dan tanggal kegiatan wajib diisi.' });
      return;
    }

    const canPin = ['KETUA_RT', 'SEKRETARIS'].includes(req.user!.role);
    const db = getDb();
    const result = await db.run(
      `INSERT INTO pengumuman (judul, kategori, isi, tanggal_kegiatan, lokasi, is_pinned, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      String(judul).trim(),
      kategori || 'Agenda Warga',
      String(isi).trim(),
      tanggal_kegiatan,
      lokasi || 'Lingkungan RT 003 Wahana Cikarang',
      canPin && is_pinned ? 1 : 0,
      req.user!.id
    );

    const item = await db.get(
      `SELECT p.*, COALESCE(u.nama, 'Warga RT 003') as diwartakan_oleh, u.role as author_role
       FROM pengumuman p
       LEFT JOIN users u ON p.created_by = u.id
       WHERE p.id = ?`,
      result.lastInsertRowid
    );
    res.status(201).json({ item });
  })
);

router.delete(
  '/pengumuman/:id',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const db = getDb();
    const item = await db.get<{ id: number; created_by: number | null }>(
      'SELECT id, created_by FROM pengumuman WHERE id = ?',
      Number(req.params.id)
    );

    if (!item) {
      res.status(404).json({ error: 'Pengumuman tidak ditemukan.' });
      return;
    }

    const user = req.user!;
    const canDelete = item.created_by === user.id || ['KETUA_RT', 'SEKRETARIS'].includes(user.role);
    if (!canDelete) {
      res.status(403).json({ error: 'Anda tidak berhak menghapus pengumuman ini.' });
      return;
    }

    await db.run('DELETE FROM pengumuman WHERE id = ?', item.id);
    res.json({ ok: true });
  })
);

export default router;
