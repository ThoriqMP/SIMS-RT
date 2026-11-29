import { AlertTriangle } from 'lucide-react';

interface DemoNoticeModalProps {
  open: boolean;
  onDismiss: () => void;
}

const WHATSAPP_ACTIVATION_URL =
  'https://wa.me/6285155238654?text=Halo,%20saya%20ingin%20aktivasi%20lisensi%20SIM-RT';

export function DemoNoticeModal({ open, onDismiss }: DemoNoticeModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-notice-title"
      className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="max-w-md w-full mx-4 rounded-2xl bg-white p-6 shadow-xl space-y-4">
        <div className="flex flex-col items-center text-center space-y-2.5">
          <div className="h-12 w-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <span className="inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
            VERSI DEMO / EVALUASI
          </span>
          <h2 id="demo-notice-title" className="text-lg font-extrabold text-slate-900 leading-snug">
            Anda Menggunakan SIM-RT Versi Demo
          </h2>
        </div>

        <div className="text-xs sm:text-sm text-slate-600 leading-relaxed space-y-2.5">
          <p>
            Sistem ini disediakan khusus untuk keperluan simulasi dan uji coba fitur. Mohon perhatikan ketentuan berikut
            sebelum melanjutkan:
          </p>
          <ul className="list-disc pl-4 space-y-1.5 text-slate-700">
            <li>
              <strong>Penghapusan Data Mingguan:</strong> Seluruh data yang diinput (data warga, surat, dan kas) akan
              di-reset otomatis setiap minggu untuk menjaga stabilitas dan kecepatan server agar tidak lag.
            </li>
            <li>
              <strong>Batasan Tanggung Jawab:</strong> Pengembang tidak bertanggung jawab atas kehilangan data operasional
              yang disimpan pada lingkungan demo ini.
            </li>
            <li>
              <strong>Aktivasi Lisensi:</strong> Untuk penggunaan resmi di lingkungan RT/RW dengan penyimpanan data
              permanen dan dukungan penuh, silakan lakukan pembayaran dan aktivasi lisensi.
            </li>
          </ul>
        </div>

        <div className="pt-1">
          <a
            href={WHATSAPP_ACTIVATION_URL}
            target="_blank"
            rel="noreferrer"
            className="block text-center w-full py-3 rounded-xl bg-blue-800 hover:bg-blue-900 text-white font-semibold text-sm transition"
          >
            Aktivasi Lisensi Sekarang
          </a>
          <button
            type="button"
            onClick={onDismiss}
            className="w-full py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-sm mt-2.5 transition"
          >
            Mengerti, Lanjutkan Uji Coba
          </button>
        </div>
      </div>
    </div>
  );
}
