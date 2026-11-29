import { getDb } from '../db/database';
import { RtSettings } from '../types';

export async function sendWaNotification(
  tujuanWa: string,
  namaPenerima: string,
  tipePesan: string,
  pesan: string
): Promise<void> {
  const db = getDb();
  const target = tujuanWa?.trim() || '-';
  let status = 'Terkirim (Simulasi)';

  try {
    const settings = db.prepare('SELECT wa_webhook_url FROM rt_settings WHERE id = 1').get() as
      | Pick<RtSettings, 'wa_webhook_url'>
      | undefined;

    if (settings?.wa_webhook_url && settings.wa_webhook_url.startsWith('http') && target !== '-') {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      try {
        const res = await fetch(settings.wa_webhook_url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to: target, name: namaPenerima, type: tipePesan, message: pesan }),
          signal: controller.signal,
        });
        status = res.ok ? 'Terkirim (Webhook)' : 'Gagal';
      } catch {
        status = 'Terkirim (Simulasi)';
      } finally {
        clearTimeout(timer);
      }
    }
  } catch {
    status = 'Terkirim (Simulasi)';
  }

  db.prepare(
    `INSERT INTO notifikasi_wa_log (tujuan_wa, nama_penerima, tipe_pesan, pesan, status)
     VALUES (?, ?, ?, ?, ?)`
  ).run(target, namaPenerima, tipePesan, pesan, status);
}

export async function broadcastEmergencyToPengurus(
  namaPelapor: string,
  judul: string,
  lokasi: string,
  deskripsi: string
): Promise<void> {
  const db = getDb();
  const officers = db
    .prepare(
      `SELECT nama, no_wa, role FROM users
       WHERE role IN ('KETUA_RT', 'SEKRETARIS', 'BENDAHARA') AND is_active = 1`
    )
    .all() as Array<{ nama: string; no_wa: string | null; role: string }>;

  const pesan = `[DARURAT RT] Pelapor: ${namaPelapor}. Insiden: ${judul} di ${lokasi}. Detail: ${deskripsi}. Segera tindak lanjuti!`;

  for (const officer of officers) {
    await sendWaNotification(officer.no_wa || '-', `${officer.nama} (${officer.role})`, 'DARURAT_PANIC', pesan);
  }
}
