import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  FileCheck,
  FileText,
  Megaphone,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, formatRupiah, getCachedApi, roleLabel } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingSection } from '../components/LoadingState';

export function DashboardPage() {
  const { user } = useAuth();
  const cachedDemo = getCachedApi('/kependudukan/dashboard');
  const cachedKeu = getCachedApi('/keuangan/summary');
  const cachedSurat = getCachedApi<{ items?: any[] }>('/surat');
  const cachedPub = getCachedApi<{ items?: any[] }>('/laporan/publikasi');

  const [demo, setDemo] = useState<any>(cachedDemo ?? null);
  const [keu, setKeu] = useState<any>(cachedKeu ?? null);
  const [suratList, setSuratList] = useState<any[]>(cachedSurat?.items || []);
  const [publikasi, setPublikasi] = useState<any[]>(cachedPub?.items || []);
  const [loading, setLoading] = useState(!(cachedDemo && cachedKeu && cachedSurat && cachedPub));

  useEffect(() => {
    Promise.all([
      apiFetch('/kependudukan/dashboard'),
      apiFetch('/keuangan/summary'),
      apiFetch('/surat'),
      apiFetch('/laporan/publikasi'),
    ])
      .then(([d, k, s, p]) => {
        setDemo(d);
        setKeu(k);
        setSuratList(s.items || []);
        setPublikasi(p.items || []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <LoadingSection label="Memuat dasbor SIM-RT..." />;
  }

  const totalGender = (demo?.gender?.lakiLaki || 0) + (demo?.gender?.perempuan || 0) || 1;
  const pctL = Math.round(((demo?.gender?.lakiLaki || 0) / totalGender) * 100);
  const pctP = 100 - pctL;

  const usiaGroups = [
    { label: 'Balita (0–5 th)', val: demo?.usia?.balita || 0, color: 'bg-[#A6D4FF]' },
    { label: 'Anak & Remaja (6–17)', val: demo?.usia?.anakRemaja || 0, color: 'bg-[#6C8EFF]' },
    { label: 'Produktif (18–59)', val: demo?.usia?.produktif || 0, color: 'bg-[#1931C4]' },
    { label: 'Lansia (60+)', val: demo?.usia?.lansia || 0, color: 'bg-[#08174A]' },
  ];
  const maxUsia = Math.max(1, ...usiaGroups.map((g) => g.val));

  const suratMenunggu = suratList.filter((s) => s.status === 'Menunggu').length;
  const suratDiverifikasi = suratList.filter((s) => s.status === 'Diverifikasi').length;

  const isPengurus = Boolean(user && ['KETUA_RT', 'SEKRETARIS', 'BENDAHARA'].includes(user.role));

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Greeting Banner */}
      <div className="rounded-2xl bg-[#08174A] text-white p-4 sm:p-6 border border-[#08174A] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <span className="inline-block rounded-md bg-[#A6D4FF] px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-[#08174A]">
            {isPengurus ? `Panel ${roleLabel(user?.role || '')}` : 'Portal Layanan Warga'}
          </span>
          <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight mt-2">
            Selamat Datang, {user?.nama}
          </h1>
          <p className="text-xs text-slate-200 leading-relaxed mt-1">
            {isPengurus
              ? 'Ringkasan data kependudukan, persetujuan surat warga, dan arus kas RT secara real-time.'
              : 'Akses cepat layanan surat pengantar, tagihan iuran bulanan, dan informasi resmi RT.'}
          </p>
        </div>
        <div className="grid grid-cols-2 md:flex gap-2.5 shrink-0">
          <Link
            to="/surat"
            className="h-10 px-3.5 rounded-xl bg-[#A6D4FF] text-[#08174A] text-xs font-semibold flex items-center justify-center hover:bg-white transition"
          >
            {isPengurus ? 'Kelola E-Surat' : '+ Ajukan Surat'}
          </Link>
          <Link
            to="/keuangan"
            className="h-10 px-3.5 rounded-xl bg-blue-800 border border-white/20 text-white text-xs font-semibold flex items-center justify-center hover:bg-blue-900 transition"
          >
            Cek Kas &amp; Iuran
          </Link>
        </div>
      </div>

      {/* KPI Bento Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 sm:p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>KK Aktif</span>
            <Building2 className="h-4 w-4 text-[#1931C4]" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {demo?.totalKk || 0} KK
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Tetap: {demo?.hunian?.Tetap || 0} • Kontrak: {(demo?.hunian?.Kontrak || 0) + (demo?.hunian?.Kost || 0)}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 sm:p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Total Jiwa</span>
            <Users className="h-4 w-4 text-[#6C8EFF]" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {demo?.totalJiwa || 0} Jiwa
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            L: {demo?.gender?.lakiLaki || 0} ({pctL}%) • P: {demo?.gender?.perempuan || 0} ({pctP}%)
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-2xl bg-slate-900 text-white p-3.5 sm:p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-300 text-xs font-semibold">
            <span>Saldo Kas RT</span>
            <Wallet className="h-4 w-4 text-[#A6D4FF]" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-white tabular-nums mt-1.5">
            {formatRupiah(keu?.saldoAkhir || 0)}
          </div>
          <div className="text-xs text-slate-300 mt-1 tabular-nums">
            Lunas Bulan Ini: {keu?.tagihanStats?.lunas || 0}/{keu?.tagihanStats?.total_tagihan || 0} KK
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-2xl bg-white border border-slate-200/80 p-3.5 sm:p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Layanan E-Surat</span>
            <FileText className="h-4 w-4 text-[#08174A]" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {suratList.length} Surat
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            Menunggu: {suratMenunggu} • Siap TTD: {suratDiverifikasi}
          </div>
        </div>
      </div>

      {/* Demographics Charts + Status Ekonomi */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200/80 p-3.5 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Komposisi Kelompok Usia &amp; Rasio Gender</h2>
            <Link to="/kependudukan" className="text-xs font-semibold text-blue-700 hover:underline flex items-center gap-1 shrink-0">
              Kelola <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {usiaGroups.map((g) => (
              <div key={g.label}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700">{g.label}</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{g.val} jiwa</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${g.color}`}
                    style={{ width: `${Math.round((g.val / maxUsia) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* 4 Kartu Statistik Seragam 2x2 */}
          <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-white border border-slate-200/80 p-3 rounded-xl">
              <div className="text-xs text-slate-500">KK Tetap</div>
              <div className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">{demo?.hunian?.Tetap || 0}</div>
            </div>
            <div className="bg-white border border-slate-200/80 p-3 rounded-xl">
              <div className="text-xs text-slate-500">KK Kontrak</div>
              <div className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">{demo?.hunian?.Kontrak || 0}</div>
            </div>
            <div className="bg-white border border-slate-200/80 p-3 rounded-xl">
              <div className="text-xs text-slate-500">KK Kost</div>
              <div className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">{demo?.hunian?.Kost || 0}</div>
            </div>
            <div className="bg-white border border-slate-200/80 p-3 rounded-xl">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs text-slate-500 truncate">Pra-Sejahtera</span>
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                  Bansos
                </span>
              </div>
              <div className="text-xl font-bold text-amber-600 tabular-nums mt-0.5">
                {demo?.ekonomi?.PraSejahtera || 0}
              </div>
            </div>
          </div>
        </div>

        {/* Pengumuman / Publikasi Laporan Resmi Warga */}
        <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 sm:p-5 shadow-xs flex flex-col">
          <div className="flex items-center gap-2 mb-3.5">
            <Megaphone className="h-4 w-4 text-[#1931C4]" />
            <h2 className="text-sm font-semibold text-slate-900">Publikasi Laporan Resmi</h2>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-1 gap-2.5 flex-1">
            {publikasi.length === 0 ? (
              <p className="col-span-2 text-xs text-slate-500">Belum ada laporan yang dipublikasikan.</p>
            ) : (
              publikasi.slice(0, 4).map((pub) => (
                <div key={pub.id} className="rounded-xl border border-slate-200/80 p-3 bg-slate-50 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="font-semibold text-xs sm:text-sm text-slate-900 leading-snug line-clamp-2">{pub.judul}</div>
                    </div>
                    <div className="text-[11px] sm:text-xs text-slate-500 mt-1 tabular-nums truncate">
                      {pub.periode_label}
                    </div>
                  </div>
                  <Link
                    to={`/verifikasi/${pub.qr_token}`}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                  >
                    <FileCheck className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">Lihat QR</span>
                  </Link>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent E-Surat (Compact) */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Aktivitas E-Surat Terbaru</h2>
          <Link to="/surat" className="text-xs font-semibold text-blue-700 hover:underline">
            Lihat Semua
          </Link>
        </div>

        {/* Mobile 2-Column Cards */}
        <div className="md:hidden p-3 grid grid-cols-2 gap-2.5">
          {suratList.slice(0, 6).map((s) => (
            <Link
              key={s.id}
              to="/surat"
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 flex flex-col justify-between gap-2 min-w-0 hover:bg-slate-50 transition"
            >
              <div className="min-w-0 space-y-1">
                <div className="text-xs font-semibold text-slate-900 line-clamp-2 leading-snug">{s.jenis_surat}</div>
                <div className="text-[11px] text-slate-500 truncate">{s.nama_pemohon || s.pengirim_asal || '-'}</div>
              </div>
              <div className="flex flex-col items-start gap-1 pt-1.5 border-t border-slate-200/60">
                <StatusBadge status={s.status} />
                <span className="text-[11px] text-slate-500 tabular-nums">{s.tanggal_surat}</span>
              </div>
            </Link>
          ))}
          {suratList.length === 0 && (
            <div className="col-span-2 py-6 text-center text-xs text-slate-500">Belum ada data pengajuan surat.</div>
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-6 py-3">Tanggal</th>
                <th className="px-6 py-3">Jenis Surat</th>
                <th className="px-6 py-3">Pemohon / Asal</th>
                <th className="px-6 py-3">Nomor Surat</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {suratList.slice(0, 5).map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-6 py-3.5 text-slate-600">{s.tanggal_surat}</td>
                  <td className="px-6 py-3.5 font-semibold text-slate-900">{s.jenis_surat}</td>
                  <td className="px-6 py-3.5 text-slate-700">{s.nama_pemohon || s.pengirim_asal || '-'}</td>
                  <td className="px-6 py-3.5 font-mono text-xs text-slate-600">{s.nomor_surat || 'Menunggu nomor'}</td>
                  <td className="px-6 py-3.5">
                    <StatusBadge status={s.status} />
                  </td>
                </tr>
              ))}
              {suratList.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                    Belum ada data pengajuan surat.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
