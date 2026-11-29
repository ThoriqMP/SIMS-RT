import ExcelJS from 'exceljs';
import { RtSettings } from '../types';

function styleHeaderRow(row: ExcelJS.Row): void {
  row.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  row.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1931C4' },
  };
  row.alignment = { vertical: 'middle', horizontal: 'left' };
  row.height = 22;
}

export async function generateLampidExcel(
  report: {
    periodeLabel: string;
    tanggalMulai: string;
    tanggalSelesai: string;
    summary: { lahir: number; mati: number; pindah: number; datang: number; totalJiwaAktif: number; totalKkAktif: number };
    items: Array<Record<string, any>>;
  },
  settings: RtSettings
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const wsSummary = wb.addWorksheet('Ringkasan LAMPID');
  wsSummary.addRow([`LAPORAN MUTASI KEPENDUDUKAN (LAMPID) - ${settings.nama_rt}`]).font = { bold: true, size: 13 };
  wsSummary.addRow([`Periode: ${report.periodeLabel} (${report.tanggalMulai} s/d ${report.tanggalSelesai})`]);
  wsSummary.addRow([]);
  const hdr = wsSummary.addRow(['Indikator', 'Jumlah']);
  styleHeaderRow(hdr);
  wsSummary.addRow(['Lahir (L)', report.summary.lahir]);
  wsSummary.addRow(['Mati (M)', report.summary.mati]);
  wsSummary.addRow(['Pindah Keluar (P)', report.summary.pindah]);
  wsSummary.addRow(['Datang / Pendatang Baru (D)', report.summary.datang]);
  wsSummary.addRow(['Total KK Aktif', report.summary.totalKkAktif]);
  wsSummary.addRow(['Total Jiwa Aktif', report.summary.totalJiwaAktif]);
  wsSummary.columns = [{ width: 32 }, { width: 16 }];

  const wsDetail = wb.addWorksheet('Detail Mutasi');
  const dHdr = wsDetail.addRow(['No', 'Tanggal Kejadian', 'Nama Warga', 'NIK', 'L/P', 'Jenis Mutasi', 'Keterangan', 'Dokumen Pendukung']);
  styleHeaderRow(dHdr);
  report.items.forEach((m, i) => {
    wsDetail.addRow([
      i + 1,
      m.tanggal_kejadian,
      m.nama_warga,
      m.nik_warga || '-',
      m.jenis_kelamin || '-',
      m.jenis_mutasi,
      m.keterangan,
      m.dokumen_pendukung || '-',
    ]);
  });
  wsDetail.columns = [
    { width: 6 },
    { width: 16 },
    { width: 24 },
    { width: 20 },
    { width: 8 },
    { width: 14 },
    { width: 38 },
    { width: 28 },
  ];

  const arr = await wb.xlsx.writeBuffer();
  return Buffer.from(arr);
}

export async function generateLpjExcel(
  report: {
    periodeLabel: string;
    tanggalMulai: string;
    tanggalSelesai: string;
    saldoAwal: number;
    totalMasuk: number;
    totalKeluar: number;
    saldoAkhir: number;
    transaksi: Array<Record<string, any>>;
    tunggakan: Array<Record<string, any>>;
  },
  settings: RtSettings
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const wsRingkasan = wb.addWorksheet('Ringkasan LPJ');
  wsRingkasan.addRow([`LPJ KEUANGAN - ${settings.nama_rt}`]).font = { bold: true, size: 13 };
  wsRingkasan.addRow([`Periode: ${report.periodeLabel} (${report.tanggalMulai} s/d ${report.tanggalSelesai})`]);
  wsRingkasan.addRow([]);
  styleHeaderRow(wsRingkasan.addRow(['Pos Keuangan', 'Nominal (Rp)']));
  wsRingkasan.addRow(['Saldo Awal', report.saldoAwal]);
  wsRingkasan.addRow(['Total Pemasukan', report.totalMasuk]);
  wsRingkasan.addRow(['Total Pengeluaran', report.totalKeluar]);
  wsRingkasan.addRow(['Saldo Akhir', report.saldoAkhir]);
  wsRingkasan.columns = [{ width: 30 }, { width: 20 }];

  const wsKas = wb.addWorksheet('Buku Kas Transaksi');
  styleHeaderRow(wsKas.addRow(['No', 'Tanggal', 'Jenis', 'Kategori', 'Deskripsi', 'Nominal (Rp)']));
  report.transaksi.forEach((t, i) => {
    wsKas.addRow([i + 1, t.tanggal, t.jenis, t.kategori, t.deskripsi, t.nominal]);
  });
  wsKas.columns = [{ width: 6 }, { width: 14 }, { width: 10 }, { width: 24 }, { width: 40 }, { width: 18 }];

  const wsTunggakan = wb.addWorksheet('Rekap Tunggakan');
  styleHeaderRow(wsTunggakan.addRow(['No', 'No KK', 'Kepala Keluarga', 'Periode', 'Status', 'Total Tagihan (Rp)']));
  report.tunggakan.forEach((t, i) => {
    wsTunggakan.addRow([i + 1, t.no_kk, t.kepala_keluarga, t.periode, t.status, t.total_tagihan]);
  });
  wsTunggakan.columns = [{ width: 6 }, { width: 20 }, { width: 26 }, { width: 12 }, { width: 20 }, { width: 20 }];

  const arr = await wb.xlsx.writeBuffer();
  return Buffer.from(arr);
}

export async function generateAgendaSuratExcel(
  report: {
    periodeLabel: string;
    items: Array<Record<string, any>>;
  },
  settings: RtSettings
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Buku Agenda Surat');
  ws.addRow([`BUKU AGENDA SURAT DIGITAL - ${settings.nama_rt} (${report.periodeLabel})`]).font = { bold: true, size: 13 };
  ws.addRow([]);
  styleHeaderRow(ws.addRow(['No', 'Tanggal', 'Arah', 'Nomor Surat', 'Jenis Surat', 'Pemohon / Asal', 'Keperluan', 'Status']));
  report.items.forEach((s, i) => {
    ws.addRow([
      i + 1,
      s.tanggal_surat,
      s.arah,
      s.nomor_surat || '-',
      s.jenis_surat,
      s.nama_pemohon || s.pengirim_asal || '-',
      s.keperluan,
      s.status,
    ]);
  });
  ws.columns = [
    { width: 6 },
    { width: 14 },
    { width: 10 },
    { width: 26 },
    { width: 24 },
    { width: 24 },
    { width: 38 },
    { width: 15 },
  ];
  const arr = await wb.xlsx.writeBuffer();
  return Buffer.from(arr);
}

export async function generatePengaduanInventarisExcel(
  report: {
    periodeLabel: string;
    pengaduanItems: Array<Record<string, any>>;
    inventarisItems: Array<Record<string, any>>;
  },
  settings: RtSettings
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const wsAduan = wb.addWorksheet('Rekap Pengaduan');
  wsAduan.addRow([`REKAP PENGADUAN WARGA - ${settings.nama_rt} (${report.periodeLabel})`]).font = { bold: true, size: 13 };
  wsAduan.addRow([]);
  styleHeaderRow(wsAduan.addRow(['No', 'Tanggal', 'Pelapor', 'Kategori', 'Judul', 'Lokasi', 'Darurat', 'Status', 'Tanggapan']));
  report.pengaduanItems.forEach((a, i) => {
    wsAduan.addRow([
      i + 1,
      a.created_at,
      a.nama_pelapor,
      a.kategori,
      a.judul,
      a.lokasi,
      a.is_darurat ? 'YA' : 'Tidak',
      a.status,
      a.tanggapan || '-',
    ]);
  });
  wsAduan.columns = [
    { width: 6 },
    { width: 18 },
    { width: 20 },
    { width: 18 },
    { width: 28 },
    { width: 26 },
    { width: 10 },
    { width: 14 },
    { width: 34 },
  ];

  const wsInv = wb.addWorksheet('Kondisi Inventaris');
  styleHeaderRow(wsInv.addRow(['Kode Aset', 'Nama Barang', 'Kategori', 'Total', 'Tersedia', 'Kondisi', 'Lokasi Penyimpanan', 'Keterangan']));
  report.inventarisItems.forEach((inv) => {
    wsInv.addRow([
      inv.kode_aset,
      inv.nama_barang,
      inv.kategori,
      inv.jumlah_total,
      inv.stok_tersedia,
      inv.kondisi,
      inv.lokasi_penyimpanan,
      inv.keterangan || '-',
    ]);
  });
  wsInv.columns = [
    { width: 14 },
    { width: 28 },
    { width: 18 },
    { width: 10 },
    { width: 10 },
    { width: 16 },
    { width: 24 },
    { width: 32 },
  ];
  const arr = await wb.xlsx.writeBuffer();
  return Buffer.from(arr);
}
