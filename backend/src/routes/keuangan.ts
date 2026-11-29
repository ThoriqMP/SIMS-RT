import { Router } from 'express';
import { getDb, getSettings } from '../db/database';
import { AuthRequest, requireAuth, requireRoles } from '../middleware/auth';
import { upload } from '../middleware/upload';
import { sendWaNotification } from '../services/waService';

const router = Router();

// FR-3.3 Ringkasan Arus Kas Transparan (semua peran dapat melihat transparansi kas)
router.get('/summary', requireAuth, (_req, res) => {
  const db = getDb();

  const totals = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN jenis = 'Masuk' THEN nominal ELSE 0 END), 0) as total_masuk,
         COALESCE(SUM(CASE WHEN jenis = 'Keluar' THEN nominal ELSE 0 END), 0) as total_keluar
       FROM kas_transaksi`
    )
    .get() as { total_masuk: number; total_keluar: number };

  const saldoAkhir = totals.total_masuk - totals.total_keluar;

  const currentMonth = new Date().toISOString().slice(0, 7);
  const tagihanStats = db
    .prepare(
      `SELECT
         COUNT(*) as total_tagihan,
         SUM(CASE WHEN status = 'Lunas' THEN 1 ELSE 0 END) as lunas,
         SUM(CASE WHEN status = 'Menunggu Verifikasi' THEN 1 ELSE 0 END) as menunggu_verifikasi,
         SUM(CASE WHEN status IN ('Belum Bayar', 'Ditolak') THEN 1 ELSE 0 END) as belum_bayar
       FROM iuran_tagihan
       WHERE periode = ?`
    )
    .get(currentMonth) as Record<string, number>;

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
    totalMasuk: totals.total_masuk,
    totalKeluar: totals.total_keluar,
    saldoAkhir,
    periodeSaatIni: currentMonth,
    tagihanStats,
    monthlyCashflow,
  });
});

// FR-3.1 Daftar Tagihan Iuran
router.get('/tagihan', requireAuth, (req: AuthRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const { periode, status } = req.query as Record<string, string | undefined>;

  let sql = `
    SELECT t.*, kk.no_kk, kk.kepala_keluarga, kk.alamat
    FROM iuran_tagihan t
    JOIN kartu_keluarga kk ON t.kk_id = kk.id
    WHERE 1=1
  `;
  const params: Array<string | number> = [];

  if (user.role === 'WARGA') {
    if (!user.kk_id) {
      res.json({ items: [] });
      return;
    }
    sql += ' AND t.kk_id = ?';
    params.push(user.kk_id);
  }
  if (periode) {
    sql += ' AND t.periode = ?';
    params.push(periode);
  }
  if (status) {
    sql += ' AND t.status = ?';
    params.push(status);
  }

  sql += ' ORDER BY t.periode DESC, kk.kepala_keluarga ASC';
  const items = db.prepare(sql).all(...params);
  res.json({ items });
});

// FR-3.1 Generate tagihan otomatis untuk seluruh KK Aktif
router.post('/tagihan/generate', requireAuth, requireRoles('BENDAHARA', 'KETUA_RT'), async (req, res) => {
  const { periode } = req.body as { periode?: string };
  const targetPeriode = periode || new Date().toISOString().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(targetPeriode)) {
    res.status(400).json({ error: 'Format periode harus YYYY-MM (contoh: 2026-11).' });
    return;
  }

  const db = getDb();
  const settings = getSettings();
  const activeKks = db.prepare("SELECT * FROM kartu_keluarga WHERE status_aktif = 'Aktif'").all() as Array<
    Record<string, any>
  >;

  const total = settings.iuran_kas_rt + settings.iuran_sampah + settings.iuran_keamanan;
  let generatedCount = 0;

  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO iuran_tagihan (kk_id, periode, nominal_kas, nominal_sampah, nominal_keamanan, total_tagihan, status)
    VALUES (?, ?, ?, ?, ?, ?, 'Belum Bayar')
  `);

  for (const kk of activeKks) {
    const info = insertStmt.run(
      kk.id,
      targetPeriode,
      settings.iuran_kas_rt,
      settings.iuran_sampah,
      settings.iuran_keamanan,
      total
    );
    if (info.changes > 0) {
      generatedCount++;
      const kepalaUser = db
        .prepare('SELECT no_wa FROM users WHERE kk_id = ? LIMIT 1')
        .get(kk.id) as { no_wa: string | null } | undefined;
      await sendWaNotification(
        kepalaUser?.no_wa || '-',
        kk.kepala_keluarga,
        'TAGIHAN_IURAN',
        `Yth. Bpk/Ibu ${kk.kepala_keluarga}, tagihan iuran RT periode ${targetPeriode} sebesar Rp ${total.toLocaleString('id-ID')} telah diterbitkan.`
      );
    }
  }

  res.status(201).json({
    periode: targetPeriode,
    generatedCount,
    totalActiveKk: activeKks.length,
  });
});

// FR-3.2 Warga unggah bukti transfer atau pilih bayar tunai
router.post('/tagihan/:id/bayar', requireAuth, upload.single('bukti'), (req: AuthRequest, res) => {
  const { id } = req.params;
  const { metode_bayar, catatan_warga } = req.body as { metode_bayar?: string; catatan_warga?: string };
  const db = getDb();
  const user = req.user!;

  const tagihan = db.prepare('SELECT * FROM iuran_tagihan WHERE id = ?').get(Number(id)) as
    | Record<string, any>
    | undefined;
  if (!tagihan) {
    res.status(404).json({ error: 'Tagihan tidak ditemukan.' });
    return;
  }

  if (user.role === 'WARGA' && user.kk_id !== tagihan.kk_id) {
    res.status(403).json({ error: 'Anda hanya dapat membayar tagihan KK Anda sendiri.' });
    return;
  }

  if (tagihan.status === 'Lunas') {
    res.status(400).json({ error: 'Tagihan ini sudah berstatus Lunas.' });
    return;
  }

  const buktiUrl = req.file ? `/uploads/${req.file.filename}` : tagihan.bukti_bayar_url || '';
  const metode = metode_bayar === 'Tunai' ? 'Tunai' : 'Transfer';

  db.prepare(
    `UPDATE iuran_tagihan SET
       status = 'Menunggu Verifikasi',
       metode_bayar = ?,
       bukti_bayar_url = ?,
       catatan_warga = ?,
       paid_at = datetime('now','localtime')
     WHERE id = ?`
  ).run(metode, buktiUrl, catatan_warga || '', Number(id));

  const updated = db.prepare('SELECT * FROM iuran_tagihan WHERE id = ?').get(Number(id));
  res.json({ item: updated });
});

// FR-3.2 Bendahara verifikasi pembayaran -> otomatis masuk buku kas
router.patch('/tagihan/:id/verifikasi', requireAuth, requireRoles('BENDAHARA', 'KETUA_RT'), async (req: AuthRequest, res) => {
  const { id } = req.params;
  const { action, catatan_bendahara } = req.body as { action: 'lunas' | 'tolak'; catatan_bendahara?: string };
  const db = getDb();

  const tagihan = db
    .prepare(
      `SELECT t.*, kk.kepala_keluarga,
              (SELECT no_wa FROM users WHERE kk_id = kk.id LIMIT 1) as warga_wa
       FROM iuran_tagihan t
       JOIN kartu_keluarga kk ON t.kk_id = kk.id
       WHERE t.id = ?`
    )
    .get(Number(id)) as Record<string, any> | undefined;

  if (!tagihan) {
    res.status(404).json({ error: 'Tagihan tidak ditemukan.' });
    return;
  }

  db.exec('BEGIN TRANSACTION');
  try {
    if (action === 'tolak') {
      db.prepare(
        `UPDATE iuran_tagihan SET
           status = 'Ditolak',
           catatan_bendahara = ?,
           verified_by = ?,
           verified_at = datetime('now','localtime')
         WHERE id = ?`
      ).run(catatan_bendahara || 'Bukti pembayaran tidak valid', req.user!.id, Number(id));
    } else {
      if (tagihan.status !== 'Lunas') {
        db.prepare(
          `UPDATE iuran_tagihan SET
             status = 'Lunas',
             metode_bayar = COALESCE(metode_bayar, 'Tunai'),
             catatan_bendahara = ?,
             verified_by = ?,
             verified_at = datetime('now','localtime'),
             paid_at = COALESCE(paid_at, datetime('now','localtime'))
           WHERE id = ?`
        ).run(catatan_bendahara || 'Terverifikasi oleh Bendahara', req.user!.id, Number(id));

        const existingKas = db.prepare('SELECT id FROM kas_transaksi WHERE tagihan_id = ?').get(Number(id));
        if (!existingKas) {
          db.prepare(
            `INSERT INTO kas_transaksi (tanggal, jenis, kategori, deskripsi, nominal, tagihan_id, created_by)
             VALUES (date('now','localtime'), 'Masuk', 'Iuran Bulanan Warga', ?, ?, ?, ?)`
          ).run(
            `Pembayaran Iuran Periode ${tagihan.periode} (${tagihan.kepala_keluarga})`,
            tagihan.total_tagihan,
            Number(id),
            req.user!.id
          );
        }
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  if (action === 'lunas') {
    await sendWaNotification(
      tagihan.warga_wa || '-',
      tagihan.kepala_keluarga,
      'IURAN_LUNAS',
      `Terima kasih ${tagihan.kepala_keluarga}, pembayaran iuran RT periode ${tagihan.periode} sebesar Rp ${Number(tagihan.total_tagihan).toLocaleString('id-ID')} telah diverifikasi LUNAS.`
    );
  }

  const updated = db.prepare('SELECT * FROM iuran_tagihan WHERE id = ?').get(Number(id));
  res.json({ item: updated });
});

// FR-3.3 Buku Kas Transaksi (Transparan untuk warga, CRUD pengeluaran oleh Bendahara)
router.get('/kas', requireAuth, (req, res) => {
  const db = getDb();
  const { jenis, dari, sampai } = req.query as Record<string, string | undefined>;
  let sql = `
    SELECT k.*, u.nama as dicatat_oleh
    FROM kas_transaksi k
    LEFT JOIN users u ON k.created_by = u.id
    WHERE 1=1
  `;
  const params: Array<string> = [];

  if (jenis) {
    sql += ' AND k.jenis = ?';
    params.push(jenis);
  }
  if (dari) {
    sql += ' AND k.tanggal >= ?';
    params.push(dari);
  }
  if (sampai) {
    sql += ' AND k.tanggal <= ?';
    params.push(sampai);
  }

  sql += ' ORDER BY k.tanggal DESC, k.id DESC';
  const items = db.prepare(sql).all(...params);
  res.json({ items });
});

router.post('/kas', requireAuth, requireRoles('BENDAHARA', 'KETUA_RT'), upload.single('nota'), (req: AuthRequest, res) => {
  const { tanggal, jenis, kategori, deskripsi, nominal } = req.body;
  if (!jenis || !kategori || !deskripsi || !nominal) {
    res.status(400).json({ error: 'Jenis, kategori, deskripsi, dan nominal wajib diisi.' });
    return;
  }

  const amount = Number(nominal);
  if (!Number.isFinite(amount) || amount <= 0) {
    res.status(400).json({ error: 'Nominal harus lebih dari 0.' });
    return;
  }

  const db = getDb();
  const notaUrl = req.file ? `/uploads/${req.file.filename}` : '';
  const result = db
    .prepare(
      `INSERT INTO kas_transaksi (tanggal, jenis, kategori, deskripsi, nominal, nota_url, created_by)
       VALUES (COALESCE(?, date('now','localtime')), ?, ?, ?, ?, ?, ?)`
    )
    .run(tanggal || null, jenis === 'Masuk' ? 'Masuk' : 'Keluar', kategori, deskripsi, amount, notaUrl, req.user!.id);

  const created = db.prepare('SELECT * FROM kas_transaksi WHERE id = ?').get(Number(result.lastInsertRowid));
  res.status(201).json({ item: created });
});

export default router;
