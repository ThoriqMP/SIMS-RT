import { Router } from 'express';
import crypto from 'crypto';
import { getDb, getSettings, nowDateTimeStr, todayDateStr } from '../db/database';
import { AuthRequest, asyncHandler, requireAuth, requireRoles } from '../middleware/auth';
import { generateSuratPdf } from '../services/pdfService';
import { sendWaNotification } from '../services/waService';
import { RtSettings } from '../types';

const router = Router();

function toRomanMonth(monthOneBased: number): string {
  const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  return romans[monthOneBased - 1] || 'I';
}

async function generateNomorSurat(settings: RtSettings): Promise<string> {
  const db = getDb();
  const now = new Date();
  const year = now.getFullYear();
  const monthRoman = toRomanMonth(now.getMonth() + 1);
  const countRow = await db.get<{ cnt: number }>(
    "SELECT COUNT(*) as cnt FROM surat WHERE arah = 'Keluar' AND nomor_surat IS NOT NULL AND SUBSTR(tanggal_surat, 1, 4) = ?",
    String(year)
  );
  const nextNum = String((countRow?.cnt || 0) + 1).padStart(3, '0');
  return `${nextNum}/RT-${settings.rt_nomor}/RW-${settings.rw_nomor}/${monthRoman}/${year}`;
}

// FR-2.1 List surat
router.get(
  '/',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.user!;
    const { arah, status, jenis_surat } = req.query as Record<string, string | undefined>;

    let sql = `
      SELECT s.*,
             COALESCE(w.nama_lengkap, u.nama) as nama_pemohon,
             w.nik as nik_pemohon,
             kk.no_kk,
             kk.alamat as alamat_pemohon
      FROM surat s
      LEFT JOIN warga w ON s.warga_id = w.id
      LEFT JOIN kartu_keluarga kk ON s.kk_id = kk.id
      LEFT JOIN users u ON s.pemohon_user_id = u.id
      WHERE 1=1
    `;
    const params: Array<string | number> = [];

    if (user.role === 'WARGA') {
      sql += " AND s.arah = 'Keluar' AND (s.pemohon_user_id = ? OR (s.kk_id IS NOT NULL AND s.kk_id = ?))";
      params.push(user.id, user.kk_id || -1);
    }
    if (arah) {
      sql += ' AND s.arah = ?';
      params.push(arah);
    }
    if (status) {
      sql += ' AND s.status = ?';
      params.push(status);
    }
    if (jenis_surat) {
      sql += ' AND s.jenis_surat = ?';
      params.push(jenis_surat);
    }

    sql += ' ORDER BY s.id DESC';
    const items = await db.all(sql, ...params);
    res.json({ items });
  })
);

// FR-2.1 Ajukan surat (Warga) atau catat surat masuk/keluar (Sekretaris)
router.post(
  '/',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.user!;
    const { arah, nomor_surat, jenis_surat, warga_id, pengirim_asal, keperluan, keterangan, tanggal_surat } = req.body;

    if (!jenis_surat || !keperluan) {
      res.status(400).json({ error: 'Jenis surat dan keperluan wajib diisi.' });
      return;
    }

    const direction = arah === 'Masuk' && ['SEKRETARIS', 'KETUA_RT'].includes(user.role) ? 'Masuk' : 'Keluar';

    const resolvedWargaId = warga_id ? Number(warga_id) : user.warga_id;
    let resolvedKkId = user.kk_id;

    if (resolvedWargaId) {
      const w = await db.get<{ id: number; kk_id: number }>('SELECT id, kk_id FROM warga WHERE id = ?', resolvedWargaId);
      if (w) {
        if (user.role === 'WARGA' && user.kk_id && w.kk_id !== user.kk_id) {
          res.status(403).json({ error: 'Anda hanya dapat mengajukan surat untuk anggota KK Anda sendiri.' });
          return;
        }
        resolvedKkId = w.kk_id;
      }
    }

    const initialStatus = direction === 'Masuk' ? 'Disetujui' : 'Menunggu';
    const qrToken = direction === 'Masuk' ? crypto.randomBytes(12).toString('hex') : null;

    const result = await db.run(
      `INSERT INTO surat (
         arah, nomor_surat, jenis_surat, pemohon_user_id, warga_id, kk_id,
         pengirim_asal, keperluan, keterangan, status, qr_token, tanggal_surat
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      direction,
      direction === 'Masuk' ? nomor_surat || `MSK-${Date.now()}` : null,
      jenis_surat,
      user.id,
      resolvedWargaId ?? null,
      resolvedKkId ?? null,
      pengirim_asal || '',
      keperluan,
      keterangan || '',
      initialStatus,
      qrToken,
      tanggal_surat || todayDateStr()
    );

    const created = await db.get('SELECT * FROM surat WHERE id = ?', result.lastInsertRowid);
    res.status(201).json({ item: created });
  })
);

// FR-2.2 Verifikasi Sekretaris + Penomoran Otomatis
router.patch(
  '/:id/verifikasi',
  requireAuth,
  requireRoles('SEKRETARIS', 'KETUA_RT'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = req.params;
    const { action, catatan_penolakan } = req.body as { action: 'verifikasi' | 'tolak'; catatan_penolakan?: string };
    const db = getDb();

    const surat = await db.get<Record<string, any>>('SELECT * FROM surat WHERE id = ?', Number(id));
    if (!surat) {
      res.status(404).json({ error: 'Surat tidak ditemukan.' });
      return;
    }

    if (action === 'tolak') {
      await db.run(
        `UPDATE surat SET status = 'Ditolak', catatan_penolakan = ?, verified_by = ?, verified_at = ? WHERE id = ?`,
        catatan_penolakan || 'Berkas tidak lengkap',
        req.user!.id,
        nowDateTimeStr(),
        Number(id)
      );
    } else {
      const settings = await getSettings();
      const nomorSurat = surat.nomor_surat || (await generateNomorSurat(settings));
      await db.run(
        `UPDATE surat SET status = 'Diverifikasi', nomor_surat = ?, verified_by = ?, verified_at = ? WHERE id = ?`,
        nomorSurat,
        req.user!.id,
        nowDateTimeStr(),
        Number(id)
      );
    }

    const updated = await db.get('SELECT * FROM surat WHERE id = ?', Number(id));
    res.json({ item: updated });
  })
);

// FR-2.3 Persetujuan Ketua RT & Tanda Tangan Digital (QR Code)
router.patch(
  '/:id/setujui',
  requireAuth,
  requireRoles('KETUA_RT'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = req.params;
    const { action, catatan_penolakan } = req.body as { action: 'setujui' | 'tolak'; catatan_penolakan?: string };
    const db = getDb();

    const surat = await db.get<Record<string, any>>(
      `SELECT s.*, u.no_wa as user_wa, u.nama as user_nama, w.no_wa as warga_wa, w.nama_lengkap as warga_nama
       FROM surat s
       LEFT JOIN users u ON s.pemohon_user_id = u.id
       LEFT JOIN warga w ON s.warga_id = w.id
       WHERE s.id = ?`,
      Number(id)
    );

    if (!surat) {
      res.status(404).json({ error: 'Surat tidak ditemukan.' });
      return;
    }

    if (action === 'tolak') {
      await db.run(
        `UPDATE surat SET status = 'Ditolak', catatan_penolakan = ?, approved_by = ?, approved_at = ? WHERE id = ?`,
        catatan_penolakan || 'Ditolak oleh Ketua RT',
        req.user!.id,
        nowDateTimeStr(),
        Number(id)
      );
    } else {
      const settings = await getSettings();
      const nomorSurat = surat.nomor_surat || (await generateNomorSurat(settings));
      const qrToken = surat.qr_token || crypto.randomBytes(12).toString('hex');

      await db.run(
        `UPDATE surat SET
           status = 'Disetujui',
           nomor_surat = ?,
           qr_token = ?,
           approved_by = ?,
           approved_at = ?
         WHERE id = ?`,
        nomorSurat,
        qrToken,
        req.user!.id,
        nowDateTimeStr(),
        Number(id)
      );

      const targetWa = surat.warga_wa || surat.user_wa || '-';
      const targetName = surat.warga_nama || surat.user_nama || 'Warga';
      await sendWaNotification(
        targetWa,
        targetName,
        'SURAT_SELESAI',
        `Yth. ${targetName}, pengajuan ${surat.jenis_surat} (${nomorSurat}) telah disetujui Ketua RT dan siap diunduh di aplikasi SIM-RT.`
      );
    }

    const updated = await db.get('SELECT * FROM surat WHERE id = ?', Number(id));
    res.json({ item: updated });
  })
);

// Download PDF Surat dengan QR Code
router.get(
  '/:id/pdf',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = req.params;
    const db = getDb();
    const user = req.user!;

    const surat = await db.get<Record<string, any>>(
      `SELECT s.*, COALESCE(w.nama_lengkap, u.nama) as nama_pemohon
       FROM surat s
       LEFT JOIN warga w ON s.warga_id = w.id
       LEFT JOIN users u ON s.pemohon_user_id = u.id
       WHERE s.id = ?`,
      Number(id)
    );

    if (!surat) {
      res.status(404).json({ error: 'Surat tidak ditemukan.' });
      return;
    }

    if (user.role === 'WARGA' && surat.pemohon_user_id !== user.id && surat.kk_id !== user.kk_id) {
      res.status(403).json({ error: 'Anda tidak memiliki akses mengunduh surat ini.' });
      return;
    }

    const warga = surat.warga_id
      ? await db.get<Record<string, any>>('SELECT * FROM warga WHERE id = ?', surat.warga_id)
      : undefined;
    const kk = surat.kk_id
      ? await db.get<Record<string, any>>('SELECT * FROM kartu_keluarga WHERE id = ?', surat.kk_id)
      : undefined;
    const settings = await getSettings();

    const origin = process.env.PUBLIC_APP_URL || `${req.protocol}://${req.get('host')?.replace(':4000', ':5173')}`;
    const verifyUrl = `${origin}/verifikasi/${surat.qr_token || 'DRAFT'}`;

    const pdfBuffer = await generateSuratPdf(surat, warga, kk, settings, verifyUrl);
    const safeFilename = (surat.nomor_surat || `surat-${surat.id}`).replace(/[^a-zA-Z0-9_-]/g, '_');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${safeFilename}.pdf"`);
    res.send(pdfBuffer);
  })
);

export default router;
