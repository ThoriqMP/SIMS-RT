import { Router } from 'express';
import { getDb, nowDateTimeStr } from '../db/database';
import { AuthRequest, asyncHandler, isPengurus, maskNikOrKk, requireAuth, requireRoles } from '../middleware/auth';

const router = Router();

function calculateAge(dobStr: string): number {
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return 30;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

function isUniqueError(err: any): boolean {
  return String(err?.message || '').includes('UNIQUE') || err?.code === '23505';
}

// FR-1.4 Dasbor Demografi
router.get(
  '/dashboard',
  requireAuth,
  asyncHandler(async (_req, res) => {
    const db = getDb();

    const kkList = await db.all<Record<string, any>>(
      "SELECT * FROM kartu_keluarga WHERE status_aktif = 'Aktif'"
    );
    const wargaList = await db.all<Record<string, any>>(
      "SELECT * FROM warga WHERE status_hidup = 'Hidup'"
    );

    const totalKk = kkList.length;
    const totalJiwa = wargaList.length;
    const lakiLaki = wargaList.filter((w) => w.jenis_kelamin === 'L').length;
    const perempuan = wargaList.filter((w) => w.jenis_kelamin === 'P').length;

    const usia = { balita: 0, anakRemaja: 0, produktif: 0, lansia: 0 };
    for (const w of wargaList) {
      const age = calculateAge(w.tanggal_lahir);
      if (age <= 5) usia.balita++;
      else if (age <= 17) usia.anakRemaja++;
      else if (age <= 59) usia.produktif++;
      else usia.lansia++;
    }

    const hunian = {
      Tetap: kkList.filter((k) => k.status_hunian === 'Tetap').length,
      Kontrak: kkList.filter((k) => k.status_hunian === 'Kontrak').length,
      Kost: kkList.filter((k) => k.status_hunian === 'Kost').length,
    };

    const ekonomi = {
      Mampu: kkList.filter((k) => k.status_ekonomi === 'Mampu').length,
      PraSejahtera: kkList.filter((k) => k.status_ekonomi === 'Pra-Sejahtera').length,
    };

    const mutasiTrend = await db.all(
      `SELECT SUBSTR(tanggal_kejadian, 1, 7) as bulan,
              SUM(CASE WHEN jenis_mutasi = 'Lahir' THEN 1 ELSE 0 END) as lahir,
              SUM(CASE WHEN jenis_mutasi = 'Datang' THEN 1 ELSE 0 END) as datang,
              SUM(CASE WHEN jenis_mutasi = 'Mati' THEN 1 ELSE 0 END) as mati,
              SUM(CASE WHEN jenis_mutasi = 'Pindah' THEN 1 ELSE 0 END) as pindah
       FROM mutasi_warga
       GROUP BY SUBSTR(tanggal_kejadian, 1, 7)
       ORDER BY bulan ASC
       LIMIT 6`
    );

    res.json({
      totalKk,
      totalJiwa,
      gender: { lakiLaki, perempuan },
      usia,
      hunian,
      ekonomi,
      mutasiTrend,
    });
  })
);

// FR-1.2 Kartu Keluarga
router.get(
  '/kk',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.user!;
    const { search, status_hunian, status_ekonomi } = req.query as Record<string, string | undefined>;

    let sql = `
      SELECT kk.*,
        (SELECT COUNT(*) FROM warga w WHERE w.kk_id = kk.id AND w.status_hidup = 'Hidup') as jumlah_anggota
      FROM kartu_keluarga kk
      WHERE 1=1
    `;
    const params: Array<string | number> = [];

    if (user.role === 'WARGA') {
      if (!user.kk_id) {
        res.json({ items: [] });
        return;
      }
      sql += ' AND kk.id = ?';
      params.push(user.kk_id);
    } else {
      if (status_hunian) {
        sql += ' AND kk.status_hunian = ?';
        params.push(status_hunian);
      }
      if (status_ekonomi) {
        sql += ' AND kk.status_ekonomi = ?';
        params.push(status_ekonomi);
      }
      if (search) {
        sql += ' AND (kk.kepala_keluarga LIKE ? OR kk.no_kk LIKE ? OR kk.alamat LIKE ?)';
        const like = `%${search}%`;
        params.push(like, like, like);
      }
    }

    sql += ' ORDER BY kk.id DESC';
    const rows = await db.all<Record<string, any>>(sql, ...params);

    const items = rows.map((r) => ({
      ...r,
      no_kk: isPengurus(user.role) || user.role === 'RW' || r.id === user.kk_id ? r.no_kk : maskNikOrKk(r.no_kk),
    }));

    res.json({ items });
  })
);

router.post(
  '/kk',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT'),
  asyncHandler(async (req, res) => {
    const { no_kk, kepala_keluarga, alamat, rt, rw, status_hunian, status_ekonomi } = req.body;
    if (!no_kk || !kepala_keluarga || !alamat) {
      res.status(400).json({ error: 'Nomor KK, Kepala Keluarga, dan Alamat wajib diisi.' });
      return;
    }

    const db = getDb();
    try {
      const result = await db.run(
        `INSERT INTO kartu_keluarga (no_kk, kepala_keluarga, alamat, rt, rw, status_hunian, status_ekonomi)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        String(no_kk).trim(),
        String(kepala_keluarga).trim(),
        String(alamat).trim(),
        rt || '003',
        rw || '002',
        status_hunian || 'Tetap',
        status_ekonomi || 'Mampu'
      );

      const created = await db.get('SELECT * FROM kartu_keluarga WHERE id = ?', result.lastInsertRowid);
      res.status(201).json({ item: created });
    } catch (err: any) {
      if (isUniqueError(err)) {
        res.status(409).json({ error: 'Nomor KK sudah terdaftar.' });
        return;
      }
      throw err;
    }
  })
);

router.put(
  '/kk/:id',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT'),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { kepala_keluarga, alamat, status_hunian, status_ekonomi, status_aktif } = req.body;
    const db = getDb();

    const existing = await db.get('SELECT id FROM kartu_keluarga WHERE id = ?', Number(id));
    if (!existing) {
      res.status(404).json({ error: 'Data Kartu Keluarga tidak ditemukan.' });
      return;
    }

    await db.run(
      `UPDATE kartu_keluarga SET
         kepala_keluarga = COALESCE(?, kepala_keluarga),
         alamat = COALESCE(?, alamat),
         status_hunian = COALESCE(?, status_hunian),
         status_ekonomi = COALESCE(?, status_ekonomi),
         status_aktif = COALESCE(?, status_aktif),
         updated_at = ?
       WHERE id = ?`,
      kepala_keluarga ?? null,
      alamat ?? null,
      status_hunian ?? null,
      status_ekonomi ?? null,
      status_aktif ?? null,
      nowDateTimeStr(),
      Number(id)
    );

    const updated = await db.get('SELECT * FROM kartu_keluarga WHERE id = ?', Number(id));
    res.json({ item: updated });
  })
);

// FR-1.2 Warga
router.get(
  '/warga',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.user!;
    const { search, kk_id, status_hidup, status_ekonomi } = req.query as Record<string, string | undefined>;

    let sql = `
      SELECT w.*, kk.no_kk, kk.alamat, kk.status_hunian, kk.status_ekonomi
      FROM warga w
      JOIN kartu_keluarga kk ON w.kk_id = kk.id
      WHERE 1=1
    `;
    const params: Array<string | number> = [];

    if (user.role === 'WARGA') {
      if (!user.kk_id) {
        res.json({ items: [] });
        return;
      }
      sql += ' AND w.kk_id = ?';
      params.push(user.kk_id);
    } else {
      if (kk_id) {
        sql += ' AND w.kk_id = ?';
        params.push(Number(kk_id));
      }
      if (status_hidup) {
        sql += ' AND w.status_hidup = ?';
        params.push(status_hidup);
      }
      if (status_ekonomi) {
        sql += ' AND kk.status_ekonomi = ?';
        params.push(status_ekonomi);
      }
      if (search) {
        sql += ' AND (w.nama_lengkap LIKE ? OR w.nik LIKE ? OR kk.alamat LIKE ?)';
        const like = `%${search}%`;
        params.push(like, like, like);
      }
    }

    sql += ' ORDER BY w.kk_id ASC, w.id ASC';
    const rows = await db.all<Record<string, any>>(sql, ...params);

    const items = rows.map((r) => {
      const canSeeFull = isPengurus(user.role) || user.role === 'RW' || r.kk_id === user.kk_id;
      return {
        ...r,
        nik: canSeeFull ? r.nik : maskNikOrKk(r.nik),
        no_kk: canSeeFull ? r.no_kk : maskNikOrKk(r.no_kk),
        umur: calculateAge(r.tanggal_lahir),
      };
    });

    res.json({ items });
  })
);

router.post(
  '/warga',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT'),
  asyncHandler(async (req, res) => {
    const {
      kk_id,
      nik,
      nama_lengkap,
      jenis_kelamin,
      tempat_lahir,
      tanggal_lahir,
      agama,
      pekerjaan,
      hubungan_keluarga,
      no_wa,
    } = req.body;

    if (!kk_id || !nik || !nama_lengkap || !jenis_kelamin || !tempat_lahir || !tanggal_lahir) {
      res.status(400).json({ error: 'KK, NIK, Nama, Jenis Kelamin, Tempat & Tanggal Lahir wajib diisi.' });
      return;
    }

    const db = getDb();
    try {
      const result = await db.run(
        `INSERT INTO warga (kk_id, nik, nama_lengkap, jenis_kelamin, tempat_lahir, tanggal_lahir, agama, pekerjaan, hubungan_keluarga, no_wa)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        Number(kk_id),
        String(nik).trim(),
        String(nama_lengkap).trim(),
        jenis_kelamin,
        tempat_lahir,
        tanggal_lahir,
        agama || 'Islam',
        pekerjaan || '-',
        hubungan_keluarga || 'Anggota Keluarga',
        no_wa || ''
      );

      const created = await db.get('SELECT * FROM warga WHERE id = ?', result.lastInsertRowid);
      res.status(201).json({ item: created });
    } catch (err: any) {
      if (isUniqueError(err)) {
        res.status(409).json({ error: 'NIK sudah terdaftar.' });
        return;
      }
      throw err;
    }
  })
);

router.put(
  '/warga/:id',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT'),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const body = req.body;
    const db = getDb();

    const existing = await db.get('SELECT id FROM warga WHERE id = ?', Number(id));
    if (!existing) {
      res.status(404).json({ error: 'Data warga tidak ditemukan.' });
      return;
    }

    await db.run(
      `UPDATE warga SET
         nama_lengkap = COALESCE(?, nama_lengkap),
         jenis_kelamin = COALESCE(?, jenis_kelamin),
         tempat_lahir = COALESCE(?, tempat_lahir),
         tanggal_lahir = COALESCE(?, tanggal_lahir),
         agama = COALESCE(?, agama),
         pekerjaan = COALESCE(?, pekerjaan),
         hubungan_keluarga = COALESCE(?, hubungan_keluarga),
         no_wa = COALESCE(?, no_wa),
         status_hidup = COALESCE(?, status_hidup),
         updated_at = ?
       WHERE id = ?`,
      body.nama_lengkap ?? null,
      body.jenis_kelamin ?? null,
      body.tempat_lahir ?? null,
      body.tanggal_lahir ?? null,
      body.agama ?? null,
      body.pekerjaan ?? null,
      body.hubungan_keluarga ?? null,
      body.no_wa ?? null,
      body.status_hidup ?? null,
      nowDateTimeStr(),
      Number(id)
    );

    const updated = await db.get('SELECT * FROM warga WHERE id = ?', Number(id));
    res.json({ item: updated });
  })
);

// FR-1.3 Pencatatan Mutasi Warga
router.get(
  '/mutasi',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT', 'BENDAHARA', 'RW'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const { jenis_mutasi, dari, sampai } = req.query as Record<string, string | undefined>;

    let sql = `
      SELECT m.*, kk.no_kk, kk.alamat, u.nama as dicatat_oleh
      FROM mutasi_warga m
      LEFT JOIN kartu_keluarga kk ON m.kk_id = kk.id
      LEFT JOIN users u ON m.created_by = u.id
      WHERE 1=1
    `;
    const params: Array<string> = [];
    if (jenis_mutasi) {
      sql += ' AND m.jenis_mutasi = ?';
      params.push(jenis_mutasi);
    }
    if (dari) {
      sql += ' AND m.tanggal_kejadian >= ?';
      params.push(dari);
    }
    if (sampai) {
      sql += ' AND m.tanggal_kejadian <= ?';
      params.push(sampai);
    }
    sql += ' ORDER BY m.tanggal_kejadian DESC, m.id DESC';

    const items = await db.all(sql, ...params);
    res.json({ items });
  })
);

router.post(
  '/mutasi',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT'),
  asyncHandler(async (req: AuthRequest, res) => {
    const {
      warga_id,
      kk_id,
      nama_warga,
      nik_warga,
      jenis_kelamin,
      jenis_mutasi,
      tanggal_kejadian,
      keterangan,
      dokumen_pendukung,
      tambah_ke_warga,
      tempat_lahir,
      tanggal_lahir,
      hubungan_keluarga,
    } = req.body;

    if (!jenis_mutasi || !tanggal_kejadian) {
      res.status(400).json({ error: 'Jenis mutasi dan tanggal kejadian wajib diisi.' });
      return;
    }

    const db = getDb();
    try {
      const outcome = await db.transaction(async (tx) => {
        let resolvedWargaId = warga_id ? Number(warga_id) : null;
        let resolvedNama = nama_warga ? String(nama_warga).trim() : '';
        let resolvedNik = nik_warga ? String(nik_warga).trim() : '';
        let resolvedJk = jenis_kelamin || 'L';
        let resolvedKkId = kk_id ? Number(kk_id) : null;

        if (resolvedWargaId) {
          const w = await tx.get<Record<string, any>>('SELECT * FROM warga WHERE id = ?', resolvedWargaId);
          if (!w) {
            return { errorStatus: 404, error: 'Data warga yang dipilih tidak ditemukan.' } as const;
          }
          resolvedNama = w.nama_lengkap;
          resolvedNik = w.nik;
          resolvedJk = w.jenis_kelamin;
          resolvedKkId = resolvedKkId ?? w.kk_id;

          if (jenis_mutasi === 'Mati') {
            await tx.run(
              "UPDATE warga SET status_hidup = 'Meninggal', updated_at = ? WHERE id = ?",
              nowDateTimeStr(),
              resolvedWargaId
            );
          } else if (jenis_mutasi === 'Pindah') {
            await tx.run(
              "UPDATE warga SET status_hidup = 'Pindah', updated_at = ? WHERE id = ?",
              nowDateTimeStr(),
              resolvedWargaId
            );
          }
        } else if (
          (jenis_mutasi === 'Lahir' || jenis_mutasi === 'Datang') &&
          tambah_ke_warga &&
          resolvedKkId &&
          resolvedNik &&
          resolvedNama
        ) {
          const insertW = await tx.run(
            `INSERT INTO warga (kk_id, nik, nama_lengkap, jenis_kelamin, tempat_lahir, tanggal_lahir, agama, pekerjaan, hubungan_keluarga, status_hidup)
             VALUES (?, ?, ?, ?, ?, ?, 'Islam', ?, ?, 'Hidup')`,
            resolvedKkId,
            resolvedNik,
            resolvedNama,
            resolvedJk,
            tempat_lahir || 'Bekasi',
            tanggal_lahir || tanggal_kejadian,
            jenis_mutasi === 'Lahir' ? 'Belum Bekerja' : 'Wiraswasta',
            hubungan_keluarga || (jenis_mutasi === 'Lahir' ? 'Anak' : 'Anggota Keluarga')
          );
          resolvedWargaId = insertW.lastInsertRowid;
        }

        if (!resolvedNama) {
          return { errorStatus: 400, error: 'Nama warga wajib diisi.' } as const;
        }

        const resInsert = await tx.run(
          `INSERT INTO mutasi_warga (warga_id, kk_id, nama_warga, nik_warga, jenis_kelamin, jenis_mutasi, tanggal_kejadian, keterangan, dokumen_pendukung, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          resolvedWargaId,
          resolvedKkId,
          resolvedNama,
          resolvedNik,
          resolvedJk,
          jenis_mutasi,
          tanggal_kejadian,
          keterangan || '',
          dokumen_pendukung || '',
          req.user!.id
        );

        const created = await tx.get('SELECT * FROM mutasi_warga WHERE id = ?', resInsert.lastInsertRowid);
        return { item: created } as const;
      });

      if ('error' in outcome) {
        res.status(outcome.errorStatus!).json({ error: outcome.error });
        return;
      }
      res.status(201).json({ item: outcome.item });
    } catch (err: any) {
      if (isUniqueError(err)) {
        res.status(409).json({ error: 'NIK sudah terdaftar di data warga.' });
        return;
      }
      throw err;
    }
  })
);

export default router;
