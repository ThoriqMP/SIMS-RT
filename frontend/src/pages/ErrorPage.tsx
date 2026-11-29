import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, Home, RefreshCw, ServerCrash, ShieldAlert, WifiOff } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';

export type ErrorVariant = '404' | '403' | '500' | 'network';

interface ErrorPageProps {
  variant?: ErrorVariant;
  title?: string;
  message?: string;
  onRetry?: () => void;
}

const ERROR_CONFIG: Record<
  ErrorVariant,
  {
    code: string;
    badge: string;
    title: string;
    message: string;
    icon: typeof Compass;
    accentBg: string;
    accentBorder: string;
    accentText: string;
  }
> = {
  '404': {
    code: '404',
    badge: '404 • HALAMAN TIDAK DITEMUKAN',
    title: 'Halaman yang Anda cari tidak tersedia',
    message:
      'Tautan mungkin sudah berubah, dipindahkan, atau salah ketik. Silakan kembali ke beranda atau halaman sebelumnya.',
    icon: Compass,
    accentBg: 'bg-blue-50',
    accentBorder: 'border-blue-200',
    accentText: 'text-[#1931C4]',
  },
  '403': {
    code: '403',
    badge: '403 • AKSES DIBATASI',
    title: 'Anda tidak memiliki izin mengakses halaman ini',
    message:
      'Halaman atau fitur ini hanya tersedia untuk peran pengurus tertentu di lingkungan RT 003.',
    icon: ShieldAlert,
    accentBg: 'bg-amber-50',
    accentBorder: 'border-amber-200',
    accentText: 'text-amber-700',
  },
  '500': {
    code: '500',
    badge: '500 • GANGGUAN SISTEM',
    title: 'Terjadi kesalahan pada aplikasi',
    message:
      'Sistem mengalami kendala tak terduga saat memproses tampilan. Coba muat ulang halaman atau kembali ke beranda.',
    icon: ServerCrash,
    accentBg: 'bg-rose-50',
    accentBorder: 'border-rose-200',
    accentText: 'text-rose-700',
  },
  network: {
    code: 'OFFLINE',
    badge: 'KONEKSI TERPUTUS',
    title: 'Gagal terhubung ke server SIM-RT',
    message:
      'Periksa koneksi internet Anda lalu coba muat ulang halaman untuk melanjutkan aktivitas.',
    icon: WifiOff,
    accentBg: 'bg-slate-100',
    accentBorder: 'border-slate-300',
    accentText: 'text-slate-700',
  },
};

export function ErrorPage({
  variant = '404',
  title,
  message,
  onRetry,
}: ErrorPageProps) {
  const navigate = useNavigate();
  const cfg = ERROR_CONFIG[variant];
  const Icon = cfg.icon;
  const isRetryable = variant === '500' || variant === 'network' || Boolean(onRetry);

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
    } else {
      window.location.reload();
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFF] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm text-center">
        <div className="flex items-center justify-center gap-2.5 mb-5">
          <BrandLogo size="sm" />
          <div className="text-left">
            <p className="text-xs font-extrabold text-[#08174A] leading-none">SIM-RT</p>
            <p className="text-[11px] text-slate-500 mt-0.5">RT 003 Wahana Cikarang</p>
          </div>
        </div>

        <div
          className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border ${cfg.accentBg} ${cfg.accentBorder} ${cfg.accentText}`}
        >
          <Icon className="h-8 w-8" />
        </div>

        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-bold tracking-wide ${cfg.accentBg} ${cfg.accentBorder} ${cfg.accentText}`}
        >
          {cfg.badge}
        </span>

        <h1 className="mt-3 text-lg font-bold text-slate-900 tracking-tight">
          {title || cfg.title}
        </h1>
        <p className="mt-2 text-xs text-slate-600 leading-relaxed">
          {message || cfg.message}
        </p>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {isRetryable ? (
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-blue-800 px-4 text-xs font-semibold text-white hover:bg-blue-900 transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Muat Ulang
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali
            </button>
          )}

          <Link
            to="/"
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors ${
              isRetryable
                ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                : 'bg-blue-800 text-white hover:bg-blue-900'
            }`}
          >
            <Home className="h-3.5 w-3.5" />
            Ke Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
