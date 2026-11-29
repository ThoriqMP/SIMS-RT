import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { RtSettings } from '../types';

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}

function formatDateId(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  const parsed = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

async function qrDataBuffer(url: string): Promise<Buffer> {
  const dataUrl = await QRCode.toDataURL(url, { width: 140, margin: 1 });
  const base64 = dataUrl.split(',')[1];
  return Buffer.from(base64, 'base64');
}

function drawKopSurat(doc: PDFKit.PDFDocument, settings: RtSettings): void {
  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .text(`PEMERINTAH ${settings.kota.toUpperCase()}`, { align: 'center' })
    .fontSize(11)
    .text(`KECAMATAN ${settings.kecamatan.toUpperCase()} • KELURAHAN ${settings.kelurahan.toUpperCase()}`, {
      align: 'center',
    })
    .fontSize(13)
    .text(`RUKUN TETANGGA ${settings.rt_nomor} / RUKUN WARGA ${settings.rw_nomor}`, { align: 'center' })
    .font('Helvetica')
    .fontSize(9)
    .text(`Sekretariat: ${settings.alamat_sekretariat}`, { align: 'center' });

  const y = doc.y + 6;
  doc.moveTo(50, y).lineTo(545, y).lineWidth(2).stroke('#1e293b');
  doc.moveTo(50, y + 3).lineTo(545, y + 3).lineWidth(0.75).stroke('#1e293b');
  doc.moveDown(1.2);
}

async function drawSignatureBlock(
  doc: PDFKit.PDFDocument,
  settings: RtSettings,
  signerName: string,
  signerTitle: string,
  verifyUrl: string,
  qrToken: string
): Promise<void> {
  if (doc.y > 640) {
    doc.addPage();
  }
  doc.moveDown(1.5);
  const startY = doc.y;
  const rightX = 330;

  doc
    .font('Helvetica')
    .fontSize(10)
    .text(`${settings.kota}, ${formatDateId(new Date().toISOString().slice(0, 10))}`, rightX, startY)
    .text(signerTitle, rightX, startY + 15);

  const qrBuf = await qrDataBuffer(verifyUrl);
  doc.image(qrBuf, rightX, startY + 34, { width: 78, height: 78 });

  doc
    .font('Helvetica-Bold')
    .fontSize(10)
    .text(signerName, rightX, startY + 118, { underline: true });

  doc
    .font('Helvetica')
    .fontSize(8)
    .fillColor('#475569')
    .text(`Ditandatangani secara digital (SIM-RT)`, 50, startY + 45)
    .text(`Token Verifikasi: ${qrToken}`, 50, startY + 58)
    .text(`Pindai QR Code atau kunjungi halaman verifikasi resmi`, 50, startY + 71)
    .text(`untuk memastikan keabsahan dokumen ini.`, 50, startY + 83)
    .fillColor('#0f172a');
}

function collectPdfBuffer(buildFn: (doc: PDFKit.PDFDocument) => Promise<void>): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    buildFn(doc)
      .then(() => doc.end())
      .catch(reject);
  });
}

export async function generateSuratPdf(
  surat: Record<string, any>,
  warga: Record<string, any> | undefined,
  kk: Record<string, any> | undefined,
  settings: RtSettings,
  verifyUrl: string
): Promise<Buffer> {
  return collectPdfBuffer(async (doc) => {
    drawKopSurat(doc, settings);

    const title = `SURAT ${String(surat.jenis_surat || 'PENGANTAR').toUpperCase()}`;
    doc.font('Helvetica-Bold').fontSize(13).text(title, { align: 'center', underline: true });
    doc
      .font('Helvetica')
      .fontSize(10)
      .text(`Nomor: ${surat.nomor_surat || 'DRAFT-BELUM-BERNOMOR'}`, { align: 'center' });
    doc.moveDown(1.4);

    doc
      .font('Helvetica')
      .fontSize(10.5)
      .text(
        `Yang bertanda tangan di bawah ini, Ketua RT ${settings.rt_nomor} / RW ${settings.rw_nomor} Kelurahan ${settings.kelurahan}, Kecamatan ${settings.kecamatan}, ${settings.kota}, menerangkan dengan sesungguhnya bahwa:`,
        { align: 'justify', lineGap: 3 }
      );
    doc.moveDown(0.8);

    const rows: Array<[string, string]> = [
      ['Nama Lengkap', warga?.nama_lengkap || surat.nama_pemohon || '-'],
      ['NIK', warga?.nik || '-'],
      ['Nomor KK', kk?.no_kk || '-'],
      [
        'Tempat / Tgl. Lahir',
        warga ? `${warga.tempat_lahir}, ${formatDateId(warga.tanggal_lahir)}` : '-',
      ],
      ['Jenis Kelamin', warga?.jenis_kelamin === 'P' ? 'Perempuan' : warga?.jenis_kelamin === 'L' ? 'Laki-laki' : '-'],
      ['Agama', warga?.agama || '-'],
      ['Pekerjaan', warga?.pekerjaan || '-'],
      ['Status Hunian', kk?.status_hunian || '-'],
      ['Alamat', kk?.alamat || settings.alamat_sekretariat],
    ];

    for (const [label, val] of rows) {
      const y = doc.y;
      doc.font('Helvetica').fontSize(10.5).text(label, 70, y, { width: 140 });
      doc.text(':', 210, y, { width: 10 });
      doc.font('Helvetica-Bold').text(String(val), 225, y, { width: 300 });
      doc.moveDown(0.35);
    }

    doc.moveDown(0.8);
    doc
      .font('Helvetica')
      .fontSize(10.5)
      .text('Adalah benar warga yang berdomisili di lingkungan kami. Surat ini diterbitkan untuk keperluan:', {
        align: 'justify',
        lineGap: 3,
      });
    doc.moveDown(0.4);
    doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .text(`"${surat.keperluan}"`, 70, doc.y, { width: 450 });

    if (surat.keterangan) {
      doc.moveDown(0.5);
      doc.font('Helvetica').fontSize(10).text(`Catatan Tambahan: ${surat.keterangan}`, 50, doc.y);
    }

    doc.moveDown(1);
    doc
      .font('Helvetica')
      .fontSize(10.5)
      .text(
        'Demikian surat keterangan/pengantar ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.',
        { align: 'justify', lineGap: 3 }
      );

    await drawSignatureBlock(
      doc,
      settings,
      settings.ketua_nama,
      `Ketua RT ${settings.rt_nomor} / RW ${settings.rw_nomor}`,
      verifyUrl,
      surat.qr_token || 'DRAFT'
    );
  });
}

export async function generateLampidPdf(
  report: {
    periodeLabel: string;
    tanggalMulai: string;
    tanggalSelesai: string;
    summary: { lahir: number; mati: number; pindah: number; datang: number; totalJiwaAktif: number; totalKkAktif: number };
    items: Array<Record<string, any>>;
  },
  settings: RtSettings,
  verifyUrl: string,
  qrToken: string
): Promise<Buffer> {
  return collectPdfBuffer(async (doc) => {
    drawKopSurat(doc, settings);
    doc.font('Helvetica-Bold').fontSize(13).text('LAPORAN MUTASI KEPENDUDUKAN (LAMPID)', { align: 'center' });
    doc
      .font('Helvetica')
      .fontSize(10)
      .text(`Periode: ${report.periodeLabel} (${formatDateId(report.tanggalMulai)} s/d ${formatDateId(report.tanggalSelesai)})`, {
        align: 'center',
      });
    doc.moveDown(1);

    // Summary table
    doc.font('Helvetica-Bold').fontSize(11).text('1. Ringkasan Statistik LAMPID');
    doc.moveDown(0.4);
    const statItems = [
      ['Lahir (L)', String(report.summary.lahir)],
      ['Mati (M)', String(report.summary.mati)],
      ['Pindah Keluar (P)', String(report.summary.pindah)],
      ['Datang / Pendatang (D)', String(report.summary.datang)],
      ['Total KK Aktif Saat Ini', String(report.summary.totalKkAktif)],
      ['Total Jiwa Aktif Saat Ini', String(report.summary.totalJiwaAktif)],
    ];
    for (const [k, v] of statItems) {
      const y = doc.y;
      doc.font('Helvetica').fontSize(10).text(k, 60, y, { width: 200 });
      doc.font('Helvetica-Bold').text(`: ${v}`, 260, y);
      doc.moveDown(0.3);
    }

    doc.moveDown(0.8);
    doc.font('Helvetica-Bold').fontSize(11).text('2. Rincian Catatan Mutasi Warga');
    doc.moveDown(0.4);

    if (report.items.length === 0) {
      doc.font('Helvetica-Oblique').fontSize(10).text('Tidak ada catatan mutasi warga pada periode ini.');
    } else {
      const colWidths = [30, 85, 130, 65, 185];
      const headers = ['No', 'Tanggal', 'Nama Warga', 'Mutasi', 'Keterangan & Dokumen'];
      let y = doc.y;
      doc.font('Helvetica-Bold').fontSize(9);
      let x = 50;
      headers.forEach((h, idx) => {
        doc.text(h, x, y, { width: colWidths[idx] });
        x += colWidths[idx];
      });
      doc.moveTo(50, y + 13).lineTo(545, y + 13).lineWidth(0.7).stroke('#94a3b8');
      doc.moveDown(0.8);

      doc.font('Helvetica').fontSize(9);
      report.items.forEach((item, idx) => {
        if (doc.y > 700) doc.addPage();
        const rowY = doc.y;
        let rx = 50;
        const vals = [
          String(idx + 1),
          item.tanggal_kejadian || '-',
          item.nama_warga || '-',
          item.jenis_mutasi || '-',
          `${item.keterangan || '-'}${item.dokumen_pendukung ? ` (${item.dokumen_pendukung})` : ''}`,
        ];
        vals.forEach((val, cIdx) => {
          doc.text(val, rx, rowY, { width: colWidths[cIdx] - 4 });
          rx += colWidths[cIdx];
        });
        doc.moveDown(0.9);
      });
    }

    await drawSignatureBlock(
      doc,
      settings,
      settings.ketua_nama,
      `Mengetahui, Ketua RT ${settings.rt_nomor} / RW ${settings.rw_nomor}`,
      verifyUrl,
      qrToken
    );
  });
}

export async function generateLpjPdf(
  report: {
    periodeLabel: string;
    tanggalMulai: string;
    tanggalSelesai: string;
    saldoAwal: number;
    totalMasuk: number;
    totalKeluar: number;
    saldoAkhir: number;
    pemasukanKategori: Array<{ kategori: string; total: number }>;
    pengeluaran: Array<Record<string, any>>;
    tunggakan: Array<Record<string, any>>;
  },
  settings: RtSettings,
  verifyUrl: string,
  qrToken: string
): Promise<Buffer> {
  return collectPdfBuffer(async (doc) => {
    drawKopSurat(doc, settings);
    doc.font('Helvetica-Bold').fontSize(13).text('LAPORAN PERTANGGUNGJAWABAN (LPJ) KEUANGAN RT', { align: 'center' });
    doc
      .font('Helvetica')
      .fontSize(10)
      .text(`Periode: ${report.periodeLabel} (${formatDateId(report.tanggalMulai)} s/d ${formatDateId(report.tanggalSelesai)})`, {
        align: 'center',
      });
    doc.moveDown(1);

    doc.font('Helvetica-Bold').fontSize(11).text('1. Ringkasan Neraca Kas');
    doc.moveDown(0.4);
    const summaryRows = [
      ['Saldo Awal Sebelum Periode', formatRupiah(report.saldoAwal)],
      ['Total Pemasukan Periode Ini', formatRupiah(report.totalMasuk)],
      ['Total Pengeluaran Periode Ini', formatRupiah(report.totalKeluar)],
      ['Saldo Akhir Kas RT', formatRupiah(report.saldoAkhir)],
    ];
    for (const [label, val] of summaryRows) {
      const y = doc.y;
      doc.font('Helvetica').fontSize(10).text(label, 60, y, { width: 220 });
      doc.font('Helvetica-Bold').text(`: ${val}`, 280, y);
      doc.moveDown(0.3);
    }

    doc.moveDown(0.7);
    doc.font('Helvetica-Bold').fontSize(11).text('2. Pemasukan per Kategori');
    doc.moveDown(0.3);
    if (report.pemasukanKategori.length === 0) {
      doc.font('Helvetica-Oblique').fontSize(9.5).text('Tidak ada pemasukan pada periode ini.');
    } else {
      for (const row of report.pemasukanKategori) {
        const y = doc.y;
        doc.font('Helvetica').fontSize(9.5).text(`• ${row.kategori}`, 60, y, { width: 220 });
        doc.font('Helvetica-Bold').text(formatRupiah(row.total), 280, y);
        doc.moveDown(0.3);
      }
    }

    doc.moveDown(0.7);
    doc.font('Helvetica-Bold').fontSize(11).text('3. Rincian Pengeluaran Operasional');
    doc.moveDown(0.3);
    if (report.pengeluaran.length === 0) {
      doc.font('Helvetica-Oblique').fontSize(9.5).text('Tidak ada pengeluaran pada periode ini.');
    } else {
      for (const item of report.pengeluaran) {
        if (doc.y > 700) doc.addPage();
        const y = doc.y;
        doc.font('Helvetica').fontSize(9).text(`${item.tanggal} | ${item.kategori}`, 60, y, { width: 170 });
        doc.text(item.deskripsi, 235, y, { width: 210 });
        doc.font('Helvetica-Bold').text(formatRupiah(item.nominal), 450, y, { width: 95, align: 'right' });
        doc.moveDown(0.6);
      }
    }

    doc.moveDown(0.7);
    doc.font('Helvetica-Bold').fontSize(11).text('4. Rekapitulasi Tunggakan Iuran KK');
    doc.moveDown(0.3);
    if (report.tunggakan.length === 0) {
      doc.font('Helvetica-Oblique').fontSize(9.5).text('Tidak ada tunggakan iuran.');
    } else {
      for (const t of report.tunggakan) {
        if (doc.y > 700) doc.addPage();
        const y = doc.y;
        doc.font('Helvetica').fontSize(9).text(`${t.kepala_keluarga} (${t.periode})`, 60, y, { width: 240 });
        doc.text(t.status, 305, y, { width: 120 });
        doc.font('Helvetica-Bold').text(formatRupiah(t.total_tagihan), 430, y, { width: 115, align: 'right' });
        doc.moveDown(0.5);
      }
    }

    await drawSignatureBlock(
      doc,
      settings,
      settings.bendahara_nama,
      `Bendahara RT ${settings.rt_nomor} / RW ${settings.rw_nomor}`,
      verifyUrl,
      qrToken
    );
  });
}

export async function generateAgendaSuratPdf(
  report: {
    periodeLabel: string;
    tanggalMulai: string;
    tanggalSelesai: string;
    items: Array<Record<string, any>>;
  },
  settings: RtSettings,
  verifyUrl: string,
  qrToken: string
): Promise<Buffer> {
  return collectPdfBuffer(async (doc) => {
    drawKopSurat(doc, settings);
    doc.font('Helvetica-Bold').fontSize(13).text('BUKU AGENDA LAYANAN PERSURATAN DIGITAL', { align: 'center' });
    doc
      .font('Helvetica')
      .fontSize(10)
      .text(`Periode: ${report.periodeLabel} (${formatDateId(report.tanggalMulai)} s/d ${formatDateId(report.tanggalSelesai)})`, {
        align: 'center',
      });
    doc.moveDown(1);

    if (report.items.length === 0) {
      doc.font('Helvetica-Oblique').fontSize(10).text('Belum ada catatan surat pada periode yang dipilih.');
    } else {
      const cols = [25, 65, 110, 100, 125, 70];
      const headers = ['No', 'Tanggal', 'Nomor Surat', 'Jenis', 'Pemohon/Asal', 'Status'];
      let y = doc.y;
      let x = 50;
      doc.font('Helvetica-Bold').fontSize(8.5);
      headers.forEach((h, i) => {
        doc.text(h, x, y, { width: cols[i] });
        x += cols[i];
      });
      doc.moveTo(50, y + 12).lineTo(545, y + 12).lineWidth(0.7).stroke('#94a3b8');
      doc.moveDown(0.7);

      doc.font('Helvetica').fontSize(8.5);
      report.items.forEach((s, idx) => {
        if (doc.y > 700) doc.addPage();
        const ry = doc.y;
        let rx = 50;
        const row = [
          String(idx + 1),
          s.tanggal_surat || '-',
          s.nomor_surat || '-',
          `${s.arah}: ${s.jenis_surat}`,
          s.nama_pemohon || s.pengirim_asal || '-',
          s.status,
        ];
        row.forEach((v, i) => {
          doc.text(v, rx, ry, { width: cols[i] - 4 });
          rx += cols[i];
        });
        doc.moveDown(0.85);
      });
    }

    await drawSignatureBlock(
      doc,
      settings,
      settings.sekretaris_nama,
      `Sekretaris RT ${settings.rt_nomor} / RW ${settings.rw_nomor}`,
      verifyUrl,
      qrToken
    );
  });
}

export async function generatePengaduanInventarisPdf(
  report: {
    periodeLabel: string;
    tanggalMulai: string;
    tanggalSelesai: string;
    pengaduanSummary: { total: number; selesai: number; diproses: number; menunggu: number; darurat: number };
    pengaduanItems: Array<Record<string, any>>;
    inventarisItems: Array<Record<string, any>>;
  },
  settings: RtSettings,
  verifyUrl: string,
  qrToken: string
): Promise<Buffer> {
  return collectPdfBuffer(async (doc) => {
    drawKopSurat(doc, settings);
    doc
      .font('Helvetica-Bold')
      .fontSize(13)
      .text('LAPORAN PENGADUAN WARGA & KONDISI INVENTARIS RT', { align: 'center' });
    doc
      .font('Helvetica')
      .fontSize(10)
      .text(`Periode: ${report.periodeLabel} (${formatDateId(report.tanggalMulai)} s/d ${formatDateId(report.tanggalSelesai)})`, {
        align: 'center',
      });
    doc.moveDown(1);

    doc.font('Helvetica-Bold').fontSize(11).text('1. Ringkasan Aduan & Darurat');
    doc.moveDown(0.3);
    doc
      .font('Helvetica')
      .fontSize(10)
      .text(
        `Total Aduan: ${report.pengaduanSummary.total} | Selesai: ${report.pengaduanSummary.selesai} | Diproses: ${report.pengaduanSummary.diproses} | Menunggu: ${report.pengaduanSummary.menunggu} | Kasus Darurat: ${report.pengaduanSummary.darurat}`
      );
    doc.moveDown(0.5);

    for (const a of report.pengaduanItems) {
      if (doc.y > 700) doc.addPage();
      doc
        .font('Helvetica')
        .fontSize(9)
        .text(`• [${a.status}] ${a.judul} (${a.kategori}) — ${a.lokasi} | Pelapor: ${a.nama_pelapor}`);
    }

    doc.moveDown(1);
    doc.font('Helvetica-Bold').fontSize(11).text('2. Kondisi Aset Inventaris RT');
    doc.moveDown(0.4);
    for (const inv of report.inventarisItems) {
      if (doc.y > 700) doc.addPage();
      doc
        .font('Helvetica')
        .fontSize(9)
        .text(
          `• [${inv.kode_aset}] ${inv.nama_barang} (${inv.kategori}) — Total: ${inv.jumlah_total}, Tersedia: ${inv.stok_tersedia}, Kondisi: ${inv.kondisi}, Lokasi: ${inv.lokasi_penyimpanan}`
        );
    }

    await drawSignatureBlock(
      doc,
      settings,
      settings.ketua_nama,
      `Ketua RT ${settings.rt_nomor} / RW ${settings.rw_nomor}`,
      verifyUrl,
      qrToken
    );
  });
}
