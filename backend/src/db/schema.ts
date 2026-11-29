import { DbClient } from './database';

export async function initSchema(db: DbClient): Promise<void> {
  if (db.dialect === 'postgres') {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS rt_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        nama_rt TEXT NOT NULL DEFAULT 'RT 003 WAHANA CIKARANG',
        rt_nomor TEXT NOT NULL DEFAULT '003',
        rw_nomor TEXT NOT NULL DEFAULT '002',
        kelurahan TEXT NOT NULL DEFAULT 'Sukadami',
        kecamatan TEXT NOT NULL DEFAULT 'Cikarang Selatan',
        kota TEXT NOT NULL DEFAULT 'Kabupaten Bekasi',
        alamat_sekretariat TEXT NOT NULL DEFAULT 'Perumahan Wahana Cikarang Blok B No. 12',
        ketua_nama TEXT NOT NULL DEFAULT 'H. Budi Santoso',
        sekretaris_nama TEXT NOT NULL DEFAULT 'Rina Marlina, S.Kom',
        bendahara_nama TEXT NOT NULL DEFAULT 'Ahmad Fauzi, S.E.',
        ketua_foto_url TEXT NOT NULL DEFAULT '/pengurus/ketua.svg',
        sekretaris_foto_url TEXT NOT NULL DEFAULT '/pengurus/sekretaris.svg',
        bendahara_foto_url TEXT NOT NULL DEFAULT '/pengurus/bendahara.svg',
        periode_jabatan TEXT NOT NULL DEFAULT '2024–2027',
        iuran_kas_rt INTEGER NOT NULL DEFAULT 25000,
        iuran_sampah INTEGER NOT NULL DEFAULT 15000,
        iuran_keamanan INTEGER NOT NULL DEFAULT 20000,
        wa_webhook_url TEXT DEFAULT ''
      );

      CREATE TABLE IF NOT EXISTS kartu_keluarga (
        id SERIAL PRIMARY KEY,
        no_kk TEXT NOT NULL UNIQUE,
        kepala_keluarga TEXT NOT NULL,
        alamat TEXT NOT NULL,
        rt TEXT NOT NULL DEFAULT '003',
        rw TEXT NOT NULL DEFAULT '002',
        status_hunian TEXT NOT NULL CHECK (status_hunian IN ('Tetap', 'Kontrak', 'Kost')) DEFAULT 'Tetap',
        status_ekonomi TEXT NOT NULL CHECK (status_ekonomi IN ('Mampu', 'Pra-Sejahtera')) DEFAULT 'Mampu',
        status_aktif TEXT NOT NULL CHECK (status_aktif IN ('Aktif', 'Nonaktif')) DEFAULT 'Aktif',
        created_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS'),
        updated_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS')
      );

      CREATE TABLE IF NOT EXISTS warga (
        id SERIAL PRIMARY KEY,
        kk_id INTEGER REFERENCES kartu_keluarga(id) ON DELETE CASCADE,
        nik TEXT NOT NULL UNIQUE,
        nama_lengkap TEXT NOT NULL,
        jenis_kelamin TEXT NOT NULL CHECK (jenis_kelamin IN ('L', 'P')),
        tempat_lahir TEXT NOT NULL DEFAULT '',
        tanggal_lahir TEXT NOT NULL,
        agama TEXT NOT NULL DEFAULT 'Islam',
        pekerjaan TEXT NOT NULL DEFAULT 'Karyawan Swasta',
        status_nikah TEXT CHECK (status_nikah IN ('BELUM_KAWIN', 'KAWIN', 'CERAI_HIDUP', 'CERAI_MATI')),
        hubungan_keluarga TEXT NOT NULL DEFAULT 'Kepala Keluarga',
        no_wa TEXT DEFAULT '',
        status_hidup TEXT NOT NULL CHECK (status_hidup IN ('Hidup', 'Meninggal', 'Pindah')) DEFAULT 'Hidup',
        created_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS'),
        updated_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS')
      );

      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        warga_id INTEGER REFERENCES warga(id) ON DELETE SET NULL,
        kk_id INTEGER REFERENCES kartu_keluarga(id) ON DELETE SET NULL,
        nik TEXT UNIQUE,
        no_wa TEXT UNIQUE,
        nama TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('WARGA', 'SEKRETARIS', 'KETUA_RT', 'BENDAHARA', 'RW')) DEFAULT 'WARGA',
        foto_url TEXT DEFAULT '',
        is_active INTEGER NOT NULL DEFAULT 1,
        approval_status TEXT NOT NULL CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')) DEFAULT 'APPROVED',
        review_note TEXT DEFAULT '',
        reviewed_by INTEGER,
        reviewed_at TEXT,
        created_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS')
      );

      CREATE TABLE IF NOT EXISTS mutasi_warga (
        id SERIAL PRIMARY KEY,
        warga_id INTEGER REFERENCES warga(id) ON DELETE SET NULL,
        kk_id INTEGER REFERENCES kartu_keluarga(id) ON DELETE SET NULL,
        nama_warga TEXT NOT NULL,
        nik_warga TEXT DEFAULT '',
        jenis_kelamin TEXT CHECK (jenis_kelamin IN ('L', 'P')) DEFAULT 'L',
        jenis_mutasi TEXT NOT NULL CHECK (jenis_mutasi IN ('Lahir', 'Mati', 'Pindah', 'Datang')),
        tanggal_kejadian TEXT NOT NULL,
        keterangan TEXT NOT NULL DEFAULT '',
        dokumen_pendukung TEXT DEFAULT '',
        created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS')
      );

      CREATE TABLE IF NOT EXISTS surat (
        id SERIAL PRIMARY KEY,
        arah TEXT NOT NULL CHECK (arah IN ('Keluar', 'Masuk')) DEFAULT 'Keluar',
        nomor_surat TEXT UNIQUE,
        jenis_surat TEXT NOT NULL,
        pemohon_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        warga_id INTEGER REFERENCES warga(id) ON DELETE SET NULL,
        kk_id INTEGER REFERENCES kartu_keluarga(id) ON DELETE SET NULL,
        pengirim_asal TEXT DEFAULT '',
        keperluan TEXT NOT NULL,
        keterangan TEXT DEFAULT '',
        status TEXT NOT NULL CHECK (status IN ('Menunggu', 'Diverifikasi', 'Disetujui', 'Ditolak')) DEFAULT 'Menunggu',
        catatan_penolakan TEXT DEFAULT '',
        verified_by INTEGER,
        verified_at TEXT,
        approved_by INTEGER,
        approved_at TEXT,
        qr_token TEXT UNIQUE,
        tanggal_surat TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD'),
        created_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS')
      );

      CREATE TABLE IF NOT EXISTS iuran_tagihan (
        id SERIAL PRIMARY KEY,
        kk_id INTEGER NOT NULL REFERENCES kartu_keluarga(id) ON DELETE CASCADE,
        periode TEXT NOT NULL,
        nominal_kas INTEGER NOT NULL DEFAULT 25000,
        nominal_sampah INTEGER NOT NULL DEFAULT 15000,
        nominal_keamanan INTEGER NOT NULL DEFAULT 20000,
        total_tagihan INTEGER NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('Belum Bayar', 'Menunggu Verifikasi', 'Lunas', 'Ditolak')) DEFAULT 'Belum Bayar',
        metode_bayar TEXT CHECK (metode_bayar IN ('Transfer', 'Tunai') OR metode_bayar IS NULL),
        bukti_bayar_url TEXT DEFAULT '',
        catatan_warga TEXT DEFAULT '',
        catatan_bendahara TEXT DEFAULT '',
        paid_at TEXT,
        verified_by INTEGER,
        verified_at TEXT,
        created_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS'),
        UNIQUE(kk_id, periode)
      );

      CREATE TABLE IF NOT EXISTS kas_transaksi (
        id SERIAL PRIMARY KEY,
        tanggal TEXT NOT NULL,
        jenis TEXT NOT NULL CHECK (jenis IN ('Masuk', 'Keluar')),
        kategori TEXT NOT NULL,
        deskripsi TEXT NOT NULL,
        nominal INTEGER NOT NULL,
        tagihan_id INTEGER REFERENCES iuran_tagihan(id) ON DELETE SET NULL,
        nota_url TEXT DEFAULT '',
        created_by INTEGER,
        created_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS')
      );

      CREATE TABLE IF NOT EXISTS inventaris (
        id SERIAL PRIMARY KEY,
        kode_aset TEXT NOT NULL UNIQUE,
        nama_barang TEXT NOT NULL,
        kategori TEXT NOT NULL,
        jumlah_total INTEGER NOT NULL DEFAULT 1,
        stok_tersedia INTEGER NOT NULL DEFAULT 1,
        lokasi_penyimpanan TEXT NOT NULL DEFAULT 'Gudang Sekretariat RT',
        kondisi TEXT NOT NULL CHECK (kondisi IN ('Baik', 'Rusak Ringan', 'Rusak Berat', 'Hilang')) DEFAULT 'Baik',
        keterangan TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS'),
        updated_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS')
      );

      CREATE TABLE IF NOT EXISTS peminjaman_aset (
        id SERIAL PRIMARY KEY,
        inventaris_id INTEGER NOT NULL REFERENCES inventaris(id) ON DELETE CASCADE,
        peminjam_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        kk_id INTEGER,
        nama_peminjam TEXT NOT NULL,
        jumlah INTEGER NOT NULL DEFAULT 1,
        tanggal_pinjam TEXT NOT NULL,
        tanggal_rencana_kembali TEXT NOT NULL,
        tanggal_dikembalikan TEXT,
        keperluan TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('Menunggu', 'Dipinjam', 'Dikembalikan', 'Ditolak')) DEFAULT 'Menunggu',
        catatan TEXT DEFAULT '',
        approved_by INTEGER,
        created_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS')
      );

      CREATE TABLE IF NOT EXISTS pengaduan (
        id SERIAL PRIMARY KEY,
        pelapor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        nama_pelapor TEXT NOT NULL,
        kategori TEXT NOT NULL,
        judul TEXT NOT NULL,
        deskripsi TEXT NOT NULL,
        lokasi TEXT NOT NULL,
        foto_url TEXT DEFAULT '',
        is_darurat INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL CHECK (status IN ('Menunggu', 'Diproses', 'Selesai')) DEFAULT 'Menunggu',
        tanggapan TEXT DEFAULT '',
        handled_by INTEGER,
        handled_at TEXT,
        created_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS')
      );

      CREATE TABLE IF NOT EXISTS laporan_publikasi (
        id SERIAL PRIMARY KEY,
        jenis_laporan TEXT NOT NULL CHECK (jenis_laporan IN ('LAMPID', 'LPJ_KEUANGAN', 'AGENDA_SURAT', 'PENGADUAN_INVENTARIS')),
        judul TEXT NOT NULL,
        periode_label TEXT NOT NULL,
        tanggal_mulai TEXT NOT NULL,
        tanggal_selesai TEXT NOT NULL,
        qr_token TEXT NOT NULL UNIQUE,
        ringkasan_json TEXT NOT NULL,
        ditandatangani_oleh TEXT NOT NULL,
        jabatan_penandatangan TEXT NOT NULL,
        published_by INTEGER,
        is_public INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS')
      );

      CREATE TABLE IF NOT EXISTS notifikasi_wa_log (
        id SERIAL PRIMARY KEY,
        tujuan_wa TEXT NOT NULL,
        nama_penerima TEXT NOT NULL,
        tipe_pesan TEXT NOT NULL,
        pesan TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Terkirim (Simulasi)',
        created_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS')
      );

      CREATE TABLE IF NOT EXISTS pengumuman (
        id SERIAL PRIMARY KEY,
        judul TEXT NOT NULL,
        kategori TEXT NOT NULL DEFAULT 'Agenda Warga',
        isi TEXT NOT NULL,
        tanggal_kegiatan TEXT NOT NULL,
        lokasi TEXT NOT NULL DEFAULT 'Lingkungan RT 003 Wahana Cikarang',
        is_pinned INTEGER NOT NULL DEFAULT 0,
        created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS')
      );

      CREATE TABLE IF NOT EXISTS galeri_kegiatan (
        id SERIAL PRIMARY KEY,
        judul TEXT NOT NULL,
        kategori TEXT NOT NULL DEFAULT 'Kerja Bakti',
        deskripsi TEXT NOT NULL,
        tanggal_kegiatan TEXT NOT NULL,
        lokasi TEXT NOT NULL DEFAULT 'Lingkungan RT 003 Wahana Cikarang',
        foto_url TEXT NOT NULL,
        created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS')
      );

      CREATE TABLE IF NOT EXISTS registration_invites (
        id SERIAL PRIMARY KEY,
        jti VARCHAR(36) NOT NULL UNIQUE,
        short_code VARCHAR(16) UNIQUE,
        signed_jwt TEXT,
        label VARCHAR(100),
        created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        max_uses INTEGER,
        used_count INTEGER NOT NULL DEFAULT 0,
        expires_at TEXT NOT NULL,
        revoked_at TEXT,
        created_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD HH24:MI:SS')
      );

      ALTER TABLE users ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'APPROVED';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS review_note TEXT DEFAULT '';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS reviewed_by INTEGER;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS reviewed_at TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS foto_url TEXT DEFAULT '';
      ALTER TABLE warga ALTER COLUMN kk_id DROP NOT NULL;
      ALTER TABLE warga ADD COLUMN IF NOT EXISTS status_nikah TEXT;
      ALTER TABLE registration_invites ADD COLUMN IF NOT EXISTS short_code VARCHAR(16);
      ALTER TABLE registration_invites ADD COLUMN IF NOT EXISTS signed_jwt TEXT;
    `);
    return;
  }

  // SQLite DDL
  await db.exec(`
    CREATE TABLE IF NOT EXISTS rt_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      nama_rt TEXT NOT NULL DEFAULT 'RT 003 WAHANA CIKARANG',
      rt_nomor TEXT NOT NULL DEFAULT '003',
      rw_nomor TEXT NOT NULL DEFAULT '002',
      kelurahan TEXT NOT NULL DEFAULT 'Sukadami',
      kecamatan TEXT NOT NULL DEFAULT 'Cikarang Selatan',
      kota TEXT NOT NULL DEFAULT 'Kabupaten Bekasi',
      alamat_sekretariat TEXT NOT NULL DEFAULT 'Perumahan Wahana Cikarang Blok B No. 12',
      ketua_nama TEXT NOT NULL DEFAULT 'H. Budi Santoso',
      sekretaris_nama TEXT NOT NULL DEFAULT 'Rina Marlina, S.Kom',
      bendahara_nama TEXT NOT NULL DEFAULT 'Ahmad Fauzi, S.E.',
      ketua_foto_url TEXT NOT NULL DEFAULT '/pengurus/ketua.svg',
      sekretaris_foto_url TEXT NOT NULL DEFAULT '/pengurus/sekretaris.svg',
      bendahara_foto_url TEXT NOT NULL DEFAULT '/pengurus/bendahara.svg',
      periode_jabatan TEXT NOT NULL DEFAULT '2024–2027',
      iuran_kas_rt INTEGER NOT NULL DEFAULT 25000,
      iuran_sampah INTEGER NOT NULL DEFAULT 15000,
      iuran_keamanan INTEGER NOT NULL DEFAULT 20000,
      wa_webhook_url TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS kartu_keluarga (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      no_kk TEXT NOT NULL UNIQUE,
      kepala_keluarga TEXT NOT NULL,
      alamat TEXT NOT NULL,
      rt TEXT NOT NULL DEFAULT '003',
      rw TEXT NOT NULL DEFAULT '002',
      status_hunian TEXT NOT NULL CHECK (status_hunian IN ('Tetap', 'Kontrak', 'Kost')) DEFAULT 'Tetap',
      status_ekonomi TEXT NOT NULL CHECK (status_ekonomi IN ('Mampu', 'Pra-Sejahtera')) DEFAULT 'Mampu',
      status_aktif TEXT NOT NULL CHECK (status_aktif IN ('Aktif', 'Nonaktif')) DEFAULT 'Aktif',
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS warga (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kk_id INTEGER,
      nik TEXT NOT NULL UNIQUE,
      nama_lengkap TEXT NOT NULL,
      jenis_kelamin TEXT NOT NULL CHECK (jenis_kelamin IN ('L', 'P')),
      tempat_lahir TEXT NOT NULL DEFAULT '',
      tanggal_lahir TEXT NOT NULL,
      agama TEXT NOT NULL DEFAULT 'Islam',
      pekerjaan TEXT NOT NULL DEFAULT 'Karyawan Swasta',
      status_nikah TEXT CHECK (status_nikah IN ('BELUM_KAWIN', 'KAWIN', 'CERAI_HIDUP', 'CERAI_MATI')),
      hubungan_keluarga TEXT NOT NULL DEFAULT 'Kepala Keluarga',
      no_wa TEXT DEFAULT '',
      status_hidup TEXT NOT NULL CHECK (status_hidup IN ('Hidup', 'Meninggal', 'Pindah')) DEFAULT 'Hidup',
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (kk_id) REFERENCES kartu_keluarga(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      warga_id INTEGER,
      kk_id INTEGER,
      nik TEXT UNIQUE,
      no_wa TEXT UNIQUE,
      nama TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('WARGA', 'SEKRETARIS', 'KETUA_RT', 'BENDAHARA', 'RW')) DEFAULT 'WARGA',
      foto_url TEXT DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      approval_status TEXT NOT NULL CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')) DEFAULT 'APPROVED',
      review_note TEXT DEFAULT '',
      reviewed_by INTEGER,
      reviewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (warga_id) REFERENCES warga(id) ON DELETE SET NULL,
      FOREIGN KEY (kk_id) REFERENCES kartu_keluarga(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS mutasi_warga (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      warga_id INTEGER,
      kk_id INTEGER,
      nama_warga TEXT NOT NULL,
      nik_warga TEXT DEFAULT '',
      jenis_kelamin TEXT CHECK (jenis_kelamin IN ('L', 'P')) DEFAULT 'L',
      jenis_mutasi TEXT NOT NULL CHECK (jenis_mutasi IN ('Lahir', 'Mati', 'Pindah', 'Datang')),
      tanggal_kejadian TEXT NOT NULL,
      keterangan TEXT NOT NULL DEFAULT '',
      dokumen_pendukung TEXT DEFAULT '',
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (warga_id) REFERENCES warga(id) ON DELETE SET NULL,
      FOREIGN KEY (kk_id) REFERENCES kartu_keluarga(id) ON DELETE SET NULL,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS surat (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      arah TEXT NOT NULL CHECK (arah IN ('Keluar', 'Masuk')) DEFAULT 'Keluar',
      nomor_surat TEXT UNIQUE,
      jenis_surat TEXT NOT NULL,
      pemohon_user_id INTEGER,
      warga_id INTEGER,
      kk_id INTEGER,
      pengirim_asal TEXT DEFAULT '',
      keperluan TEXT NOT NULL,
      keterangan TEXT DEFAULT '',
      status TEXT NOT NULL CHECK (status IN ('Menunggu', 'Diverifikasi', 'Disetujui', 'Ditolak')) DEFAULT 'Menunggu',
      catatan_penolakan TEXT DEFAULT '',
      verified_by INTEGER,
      verified_at TEXT,
      approved_by INTEGER,
      approved_at TEXT,
      qr_token TEXT UNIQUE,
      tanggal_surat TEXT NOT NULL DEFAULT (date('now','localtime')),
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (pemohon_user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (warga_id) REFERENCES warga(id) ON DELETE SET NULL,
      FOREIGN KEY (kk_id) REFERENCES kartu_keluarga(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS iuran_tagihan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kk_id INTEGER NOT NULL,
      periode TEXT NOT NULL,
      nominal_kas INTEGER NOT NULL DEFAULT 25000,
      nominal_sampah INTEGER NOT NULL DEFAULT 15000,
      nominal_keamanan INTEGER NOT NULL DEFAULT 20000,
      total_tagihan INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Belum Bayar', 'Menunggu Verifikasi', 'Lunas', 'Ditolak')) DEFAULT 'Belum Bayar',
      metode_bayar TEXT CHECK (metode_bayar IN ('Transfer', 'Tunai') OR metode_bayar IS NULL),
      bukti_bayar_url TEXT DEFAULT '',
      catatan_warga TEXT DEFAULT '',
      catatan_bendahara TEXT DEFAULT '',
      paid_at TEXT,
      verified_by INTEGER,
      verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      UNIQUE(kk_id, periode),
      FOREIGN KEY (kk_id) REFERENCES kartu_keluarga(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS kas_transaksi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tanggal TEXT NOT NULL,
      jenis TEXT NOT NULL CHECK (jenis IN ('Masuk', 'Keluar')),
      kategori TEXT NOT NULL,
      deskripsi TEXT NOT NULL,
      nominal INTEGER NOT NULL,
      tagihan_id INTEGER,
      nota_url TEXT DEFAULT '',
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (tagihan_id) REFERENCES iuran_tagihan(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS inventaris (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kode_aset TEXT NOT NULL UNIQUE,
      nama_barang TEXT NOT NULL,
      kategori TEXT NOT NULL,
      jumlah_total INTEGER NOT NULL DEFAULT 1,
      stok_tersedia INTEGER NOT NULL DEFAULT 1,
      lokasi_penyimpanan TEXT NOT NULL DEFAULT 'Gudang Sekretariat RT',
      kondisi TEXT NOT NULL CHECK (kondisi IN ('Baik', 'Rusak Ringan', 'Rusak Berat', 'Hilang')) DEFAULT 'Baik',
      keterangan TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS peminjaman_aset (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inventaris_id INTEGER NOT NULL,
      peminjam_user_id INTEGER,
      kk_id INTEGER,
      nama_peminjam TEXT NOT NULL,
      jumlah INTEGER NOT NULL DEFAULT 1,
      tanggal_pinjam TEXT NOT NULL,
      tanggal_rencana_kembali TEXT NOT NULL,
      tanggal_dikembalikan TEXT,
      keperluan TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Menunggu', 'Dipinjam', 'Dikembalikan', 'Ditolak')) DEFAULT 'Menunggu',
      catatan TEXT DEFAULT '',
      approved_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (inventaris_id) REFERENCES inventaris(id) ON DELETE CASCADE,
      FOREIGN KEY (peminjam_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS pengaduan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pelapor_user_id INTEGER,
      nama_pelapor TEXT NOT NULL,
      kategori TEXT NOT NULL,
      judul TEXT NOT NULL,
      deskripsi TEXT NOT NULL,
      lokasi TEXT NOT NULL,
      foto_url TEXT DEFAULT '',
      is_darurat INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL CHECK (status IN ('Menunggu', 'Diproses', 'Selesai')) DEFAULT 'Menunggu',
      tanggapan TEXT DEFAULT '',
      handled_by INTEGER,
      handled_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (pelapor_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS laporan_publikasi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jenis_laporan TEXT NOT NULL CHECK (jenis_laporan IN ('LAMPID', 'LPJ_KEUANGAN', 'AGENDA_SURAT', 'PENGADUAN_INVENTARIS')),
      judul TEXT NOT NULL,
      periode_label TEXT NOT NULL,
      tanggal_mulai TEXT NOT NULL,
      tanggal_selesai TEXT NOT NULL,
      qr_token TEXT NOT NULL UNIQUE,
      ringkasan_json TEXT NOT NULL,
      ditandatangani_oleh TEXT NOT NULL,
      jabatan_penandatangan TEXT NOT NULL,
      published_by INTEGER,
      is_public INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS notifikasi_wa_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tujuan_wa TEXT NOT NULL,
      nama_penerima TEXT NOT NULL,
      tipe_pesan TEXT NOT NULL,
      pesan TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Terkirim (Simulasi)',
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS pengumuman (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      judul TEXT NOT NULL,
      kategori TEXT NOT NULL DEFAULT 'Agenda Warga',
      isi TEXT NOT NULL,
      tanggal_kegiatan TEXT NOT NULL,
      lokasi TEXT NOT NULL DEFAULT 'Lingkungan RT 003 Wahana Cikarang',
      is_pinned INTEGER NOT NULL DEFAULT 0,
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS galeri_kegiatan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      judul TEXT NOT NULL,
      kategori TEXT NOT NULL DEFAULT 'Kerja Bakti',
      deskripsi TEXT NOT NULL,
      tanggal_kegiatan TEXT NOT NULL,
      lokasi TEXT NOT NULL DEFAULT 'Lingkungan RT 003 Wahana Cikarang',
      foto_url TEXT NOT NULL,
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS registration_invites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jti TEXT NOT NULL UNIQUE,
      short_code TEXT UNIQUE,
      signed_jwt TEXT,
      label TEXT,
      created_by INTEGER NOT NULL,
      max_uses INTEGER,
      used_count INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  const cols = await db.all<{ name: string }>('PRAGMA table_info(rt_settings)');
  const colNames = new Set(cols.map((c) => c.name));
  if (!colNames.has('ketua_foto_url')) {
    await db.exec("ALTER TABLE rt_settings ADD COLUMN ketua_foto_url TEXT NOT NULL DEFAULT '/pengurus/ketua.svg'");
  }
  if (!colNames.has('sekretaris_foto_url')) {
    await db.exec("ALTER TABLE rt_settings ADD COLUMN sekretaris_foto_url TEXT NOT NULL DEFAULT '/pengurus/sekretaris.svg'");
  }
  if (!colNames.has('bendahara_foto_url')) {
    await db.exec("ALTER TABLE rt_settings ADD COLUMN bendahara_foto_url TEXT NOT NULL DEFAULT '/pengurus/bendahara.svg'");
  }
  if (!colNames.has('periode_jabatan')) {
    await db.exec("ALTER TABLE rt_settings ADD COLUMN periode_jabatan TEXT NOT NULL DEFAULT '2024–2027'");
  }

  const userCols = await db.all<{ name: string }>('PRAGMA table_info(users)');
  const userColNames = new Set(userCols.map((c) => c.name));
  if (!userColNames.has('approval_status')) {
    await db.exec("ALTER TABLE users ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'APPROVED'");
  }
  if (!userColNames.has('review_note')) {
    await db.exec("ALTER TABLE users ADD COLUMN review_note TEXT DEFAULT ''");
  }
  if (!userColNames.has('reviewed_by')) {
    await db.exec('ALTER TABLE users ADD COLUMN reviewed_by INTEGER');
  }
  if (!userColNames.has('reviewed_at')) {
    await db.exec('ALTER TABLE users ADD COLUMN reviewed_at TEXT');
  }
  if (!userColNames.has('foto_url')) {
    await db.exec("ALTER TABLE users ADD COLUMN foto_url TEXT DEFAULT ''");
  }

  const wargaCols = await db.all<{ name: string; notnull: number }>('PRAGMA table_info(warga)');
  const wargaColNames = new Set(wargaCols.map((c) => c.name));
  if (!wargaColNames.has('status_nikah')) {
    await db.exec('ALTER TABLE warga ADD COLUMN status_nikah TEXT');
  }

  const inviteCols = await db.all<{ name: string }>('PRAGMA table_info(registration_invites)');
  const inviteColNames = new Set(inviteCols.map((c) => c.name));
  if (!inviteColNames.has('short_code')) {
    await db.exec('ALTER TABLE registration_invites ADD COLUMN short_code TEXT');
    await db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_registration_invites_short_code ON registration_invites(short_code)');
  }
  if (!inviteColNames.has('signed_jwt')) {
    await db.exec('ALTER TABLE registration_invites ADD COLUMN signed_jwt TEXT');
  }
  const kkIdCol = wargaCols.find((c) => c.name === 'kk_id');
  if (kkIdCol && kkIdCol.notnull === 1) {
    await db.exec('PRAGMA foreign_keys = OFF;');
    await db.exec(`
      CREATE TABLE warga_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kk_id INTEGER,
        nik TEXT NOT NULL UNIQUE,
        nama_lengkap TEXT NOT NULL,
        jenis_kelamin TEXT NOT NULL CHECK (jenis_kelamin IN ('L', 'P')),
        tempat_lahir TEXT NOT NULL DEFAULT '',
        tanggal_lahir TEXT NOT NULL,
        agama TEXT NOT NULL DEFAULT 'Islam',
        pekerjaan TEXT NOT NULL DEFAULT 'Karyawan Swasta',
        status_nikah TEXT CHECK (status_nikah IN ('BELUM_KAWIN', 'KAWIN', 'CERAI_HIDUP', 'CERAI_MATI')),
        hubungan_keluarga TEXT NOT NULL DEFAULT 'Kepala Keluarga',
        no_wa TEXT DEFAULT '',
        status_hidup TEXT NOT NULL CHECK (status_hidup IN ('Hidup', 'Meninggal', 'Pindah')) DEFAULT 'Hidup',
        created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
        FOREIGN KEY (kk_id) REFERENCES kartu_keluarga(id) ON DELETE CASCADE
      );
      INSERT INTO warga_new (id, kk_id, nik, nama_lengkap, jenis_kelamin, tempat_lahir, tanggal_lahir, agama, pekerjaan, status_nikah, hubungan_keluarga, no_wa, status_hidup, created_at, updated_at)
      SELECT id, kk_id, nik, nama_lengkap, jenis_kelamin, tempat_lahir, tanggal_lahir, agama, pekerjaan, status_nikah, hubungan_keluarga, no_wa, status_hidup, created_at, updated_at FROM warga;
      DROP TABLE warga;
      ALTER TABLE warga_new RENAME TO warga;
    `);
    await db.exec('PRAGMA foreign_keys = ON;');
  }
}
