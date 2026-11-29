import { Router } from 'express';
import { getDb } from '../db/database';
import { AuthRequest, requireAuth, requireRoles } from '../middleware/auth';

const router = Router();

// Endpoint publik Portal RT (hanya data agregat & informasi publik—tanpa galeri warga dan tanpa NIK/No. KK)
router.get('/portal', (_req, res) => {
  const db = getDb();

  const settings = db
    .prepare(
      `SELECT nama_rt, rt_nomor, rw_nomor, kelurahan, kecamatan, kota,
              alamat_sekretariat, ketua_nama, sekretaris_nama, bendahara_nama,
              ketua_foto_url, sekretaris_foto_url, bendahara_foto_url, periode_jabatan,
              iuran_kas_rt, iuran_sampah, iuran_keamanan
       FROM rt_settings WHERE id = 1`
    )
    .get();

  const kkList = db
    .prepare("SELECT status_hunian FROM kartu_keluarga WHERE status_aktif = 'Aktif'")
    .all() as Array<{ status_hunian: string }>;

  const totalJiwaAktif = (
    db.prepare("SELECT COUNT(*) as cnt FROM warga WHERE status_hidup = 'Hidup'").get() as { cnt: number }
  ).cnt;

  const kasTotals = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN jenis = 'Masuk' THEN nominal ELSE 0 END), 0) as total_masuk,
         COALESCE(SUM(CASE WHEN jenis = 'Keluar' THEN nominal ELSE 0 END), 0) as total_keluar
       FROM kas_transaksi`
    )
    .get() as { total_masuk: number; total_keluar: number };

  const currentMonth = new Date().toISOString().slice(0, 7);
  const tagihanStats = db
    .prepare(
      `SELECT
         COUNT(*) as total_tagihan,
         SUM(CASE WHEN status = 'Lunas' THEN 1 ELSE 0 END) as lunas
       FROM iuran_tagihan
       WHERE periode = ?`
    )
    .get(currentMonth) as { total_tagihan: number; lunas: number };

  const inventaris = db
    .prepare(
      `SELECT id, kode_aset, nama_barang, kategori, jumlah_total, stok_tersedia, kondisi, lokasi_penyimpanan
       FROM inventaris
       ORDER BY kode_aset ASC`
    )
    .all();

  const pengumuman = db
    .prepare(
      `SELECT p.id, p.judul, p.kategori, p.isi, p.tanggal_kegiatan, p.lokasi, p.is_pinned, p.created_by, p.created_at,
              COALESCE(u.nama, 'Pengurus RT') as diwartakan_oleh
       FROM pengumuman p
       LEFT JOIN users u ON p.created_by = u.id
       ORDER BY p.is_pinned DESC, p.tanggal_kegiatan DESC, p.id DESC
       LIMIT 6`
    )
    .all();

  const publikasi = db
    .prepare(
      `SELECT id, jenis_laporan, judul, periode_label, qr_token, ringkasan_json, ditandatangani_oleh, jabatan_penandatangan, created_at
       FROM laporan_publikasi
       WHERE is_public = 1
       ORDER BY id DESC
       LIMIT 6`
    )
    .all();

  const monthlyCashflow = db
    .prepare(
      `SELECT substr(tanggal, 1, 7) as bulan,
              SUM(CASE WHEN jenis = 'Masuk' THEN nominal ELSE 0 END) as masuk,
              SUM(CASE WHEN jenis = 'Keluar' THEN nominal ELSE 0 END) as keluar
       FROM kas_transaksi
       GROUP BY substr(tanggal, 1, 7)
       ORDER BY bulan ASC
       LIMIT 6`
    )
    .all();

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
      tagihanLunasCount: tagihanStats?.lunas || 0,
      tagihanTotalCount: tagihanStats?.total_tagihan || 0,
      monthlyCashflow,
    },
    inventaris,
    pengumuman,
    publikasi,
  });
});

// Endpoint khusus halaman Struktur Pengurus RT
router.get('/pengurus', (_req, res) => {
  const db = getDb();
  const settings = db
    .prepare(
      `SELECT nama_rt, rt_nomor, rw_nomor, kelurahan, kecamatan, kota,
              alamat_sekretariat, ketua_nama, sekretaris_nama, bendahara_nama,
              ketua_foto_url, sekretaris_foto_url, bendahara_foto_url, periode_jabatan
       FROM rt_settings WHERE id = 1`
    )
    .get();
  res.json({ settings });
});

// Daftar lengkap pengumuman/artikel dapat dibaca publik
router.get('/pengumuman', (req, res) => {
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
  const items = db.prepare(sql).all(...params);
  res.json({ items });
});

// Pembuatan pengumuman hanya untuk akun terdaftar warga/pengurus RT 03 (aturan persis dengan Galeri)
router.post('/pengumuman', requireAuth, requireRoles('WARGA', 'KETUA_RT', 'SEKRETARIS', 'BENDAHARA'), (req: AuthRequest, res) => {
  const { judul, kategori, isi, tanggal_kegiatan, lokasi, is_pinned } = req.body;
  if (!judul || !isi || !tanggal_kegiatan) {
    res.status(400).json({ error: 'Judul, isi pengumuman, dan tanggal kegiatan wajib diisi.' });
    return;
  }

  const canPin = ['KETUA_RT', 'SEKRETARIS'].includes(req.user!.role);
  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO pengumuman (judul, kategori, isi, tanggal_kegiatan, lokasi, is_pinned, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(judul).trim(),
      kategori || 'Agenda Warga',
      String(isi).trim(),
      tanggal_kegiatan,
      lokasi || 'Lingkungan RT 003 Wahana Cikarang',
      canPin && is_pinned ? 1 : 0,
      req.user!.id
    );

  const item = db
    .prepare(
      `SELECT p.*, COALESCE(u.nama, 'Warga RT 003') as diwartakan_oleh, u.role as author_role
       FROM pengumuman p
       LEFT JOIN users u ON p.created_by = u.id
       WHERE p.id = ?`
    )
    .get(Number(result.lastInsertRowid));
  res.status(201).json({ item });
});

router.delete('/pengumuman/:id', requireAuth, (req: AuthRequest, res) => {
  const db = getDb();
  const item = db.prepare('SELECT id, created_by FROM pengumuman WHERE id = ?').get(Number(req.params.id)) as
    | { id: number; created_by: number | null }
    | undefined;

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

  db.prepare('DELETE FROM pengumuman WHERE id = ?').run(item.id);
  res.json({ ok: true });
});

export default router;
