import { Router } from 'express';
import crypto from 'crypto';
import { getDb, getSettings } from '../db/database';
import { AuthRequest, asyncHandler, requireAuth, requireRoles } from '../middleware/auth';
import {
  generateAgendaSuratPdf,
  generateLampidPdf,
  generateLpjPdf,
  generatePengaduanInventarisPdf,
} from '../services/pdfService';
import {
  generateAgendaSuratExcel,
  generateLampidExcel,
  generateLpjExcel,
  generatePengaduanInventarisExcel,
} from '../services/excelService';

const router = Router();

function resolvePeriodRange(query: Record<string, string | undefined>): {
  periodeLabel: string;
  tanggalMulai: string;
  tanggalSelesai: string;
} {
  const now = new Date();
  const mode = query.periode || 'bulanan';
  const tahun = Number(query.tahun || now.getFullYear());

  if (query.dari && query.sampai) {
    return {
      periodeLabel: `${query.dari} s/d ${query.sampai}`,
      tanggalMulai: query.dari,
      tanggalSelesai: query.sampai,
    };
  }

  if (mode === 'tahunan') {
    return {
      periodeLabel: `Tahun ${tahun}`,
      tanggalMulai: `${tahun}-01-01`,
      tanggalSelesai: `${tahun}-12-31`,
    };
  }

  if (mode === 'triwulan') {
    const q = Math.min(4, Math.max(1, Number(query.triwulan || Math.ceil((now.getMonth() + 1) / 3))));
    const startMonth = (q - 1) * 3 + 1;
    const endMonth = startMonth + 2;
    const lastDay = new Date(tahun, endMonth, 0).getDate();
    return {
      periodeLabel: `Triwulan ${q} Tahun ${tahun}`,
      tanggalMulai: `${tahun}-${String(startMonth).padStart(2, '0')}-01`,
      tanggalSelesai: `${tahun}-${String(endMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
    };
  }

  const bulan = Math.min(12, Math.max(1, Number(query.bulan || now.getMonth() + 1)));
  const lastDay = new Date(tahun, bulan, 0).getDate();
  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  return {
    periodeLabel: `${monthNames[bulan - 1]} ${tahun}`,
    tanggalMulai: `${tahun}-${String(bulan).padStart(2, '0')}-01`,
    tanggalSelesai: `${tahun}-${String(bulan).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
  };
}

function getAppOrigin(req: AuthRequest): string {
  return process.env.PUBLIC_APP_URL || `${req.protocol}://${req.get('host')?.replace(':4000', ':5173')}`;
}

async function buildLampidData(query: Record<string, string | undefined>) {
  const db = getDb();
  const range = resolvePeriodRange(query);

  const items = await db.all<Record<string, any>>(
    `SELECT m.*, kk.no_kk, kk.alamat
     FROM mutasi_warga m
     LEFT JOIN kartu_keluarga kk ON m.kk_id = kk.id
     WHERE m.tanggal_kejadian >= ? AND m.tanggal_kejadian <= ?
     ORDER BY m.tanggal_kejadian ASC, m.id ASC`,
    range.tanggalMulai,
    range.tanggalSelesai
  );

  const totalKkAktif = (
    (await db.get<{ cnt: number }>("SELECT COUNT(*) as cnt FROM kartu_keluarga WHERE status_aktif = 'Aktif'")) || {
      cnt: 0,
    }
  ).cnt;
  const totalJiwaAktif = (
    (await db.get<{ cnt: number }>("SELECT COUNT(*) as cnt FROM warga WHERE status_hidup = 'Hidup'")) || { cnt: 0 }
  ).cnt;

  const summary = {
    lahir: items.filter((i) => i.jenis_mutasi === 'Lahir').length,
    mati: items.filter((i) => i.jenis_mutasi === 'Mati').length,
    pindah: items.filter((i) => i.jenis_mutasi === 'Pindah').length,
    datang: items.filter((i) => i.jenis_mutasi === 'Datang').length,
    totalKkAktif,
    totalJiwaAktif,
  };

  return { ...range, summary, items };
}

async function buildLpjData(query: Record<string, string | undefined>) {
  const db = getDb();
  const range = resolvePeriodRange(query);

  const beforeRow = (await db.get<{ saldo_awal: number }>(
    `SELECT
       COALESCE(SUM(CASE WHEN jenis = 'Masuk' THEN nominal ELSE 0 END), 0) -
       COALESCE(SUM(CASE WHEN jenis = 'Keluar' THEN nominal ELSE 0 END), 0) as saldo_awal
     FROM kas_transaksi
     WHERE tanggal < ?`,
    range.tanggalMulai
  )) || { saldo_awal: 0 };

  const transaksi = await db.all<Record<string, any>>(
    `SELECT * FROM kas_transaksi
     WHERE tanggal >= ? AND tanggal <= ?
     ORDER BY tanggal ASC, id ASC`,
    range.tanggalMulai,
    range.tanggalSelesai
  );

  const totalMasuk = transaksi.filter((t) => t.jenis === 'Masuk').reduce((acc, t) => acc + Number(t.nominal), 0);
  const totalKeluar = transaksi.filter((t) => t.jenis === 'Keluar').reduce((acc, t) => acc + Number(t.nominal), 0);
  const saldoAwal = beforeRow.saldo_awal || 0;
  const saldoAkhir = saldoAwal + totalMasuk - totalKeluar;

  const pemasukanMap = new Map<string, number>();
  for (const t of transaksi) {
    if (t.jenis === 'Masuk') {
      pemasukanMap.set(t.kategori, (pemasukanMap.get(t.kategori) || 0) + Number(t.nominal));
    }
  }
  const pemasukanKategori = Array.from(pemasukanMap.entries()).map(([kategori, total]) => ({ kategori, total }));
  const pengeluaran = transaksi.filter((t) => t.jenis === 'Keluar');

  const tunggakan = await db.all<Record<string, any>>(
    `SELECT t.*, kk.no_kk, kk.kepala_keluarga
     FROM iuran_tagihan t
     JOIN kartu_keluarga kk ON t.kk_id = kk.id
     WHERE t.status IN ('Belum Bayar', 'Ditolak', 'Menunggu Verifikasi')
     ORDER BY t.periode DESC, kk.kepala_keluarga ASC`
  );

  return {
    ...range,
    saldoAwal,
    totalMasuk,
    totalKeluar,
    saldoAkhir,
    pemasukanKategori,
    pengeluaran,
    transaksi,
    tunggakan,
  };
}

async function buildAgendaSuratData(query: Record<string, string | undefined>) {
  const db = getDb();
  const range = resolvePeriodRange(query);
  const { jenis_surat, arah } = query;

  let sql = `
    SELECT s.*, COALESCE(w.nama_lengkap, u.nama) as nama_pemohon
    FROM surat s
    LEFT JOIN warga w ON s.warga_id = w.id
    LEFT JOIN users u ON s.pemohon_user_id = u.id
    WHERE s.tanggal_surat >= ? AND s.tanggal_surat <= ?
  `;
  const params: Array<string> = [range.tanggalMulai, range.tanggalSelesai];
  if (jenis_surat) {
    sql += ' AND s.jenis_surat = ?';
    params.push(jenis_surat);
  }
  if (arah) {
    sql += ' AND s.arah = ?';
    params.push(arah);
  }
  sql += ' ORDER BY s.tanggal_surat ASC, s.id ASC';

  const items = await db.all<Record<string, any>>(sql, ...params);
  return { ...range, items };
}

async function buildPengaduanInventarisData(query: Record<string, string | undefined>) {
  const db = getDb();
  const range = resolvePeriodRange(query);

  const pengaduanItems = await db.all<Record<string, any>>(
    `SELECT * FROM pengaduan
     WHERE SUBSTR(created_at, 1, 10) >= ? AND SUBSTR(created_at, 1, 10) <= ?
     ORDER BY id DESC`,
    range.tanggalMulai,
    range.tanggalSelesai
  );

  const pengaduanSummary = {
    total: pengaduanItems.length,
    selesai: pengaduanItems.filter((a) => a.status === 'Selesai').length,
    diproses: pengaduanItems.filter((a) => a.status === 'Diproses').length,
    menunggu: pengaduanItems.filter((a) => a.status === 'Menunggu').length,
    darurat: pengaduanItems.filter((a) => a.is_darurat === 1).length,
  };

  const inventarisItems = await db.all<Record<string, any>>('SELECT * FROM inventaris ORDER BY kode_aset ASC');

  return { ...range, pengaduanSummary, pengaduanItems, inventarisItems };
}

async function registerReportSignature(
  jenis_laporan: 'LAMPID' | 'LPJ_KEUANGAN' | 'AGENDA_SURAT' | 'PENGADUAN_INVENTARIS',
  judul: string,
  periodeLabel: string,
  tanggalMulai: string,
  tanggalSelesai: string,
  ringkasan: unknown,
  signer: string,
  signerTitle: string,
  userId: number,
  isPublic: boolean
): Promise<string> {
  const db = getDb();
  const qrToken = crypto.randomBytes(12).toString('hex');
  await db.run(
    `INSERT INTO laporan_publikasi (
       jenis_laporan, judul, periode_label, tanggal_mulai, tanggal_selesai,
       qr_token, ringkasan_json, ditandatangani_oleh, jabatan_penandatangan, published_by, is_public
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    jenis_laporan,
    judul,
    periodeLabel,
    tanggalMulai,
    tanggalSelesai,
    qrToken,
    JSON.stringify(ringkasan),
    signer,
    signerTitle,
    userId,
    isPublic ? 1 : 0
  );
  return qrToken;
}

// Preview routes
router.get(
  '/lampid',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT', 'BENDAHARA', 'RW'),
  asyncHandler(async (req, res) => {
    res.json(await buildLampidData(req.query as Record<string, string | undefined>));
  })
);

router.get(
  '/lpj',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await buildLpjData(req.query as Record<string, string | undefined>));
  })
);

router.get(
  '/agenda-surat',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT', 'RW'),
  asyncHandler(async (req, res) => {
    res.json(await buildAgendaSuratData(req.query as Record<string, string | undefined>));
  })
);

router.get(
  '/pengaduan-inventaris',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT', 'BENDAHARA', 'RW'),
  asyncHandler(async (req, res) => {
    res.json(await buildPengaduanInventarisData(req.query as Record<string, string | undefined>));
  })
);

// PDF exports with QR Digital Signature
router.get(
  '/lampid/pdf',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT', 'RW'),
  asyncHandler(async (req: AuthRequest, res) => {
    const settings = await getSettings();
    const data = await buildLampidData(req.query as Record<string, string | undefined>);
    const qrToken = await registerReportSignature(
      'LAMPID',
      `Laporan LAMPID ${data.periodeLabel}`,
      data.periodeLabel,
      data.tanggalMulai,
      data.tanggalSelesai,
      data.summary,
      settings.ketua_nama,
      `Ketua RT ${settings.rt_nomor} / RW ${settings.rw_nomor}`,
      req.user!.id,
      false
    );
    const buf = await generateLampidPdf(data, settings, `${getAppOrigin(req)}/verifikasi/${qrToken}`, qrToken);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="LAMPID-${data.periodeLabel.replace(/\s+/g, '_')}.pdf"`);
    res.send(buf);
  })
);

router.get(
  '/lpj/pdf',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const settings = await getSettings();
    const data = await buildLpjData(req.query as Record<string, string | undefined>);
    const qrToken = await registerReportSignature(
      'LPJ_KEUANGAN',
      `LPJ Keuangan ${data.periodeLabel}`,
      data.periodeLabel,
      data.tanggalMulai,
      data.tanggalSelesai,
      { saldoAwal: data.saldoAwal, totalMasuk: data.totalMasuk, totalKeluar: data.totalKeluar, saldoAkhir: data.saldoAkhir },
      settings.bendahara_nama,
      `Bendahara RT ${settings.rt_nomor} / RW ${settings.rw_nomor}`,
      req.user!.id,
      false
    );
    const buf = await generateLpjPdf(data, settings, `${getAppOrigin(req)}/verifikasi/${qrToken}`, qrToken);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="LPJ-Keuangan-${data.periodeLabel.replace(/\s+/g, '_')}.pdf"`);
    res.send(buf);
  })
);

router.get(
  '/agenda-surat/pdf',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT', 'RW'),
  asyncHandler(async (req: AuthRequest, res) => {
    const settings = await getSettings();
    const data = await buildAgendaSuratData(req.query as Record<string, string | undefined>);
    const qrToken = await registerReportSignature(
      'AGENDA_SURAT',
      `Buku Agenda Surat ${data.periodeLabel}`,
      data.periodeLabel,
      data.tanggalMulai,
      data.tanggalSelesai,
      { totalSurat: data.items.length },
      settings.sekretaris_nama,
      `Sekretaris RT ${settings.rt_nomor} / RW ${settings.rw_nomor}`,
      req.user!.id,
      false
    );
    const buf = await generateAgendaSuratPdf(data, settings, `${getAppOrigin(req)}/verifikasi/${qrToken}`, qrToken);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="Buku-Agenda-Surat-${data.periodeLabel.replace(/\s+/g, '_')}.pdf"`);
    res.send(buf);
  })
);

router.get(
  '/pengaduan-inventaris/pdf',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT', 'RW'),
  asyncHandler(async (req: AuthRequest, res) => {
    const settings = await getSettings();
    const data = await buildPengaduanInventarisData(req.query as Record<string, string | undefined>);
    const qrToken = await registerReportSignature(
      'PENGADUAN_INVENTARIS',
      `Laporan Aduan & Inventaris ${data.periodeLabel}`,
      data.periodeLabel,
      data.tanggalMulai,
      data.tanggalSelesai,
      data.pengaduanSummary,
      settings.ketua_nama,
      `Ketua RT ${settings.rt_nomor} / RW ${settings.rw_nomor}`,
      req.user!.id,
      false
    );
    const buf = await generatePengaduanInventarisPdf(data, settings, `${getAppOrigin(req)}/verifikasi/${qrToken}`, qrToken);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="Laporan-Aduan-Inventaris-${data.periodeLabel.replace(/\s+/g, '_')}.pdf"`);
    res.send(buf);
  })
);

// Excel exports (.xlsx)
router.get(
  '/lampid/excel',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT', 'RW'),
  asyncHandler(async (req, res) => {
    const settings = await getSettings();
    const data = await buildLampidData(req.query as Record<string, string | undefined>);
    const buf = await generateLampidExcel(data, settings);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="LAMPID-${data.periodeLabel.replace(/\s+/g, '_')}.xlsx"`);
    res.send(buf);
  })
);

router.get(
  '/lpj/excel',
  requireAuth,
  asyncHandler(async (req, res) => {
    const settings = await getSettings();
    const data = await buildLpjData(req.query as Record<string, string | undefined>);
    const buf = await generateLpjExcel(data, settings);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="LPJ-Keuangan-${data.periodeLabel.replace(/\s+/g, '_')}.xlsx"`);
    res.send(buf);
  })
);

router.get(
  '/agenda-surat/excel',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT', 'RW'),
  asyncHandler(async (req, res) => {
    const settings = await getSettings();
    const data = await buildAgendaSuratData(req.query as Record<string, string | undefined>);
    const buf = await generateAgendaSuratExcel(data, settings);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="Buku-Agenda-Surat-${data.periodeLabel.replace(/\s+/g, '_')}.xlsx"`);
    res.send(buf);
  })
);

router.get(
  '/pengaduan-inventaris/excel',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT', 'RW'),
  asyncHandler(async (req, res) => {
    const settings = await getSettings();
    const data = await buildPengaduanInventarisData(req.query as Record<string, string | undefined>);
    const buf = await generatePengaduanInventarisExcel(data, settings);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="Laporan-Aduan-Inventaris-${data.periodeLabel.replace(/\s+/g, '_')}.xlsx"`);
    res.send(buf);
  })
);

// Publikasi Laporan
router.get(
  '/publikasi',
  requireAuth,
  asyncHandler(async (_req, res) => {
    const db = getDb();
    const items = await db.all('SELECT * FROM laporan_publikasi WHERE is_public = 1 ORDER BY id DESC LIMIT 20');
    res.json({ items });
  })
);

router.post(
  '/publikasi',
  requireAuth,
  requireRoles('BENDAHARA', 'SEKRETARIS', 'KETUA_RT'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { jenis_laporan, query } = req.body as {
      jenis_laporan: 'LAMPID' | 'LPJ_KEUANGAN' | 'AGENDA_SURAT' | 'PENGADUAN_INVENTARIS';
      query?: Record<string, string | undefined>;
    };

    const db = getDb();
    const settings = await getSettings();
    const q = query || {};

    let judul = '';
    let periodeLabel = '';
    let tanggalMulai = '';
    let tanggalSelesai = '';
    let ringkasan: unknown = {};
    let signer = settings.ketua_nama;
    let signerTitle = `Ketua RT ${settings.rt_nomor} / RW ${settings.rw_nomor}`;

    if (jenis_laporan === 'LPJ_KEUANGAN') {
      const data = await buildLpjData(q);
      judul = `LPJ Keuangan ${data.periodeLabel}`;
      periodeLabel = data.periodeLabel;
      tanggalMulai = data.tanggalMulai;
      tanggalSelesai = data.tanggalSelesai;
      ringkasan = {
        saldoAwal: data.saldoAwal,
        totalMasuk: data.totalMasuk,
        totalKeluar: data.totalKeluar,
        saldoAkhir: data.saldoAkhir,
        jumlahTunggakan: data.tunggakan.length,
      };
      signer = settings.bendahara_nama;
      signerTitle = `Bendahara RT ${settings.rt_nomor} / RW ${settings.rw_nomor}`;
    } else if (jenis_laporan === 'LAMPID') {
      const data = await buildLampidData(q);
      judul = `Laporan LAMPID ${data.periodeLabel}`;
      periodeLabel = data.periodeLabel;
      tanggalMulai = data.tanggalMulai;
      tanggalSelesai = data.tanggalSelesai;
      ringkasan = data.summary;
    } else if (jenis_laporan === 'AGENDA_SURAT') {
      const data = await buildAgendaSuratData(q);
      judul = `Buku Agenda Surat ${data.periodeLabel}`;
      periodeLabel = data.periodeLabel;
      tanggalMulai = data.tanggalMulai;
      tanggalSelesai = data.tanggalSelesai;
      ringkasan = { totalSurat: data.items.length };
      signer = settings.sekretaris_nama;
      signerTitle = `Sekretaris RT ${settings.rt_nomor} / RW ${settings.rw_nomor}`;
    } else {
      const data = await buildPengaduanInventarisData(q);
      judul = `Laporan Aduan & Kondisi Inventaris ${data.periodeLabel}`;
      periodeLabel = data.periodeLabel;
      tanggalMulai = data.tanggalMulai;
      tanggalSelesai = data.tanggalSelesai;
      ringkasan = data.pengaduanSummary;
    }

    const qrToken = await registerReportSignature(
      jenis_laporan,
      judul,
      periodeLabel,
      tanggalMulai,
      tanggalSelesai,
      ringkasan,
      signer,
      signerTitle,
      req.user!.id,
      true
    );

    const item = await db.get('SELECT * FROM laporan_publikasi WHERE qr_token = ?', qrToken);
    res.status(201).json({ item });
  })
);

// Log Notifikasi WhatsApp Gateway
router.get(
  '/notifikasi-wa',
  requireAuth,
  requireRoles('KETUA_RT', 'SEKRETARIS', 'BENDAHARA'),
  asyncHandler(async (_req, res) => {
    const db = getDb();
    const items = await db.all('SELECT * FROM notifikasi_wa_log ORDER BY id DESC LIMIT 50');
    res.json({ items });
  })
);

export default router;
