import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { DatabaseSync } from 'node:sqlite';

export function seedPengumuman(db: DatabaseSync): void {
  const existing = db.prepare('SELECT COUNT(*) as cnt FROM pengumuman').get() as { cnt: number };
  if (existing.cnt > 0) return;

  const insert = db.prepare(`
    INSERT INTO pengumuman (judul, kategori, isi, tanggal_kegiatan, lokasi, is_pinned)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const now = new Date();
  const nextWeek = new Date(now.getTime() + 5 * 86400000).toISOString().slice(0, 10);
  const nextTwoWeeks = new Date(now.getTime() + 12 * 86400000).toISOString().slice(0, 10);
  const nextThreeWeeks = new Date(now.getTime() + 18 * 86400000).toISOString().slice(0, 10);

  insert.run(
    'Kerja Bakti & Fogging DBD Lingkungan RT 003 Wahana Cikarang',
    'Agenda Warga',
    'Dihimbau kepada seluruh warga untuk berpartisipasi dalam kerja bakti pembersihan saluran air dan pengasapan (fogging) pencegahan DBD mulai pukul 07.00 WIB.',
    nextWeek,
    'Lingkungan RT 003 Wahana Cikarang Blok B',
    1
  );
  insert.run(
    'Posyandu Balita, Lansia, & Cek Kesehatan Gratis',
    'Kesehatan',
    'Pelayanan penimbangan balita, pemberian vitamin, serta pemeriksaan tekanan darah & gula darah bagi warga lansia bersama kader Posyandu Wahana Cikarang.',
    nextTwoWeeks,
    'Balai Sekretariat RT 003 Wahana Cikarang',
    0
  );
  insert.run(
    'Rapat Warga Evaluasi Kas & Jadwal Ronda Malam',
    'Musyawarah',
    'Pembahasan laporan keuangan triwulan, pemeliharaan lampu PJU gang, serta pembaruan jadwal ronda malam bersama seluruh kepala keluarga.',
    nextThreeWeeks,
    'Balai Warga RT 003 Wahana Cikarang',
    0
  );
}

export function seedGaleri(db: DatabaseSync): void {
  const existing = db.prepare('SELECT COUNT(*) as cnt FROM galeri_kegiatan').get() as { cnt: number };
  if (existing.cnt > 0) return;

  const insert = db.prepare(`
    INSERT INTO galeri_kegiatan (judul, kategori, deskripsi, tanggal_kegiatan, lokasi, foto_url)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const now = new Date();
  const d1 = new Date(now.getTime() - 10 * 86400000).toISOString().slice(0, 10);
  const d2 = new Date(now.getTime() - 25 * 86400000).toISOString().slice(0, 10);
  const d3 = new Date(now.getTime() - 42 * 86400000).toISOString().slice(0, 10);
  const d4 = new Date(now.getTime() - 60 * 86400000).toISOString().slice(0, 10);

  insert.run(
    'Kerja Bakti Pembersihan Saluran & Taman Blok B',
    'Kerja Bakti',
    'Gotong royong warga RT 003 Wahana Cikarang membersihkan saluran drainase dan merapikan taman lingkungan menjelang musim penghujan.',
    d1,
    'Jl. Blok B & Taman RT 003 Wahana Cikarang',
    '/galeri/kerja-bakti.svg'
  );
  insert.run(
    'Posyandu Balita & Pemeriksaan Kesehatan Lansia',
    'Kesehatan & Sosial',
    'Kegiatan rutin penimbangan balita, pemberian makanan tambahan, serta pemeriksaan tensi dan gula darah gratis bagi warga senior.',
    d2,
    'Balai Sekretariat RT 003 Wahana Cikarang',
    '/galeri/posyandu.svg'
  );
  insert.run(
    'Lomba Kebersamaan & Malam Puncak Warga',
    'Perayaan Warga',
    'Semarak lomba anak-anak, bazar UMKM warga, dan panggung kebersamaan seluruh keluarga RT 003 Wahana Cikarang.',
    d3,
    'Lapangan Serbaguna Wahana Cikarang',
    '/galeri/perayaan-warga.svg'
  );
  insert.run(
    'Musyawarah Warga & Penguatan Poskamling',
    'Musyawarah',
    'Pertemuan rutin pengurus bersama warga membahas transparansi LPJ kas RT, jadwal ronda malam, dan pemasangan lampu jalan.',
    d4,
    'Poskamling Utama RT 003',
    '/galeri/musyawarah.svg'
  );
}

export function seedDatabase(db: DatabaseSync): void {
  const existingUser = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  if (existingUser.cnt > 0) {
    seedPengumuman(db);
    seedGaleri(db);
    return;
  }

  db.exec('BEGIN TRANSACTION');
  try {
    // 1. RT Settings
    db.prepare(`
      INSERT OR IGNORE INTO rt_settings (
        id, nama_rt, rt_nomor, rw_nomor, kelurahan, kecamatan, kota,
        alamat_sekretariat, ketua_nama, sekretaris_nama, bendahara_nama,
        iuran_kas_rt, iuran_sampah, iuran_keamanan
      ) VALUES (1, 'RT 003 WAHANA CIKARANG', '003', '002', 'Sukadami', 'Cikarang Selatan', 'Kabupaten Bekasi',
        'Perumahan Wahana Cikarang Blok B No. 12', 'H. Budi Santoso', 'Rina Marlina, S.Kom', 'Ahmad Fauzi, S.E.',
        25000, 15000, 20000)
    `).run();

    // 2. Kartu Keluarga
    const insertKK = db.prepare(`
      INSERT INTO kartu_keluarga (no_kk, kepala_keluarga, alamat, rt, rw, status_hunian, status_ekonomi, status_aktif)
      VALUES (?, ?, ?, '003', '002', ?, ?, ?)
    `);

    const kk1 = Number(insertKK.run('3273011001010001', 'H. Budi Santoso', 'Jl. Melati Indah No. 01', 'Tetap', 'Mampu', 'Aktif').lastInsertRowid);
    const kk2 = Number(insertKK.run('3273011001010002', 'Rina Marlina', 'Jl. Melati Indah No. 04', 'Tetap', 'Mampu', 'Aktif').lastInsertRowid);
    const kk3 = Number(insertKK.run('3273011001010003', 'Ahmad Fauzi', 'Jl. Melati Indah No. 07', 'Tetap', 'Mampu', 'Aktif').lastInsertRowid);
    const kk4 = Number(insertKK.run('3273011001010004', 'Dedi Kurniawan', 'Jl. Melati Indah No. 10', 'Tetap', 'Mampu', 'Aktif').lastInsertRowid);
    const kk5 = Number(insertKK.run('3273011001010005', 'Siti Aminah', 'Jl. Melati Indah No. 15 (Paviliun)', 'Kontrak', 'Pra-Sejahtera', 'Aktif').lastInsertRowid);
    const kk6 = Number(insertKK.run('3273011001010006', 'Rizky Pratama', 'Jl. Melati Indah No. 18 (Kost Putra)', 'Kost', 'Mampu', 'Aktif').lastInsertRowid);

    // 3. Warga
    const insertWarga = db.prepare(`
      INSERT INTO warga (kk_id, nik, nama_lengkap, jenis_kelamin, tempat_lahir, tanggal_lahir, agama, pekerjaan, hubungan_keluarga, no_wa, status_hidup)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const wKetua = Number(insertWarga.run(kk1, '3273010101620001', 'H. Budi Santoso', 'L', 'Bandung', '1962-05-14', 'Islam', 'Pensiunan ASN', 'Kepala Keluarga', '081234567801', 'Hidup').lastInsertRowid);
    insertWarga.run(kk1, '3273010203660002', 'Hj. Ratna Dewi', 'P', 'Garut', '1966-08-20', 'Islam', 'Ibu Rumah Tangga', 'Istri', '081234567811', 'Hidup');

    const wSekretaris = Number(insertWarga.run(kk2, '3273015504900001', 'Rina Marlina', 'P', 'Bandung', '1990-04-15', 'Islam', 'Pegawai Swasta', 'Kepala Keluarga', '081234567802', 'Hidup').lastInsertRowid);
    insertWarga.run(kk2, '3273011011230002', 'Nadia Putri', 'P', 'Bandung', '2023-11-10', 'Islam', 'Belum Bekerja', 'Anak', '', 'Hidup');

    const wBendahara = Number(insertWarga.run(kk3, '3273011208850001', 'Ahmad Fauzi', 'L', 'Cimahi', '1985-08-12', 'Islam', 'Akuntan', 'Kepala Keluarga', '081234567803', 'Hidup').lastInsertRowid);
    insertWarga.run(kk3, '3273014509880002', 'Lestari Wulandari', 'P', 'Bandung', '1988-09-05', 'Islam', 'Guru', 'Istri', '081234567833', 'Hidup');
    insertWarga.run(kk3, '3273012002150003', 'Fathan Fauzi', 'L', 'Bandung', '2015-02-20', 'Islam', 'Pelajar', 'Anak', '', 'Hidup');

    const wWarga1 = Number(insertWarga.run(kk4, '3273010506820001', 'Dedi Kurniawan', 'L', 'Sumedang', '1982-06-05', 'Islam', 'Wiraswasta', 'Kepala Keluarga', '081234567804', 'Hidup').lastInsertRowid);
    insertWarga.run(kk4, '3273015007850002', 'Maya Sari', 'P', 'Bandung', '1985-07-10', 'Islam', 'Ibu Rumah Tangga', 'Istri', '081234567844', 'Hidup');
    insertWarga.run(kk4, '3273011201240003', 'Arka Kurniawan', 'L', 'Bandung', '2024-01-12', 'Islam', 'Belum Bekerja', 'Anak', '', 'Hidup');
    insertWarga.run(kk4, '3273010101550004', 'H. Suryana', 'L', 'Sumedang', '1955-01-01', 'Islam', 'Pensiunan', 'Famili Lain', '', 'Hidup');

    const wWarga2 = Number(insertWarga.run(kk5, '3273016503780001', 'Siti Aminah', 'P', 'Tasikmalaya', '1978-03-25', 'Islam', 'Penjahit', 'Kepala Keluarga', '081234567805', 'Hidup').lastInsertRowid);
    insertWarga.run(kk5, '3273012206080002', 'Bagas Saputra', 'L', 'Bandung', '2008-06-22', 'Islam', 'Pelajar', 'Anak', '', 'Hidup');

    const wWarga3 = Number(insertWarga.run(kk6, '3273011809980001', 'Rizky Pratama', 'L', 'Jakarta', '1998-09-18', 'Islam', 'Software Engineer', 'Kepala Keluarga', '081234567806', 'Hidup').lastInsertRowid);
    insertWarga.run(kk4, '3273010101480099', 'Alm. Maman Suherman', 'L', 'Bandung', '1948-03-11', 'Islam', 'Pensiunan', 'Famili Lain', '', 'Meninggal');

    // 4. Users (Password for all demo accounts: "simrt123")
    const passwordHash = bcrypt.hashSync('simrt123', 10);
    const insertUser = db.prepare(`
      INSERT INTO users (warga_id, kk_id, nik, no_wa, nama, password_hash, role)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const uKetua = Number(insertUser.run(wKetua, kk1, '3273010101620001', '081234567801', 'H. Budi Santoso', passwordHash, 'KETUA_RT').lastInsertRowid);
    const uSekretaris = Number(insertUser.run(wSekretaris, kk2, '3273015504900001', '081234567802', 'Rina Marlina', passwordHash, 'SEKRETARIS').lastInsertRowid);
    const uBendahara = Number(insertUser.run(wBendahara, kk3, '3273011208850001', '081234567803', 'Ahmad Fauzi', passwordHash, 'BENDAHARA').lastInsertRowid);
    const uWarga1 = Number(insertUser.run(wWarga1, kk4, '3273010506820001', '081234567804', 'Dedi Kurniawan', passwordHash, 'WARGA').lastInsertRowid);
    const uWarga2 = Number(insertUser.run(wWarga2, kk5, '3273016503780001', '081234567805', 'Siti Aminah', passwordHash, 'WARGA').lastInsertRowid);
    insertUser.run(wWarga3, kk6, '3273011809980001', '081234567806', 'Rizky Pratama', passwordHash, 'WARGA');
    insertUser.run(null, null, '3273010000000009', '081234567809', 'Drs. Hendra Wijaya (RW 002)', passwordHash, 'RW');

    // 5. Mutasi Warga (Lahir, Mati, Pindah, Datang)
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 15);
    const prevYm = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

    const insertMutasi = db.prepare(`
      INSERT INTO mutasi_warga (warga_id, kk_id, nama_warga, nik_warga, jenis_kelamin, jenis_mutasi, tanggal_kejadian, keterangan, dokumen_pendukung, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertMutasi.run(null, kk4, 'Arka Kurniawan', '3273011201240003', 'L', 'Lahir', `${prevYm}-12`, 'Kelahiran anak kedua Bapak Dedi Kurniawan di RS Santo Borromeus', 'Akta Kelahiran No. 3273-LT-0124', uSekretaris);
    insertMutasi.run(wWarga3, kk6, 'Rizky Pratama', '3273011809980001', 'L', 'Datang', `${ym}-03`, 'Warga pendatang baru kost dari Jakarta Timur untuk bekerja di Bandung', 'Surat Keterangan Pindah Datang', uSekretaris);
    insertMutasi.run(null, kk4, 'Alm. Maman Suherman', '3273010101480099', 'L', 'Mati', `${ym}-10`, 'Meninggal dunia karena usia lanjut', 'Surat Keterangan Kematian Kelurahan', uSekretaris);
    insertMutasi.run(null, kk5, 'Andi Wijaya', '3273011402950008', 'L', 'Pindah', `${prevYm}-22`, 'Pindah domisili kerja ke Kota Bekasi', 'Surat Pengantar Pindah RT-005', uSekretaris);

    // 6. Surat (E-Surat)
    const insertSurat = db.prepare(`
      INSERT INTO surat (arah, nomor_surat, jenis_surat, pemohon_user_id, warga_id, kk_id, pengirim_asal, keperluan, keterangan, status, verified_by, verified_at, approved_by, approved_at, qr_token, tanggal_surat)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const token1 = crypto.randomBytes(12).toString('hex');
    const token2 = crypto.randomBytes(12).toString('hex');
    insertSurat.run(
      'Keluar', `001/RT-003/RW-002/XI/${now.getFullYear()}`, 'Keterangan Domisili',
      uWarga1, wWarga1, kk4, '', 'Persyaratan pembukaan rekening bank dan administrasi kantor',
      'Pemohon berdomisili tetap sejak 2018', 'Disetujui',
      uSekretaris, `${ym}-05 09:30:00`, uKetua, `${ym}-05 11:15:00`, token1, `${ym}-05`
    );
    insertSurat.run(
      'Keluar', `002/RT-003/RW-002/XI/${now.getFullYear()}`, 'Keterangan Tidak Mampu',
      uWarga2, wWarga2, kk5, '', 'Pengajuan keringanan biaya sekolah anak (KIP/Bansos Pendidikan)',
      'Terverifikasi masuk kategori Pra-Sejahtera', 'Disetujui',
      uSekretaris, `${ym}-08 10:00:00`, uKetua, `${ym}-08 14:20:00`, token2, `${ym}-08`
    );
    insertSurat.run(
      'Keluar', `003/RT-003/RW-002/XI/${now.getFullYear()}`, 'Pengantar SKCK',
      uWarga1, wWarga1, kk4, '', 'Melengkapi berkas melamar kerja di instansi swasta',
      'Berkas KK dan KTP lengkap', 'Diverifikasi',
      uSekretaris, `${ym}-18 09:00:00`, null, null, null, `${ym}-18`
    );
    insertSurat.run(
      'Keluar', null, 'Surat Keterangan Usaha',
      uWarga2, wWarga2, kk5, '', 'Pengajuan modal UMKM usaha jahit rumahan',
      '', 'Menunggu',
      null, null, null, null, null, `${ym}-20`
    );
    insertSurat.run(
      'Masuk', `145/RW-002/XI/${now.getFullYear()}`, 'Surat Edaran RW',
      uSekretaris, null, null, 'Pengurus RW 002 Wahana Cikarang', 'Undangan Kerja Bakti Massal & Fogging DBD Akhir Bulan',
      'Diterima sekretariat dan diumumkan ke warga', 'Disetujui',
      uSekretaris, `${ym}-12 08:00:00`, uKetua, `${ym}-12 09:00:00`, crypto.randomBytes(12).toString('hex'), `${ym}-12`
    );

    // 7. Iuran Tagihan & Kas Transaksi
    const insertTagihan = db.prepare(`
      INSERT INTO iuran_tagihan (kk_id, periode, nominal_kas, nominal_sampah, nominal_keamanan, total_tagihan, status, metode_bayar, catatan_warga, paid_at, verified_by, verified_at)
      VALUES (?, ?, 25000, 15000, 20000, 60000, ?, ?, ?, ?, ?, ?)
    `);
    const insertKas = db.prepare(`
      INSERT INTO kas_transaksi (tanggal, jenis, kategori, deskripsi, nominal, tagihan_id, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    // Previous month bills (all paid)
    for (const [idx, kkId] of [kk1, kk2, kk3, kk4, kk5, kk6].entries()) {
      const tId = Number(insertTagihan.run(kkId, prevYm, 'Lunas', idx % 2 === 0 ? 'Transfer' : 'Tunai', 'Iuran rutin bulanan', `${prevYm}-10 10:00:00`, uBendahara, `${prevYm}-10 14:00:00`).lastInsertRowid);
      insertKas.run(`${prevYm}-10`, 'Masuk', 'Iuran Bulanan Warga', `Pembayaran Iuran Periode ${prevYm} (KK #${kkId})`, 60000, tId, uBendahara);
    }

    // Current month bills (mix of statuses)
    const t1 = Number(insertTagihan.run(kk1, ym, 'Lunas', 'Transfer', 'Transfer BCA a.n Budi', `${ym}-05 09:00:00`, uBendahara, `${ym}-05 12:00:00`).lastInsertRowid);
    insertKas.run(`${ym}-05`, 'Masuk', 'Iuran Bulanan Warga', `Pembayaran Iuran Periode ${ym} (H. Budi Santoso)`, 60000, t1, uBendahara);

    const t2 = Number(insertTagihan.run(kk2, ym, 'Lunas', 'Transfer', 'Transfer Mandiri', `${ym}-06 11:00:00`, uBendahara, `${ym}-06 13:00:00`).lastInsertRowid);
    insertKas.run(`${ym}-06`, 'Masuk', 'Iuran Bulanan Warga', `Pembayaran Iuran Periode ${ym} (Rina Marlina)`, 60000, t2, uBendahara);

    const t3 = Number(insertTagihan.run(kk3, ym, 'Lunas', 'Tunai', 'Setor langsung ke bendahara', `${ym}-07 08:30:00`, uBendahara, `${ym}-07 08:30:00`).lastInsertRowid);
    insertKas.run(`${ym}-07`, 'Masuk', 'Iuran Bulanan Warga', `Pembayaran Iuran Periode ${ym} (Ahmad Fauzi)`, 60000, t3, uBendahara);

    insertTagihan.run(kk4, ym, 'Menunggu Verifikasi', 'Transfer', 'Sudah transfer via QRIS/BCA tanggal 15', `${ym}-15 16:40:00`, null, null);
    insertTagihan.run(kk5, ym, 'Belum Bayar', null, '', null, null, null);
    insertTagihan.run(kk6, ym, 'Belum Bayar', null, '', null, null, null);

    // Saldo awal & Pengeluaran
    insertKas.run(`${prevYm}-01`, 'Masuk', 'Saldo Awal / Dana Kas', 'Saldo awal kas RT 003 Wahana Cikarang pindahan periode sebelumnya', 2500000, null, uBendahara);
    insertKas.run(`${prevYm}-20`, 'Keluar', 'Kebersihan & Sampah', 'Honor petugas angkut sampah & pembelian kantong sampah besar', 150000, null, uBendahara);
    insertKas.run(`${prevYm}-25`, 'Keluar', 'Keamanan & Ronda', 'Konsumsi ronda malam & pengisian baterai senter poskamling', 120000, null, uBendahara);
    insertKas.run(`${ym}-11`, 'Keluar', 'Pemeliharaan Fasilitas', 'Penggantian 2 lampu penerangan jalan gang Melati', 185000, null, uBendahara);
    insertKas.run(`${ym}-14`, 'Keluar', 'Administrasi Sekretariat', 'Pembelian kertas HVS A4, tinta printer, dan map arsip RT', 95000, null, uBendahara);

    // 8. Inventaris & Peminjaman Aset
    const insertInv = db.prepare(`
      INSERT INTO inventaris (kode_aset, nama_barang, kategori, jumlah_total, stok_tersedia, lokasi_penyimpanan, kondisi, keterangan)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const inv1 = Number(insertInv.run('INV-001', 'Tenda Lipat 4x6 Meter', 'Acara & Hajatan', 2, 1, 'Gudang Balai RT 003', 'Baik', 'Tenda terpal biru lengkap dengan rangka besi').lastInsertRowid);
    const inv2 = Number(insertInv.run('INV-002', 'Kursi Lipat Stainless', 'Acara & Hajatan', 50, 35, 'Gudang Balai RT 003', 'Baik', 'Kondisi siap pakai untuk rapat atau hajatan warga').lastInsertRowid);
    insertInv.run('INV-003', 'Tandu Medis & P3K Darurat', 'Medis & Kematian', 2, 2, 'Poskamling Utama', 'Baik', 'Siaga 24 jam untuk keadaan darurat');
    insertInv.run('INV-004', 'Mesin Potong Rumput Gendong', 'Kebersihan', 2, 2, 'Gudang Balai RT 003', 'Rusak Ringan', '1 unit busi perlu diservis ringan');
    insertInv.run('INV-005', 'Wireless Sound System Portable', 'Elektronik', 1, 1, 'Sekretariat RT 003', 'Baik', 'Termasuk 2 mic wireless untuk pengumuman & rapat');

    const insertPinjam = db.prepare(`
      INSERT INTO peminjaman_aset (inventaris_id, peminjam_user_id, kk_id, nama_peminjam, jumlah, tanggal_pinjam, tanggal_rencana_kembali, keperluan, status, approved_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertPinjam.run(inv1, uWarga1, kk4, 'Dedi Kurniawan', 1, `${ym}-18`, `${ym}-22`, 'Acara syukuran aqiqah keluarga', 'Dipinjam', uSekretaris);
    insertPinjam.run(inv2, uWarga1, kk4, 'Dedi Kurniawan', 15, `${ym}-18`, `${ym}-22`, 'Kursi tamu acara syukuran keluarga', 'Dipinjam', uSekretaris);
    insertPinjam.run(inv2, uWarga2, kk5, 'Siti Aminah', 10, `${ym}-25`, `${ym}-27`, 'Pengajian rutin ibu-ibu blok B', 'Menunggu', null);

    // 9. Pengaduan & Darurat
    const insertAduan = db.prepare(`
      INSERT INTO pengaduan (pelapor_user_id, nama_pelapor, kategori, judul, deskripsi, lokasi, is_darurat, status, tanggapan, handled_by, handled_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertAduan.run(
      uWarga1, 'Dedi Kurniawan', 'Fasilitas Umum',
      'Lampu PJU Gang Melati Mati Total',
      'Lampu jalan di tikungan dekat rumah No. 10 sudah mati 2 malam sehingga gelap saat warga pulang kerja.',
      'Gang Melati Indah depan No. 10', 0, 'Selesai',
      'Sudah diganti bohlam LED baru oleh petugas kebersihan & keamanan RT.', uKetua, `${ym}-11 17:00:00`
    );
    insertAduan.run(
      uWarga2, 'Siti Aminah', 'Kebersihan',
      'Saluran Air Tersumbat Daun Kering',
      'Got depan rumah No. 14–16 tersumbat sehingga air menggenang saat hujan deras.',
      'Depan Jl. Melati Indah No. 14-16', 0, 'Diproses',
      'Dijadwalkan pembersihan bersama tim kebersihan akhir pekan ini.', uSekretaris, `${ym}-16 10:00:00`
    );
    insertAduan.run(
      uWarga1, 'Dedi Kurniawan', 'Keamanan',
      'Laporan Kucing Liar / Pagar Poskamling Longgar',
      'Engsel pintu pagar poskamling sedikit longgar dan berbunyi keras saat angin kencang.',
      'Poskamling Blok B', 0, 'Menunggu',
      '', null, null
    );

    // 10. Laporan Publikasi & Notifikasi Log
    db.prepare(`
      INSERT INTO laporan_publikasi (jenis_laporan, judul, periode_label, tanggal_mulai, tanggal_selesai, qr_token, ringkasan_json, ditandatangani_oleh, jabatan_penandatangan, published_by, is_public)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      'LPJ_KEUANGAN',
      `Laporan Pertanggungjawaban Keuangan ${prevYm}`,
      `Bulan ${prevYm}`,
      `${prevYm}-01`,
      `${prevYm}-28`,
      crypto.randomBytes(12).toString('hex'),
      JSON.stringify({ saldoAwal: 0, totalMasuk: 2860000, totalKeluar: 270000, saldoAkhir: 2590000, kkLunas: 6, kkTunggakan: 0 }),
      'Ahmad Fauzi, S.E.',
      'Bendahara RT 003 Wahana Cikarang',
      uBendahara
    );

    const insertWa = db.prepare(`
      INSERT INTO notifikasi_wa_log (tujuan_wa, nama_penerima, tipe_pesan, pesan, status)
      VALUES (?, ?, ?, ?, 'Terkirim (Simulasi)')
    `);
    insertWa.run('081234567804', 'Dedi Kurniawan', 'SURAT_SELESAI', 'Yth. Bapak Dedi Kurniawan, Surat Keterangan Domisili (001/RT-003/RW-002/XI) telah disetujui Ketua RT dan siap diunduh di aplikasi SIM-RT.');
    insertWa.run('081234567805', 'Siti Aminah', 'TAGIHAN_IURAN', `Yth. Ibu Siti Aminah, tagihan iuran RT periode ${ym} sebesar Rp 60.000 telah terbit. Mohon melakukan pembayaran melalui aplikasi SIM-RT.`);

    db.exec('COMMIT');
    seedPengumuman(db);
    seedGaleri(db);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
