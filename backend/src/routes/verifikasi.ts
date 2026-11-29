import { Router } from 'express';
import { getDb } from '../db/database';
import { asyncHandler, maskNikOrKk } from '../middleware/auth';

const router = Router();

router.get(
  '/:token',
  asyncHandler(async (req, res) => {
    const { token } = req.params;
    const db = getDb();

    const settings = await db.get(
      'SELECT nama_rt, rt_nomor, rw_nomor, kelurahan, kecamatan, kota, ketua_nama FROM rt_settings WHERE id = 1'
    );

    const surat = await db.get<Record<string, any>>(
      `SELECT s.id, s.arah, s.nomor_surat, s.jenis_surat, s.keperluan, s.status, s.tanggal_surat, s.approved_at, s.qr_token,
              COALESCE(w.nama_lengkap, u.nama) as nama_pemohon, w.nik as nik_pemohon
       FROM surat s
       LEFT JOIN warga w ON s.warga_id = w.id
       LEFT JOIN users u ON s.pemohon_user_id = u.id
       WHERE s.qr_token = ?`,
      token
    );

    if (surat) {
      res.json({
        valid: surat.status === 'Disetujui',
        type: 'SURAT',
        settings,
        document: {
          nomor_surat: surat.nomor_surat,
          jenis_surat: surat.jenis_surat,
          arah: surat.arah,
          nama_pemohon: surat.nama_pemohon,
          nik_masked: maskNikOrKk(surat.nik_pemohon),
          keperluan: surat.keperluan,
          status: surat.status,
          tanggal_surat: surat.tanggal_surat,
          approved_at: surat.approved_at,
          qr_token: surat.qr_token,
        },
      });
      return;
    }

    const laporan = await db.get<Record<string, any>>(
      'SELECT * FROM laporan_publikasi WHERE qr_token = ?',
      token
    );

    if (laporan) {
      res.json({
        valid: true,
        type: 'LAPORAN',
        settings,
        document: {
          jenis_laporan: laporan.jenis_laporan,
          judul: laporan.judul,
          periode_label: laporan.periode_label,
          tanggal_mulai: laporan.tanggal_mulai,
          tanggal_selesai: laporan.tanggal_selesai,
          ditandatangani_oleh: laporan.ditandatangani_oleh,
          jabatan_penandatangan: laporan.jabatan_penandatangan,
          created_at: laporan.created_at,
          qr_token: laporan.qr_token,
        },
      });
      return;
    }

    res.status(404).json({
      valid: false,
      error: 'Token QR Code tidak ditemukan atau dokumen belum disahkan.',
    });
  })
);

export default router;
