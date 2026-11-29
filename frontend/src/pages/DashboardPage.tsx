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
import { apiFetch, formatRupiah, roleLabel } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

export function DashboardPage() {
  const { user } = useAuth();
  const [demo, setDemo] = useState<any>(null);
  const [keu, setKeu] = useState<any>(null);
  const [suratList, setSuratList] = useState<any[]>([]);
  const [publikasi, setPublikasi] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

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
    return <div className="py-12 text-center text-slate-500 text-sm">Memuat dasbor SIM-RT...</div>;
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

  return (
    <div className="space-y-6">
      {/* Greeting Banner */}
      <div className="rounded-2xl sm:rounded-3xl bg-[#08174A] text-white p-4 sm:p-6 border-[1.5px] border-[#08174A] shadow-[0_4px_0_0_#1931C4] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <span className="inline-block rounded-md bg-[#A6D4FF] px-2.5 py-0.5 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-[#08174A]">
            Dasbor {roleLabel(user?.role || '')}
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold mt-2">Selamat Datang, {user?.nama}</h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Ringkasan statistik kependudukan, transparansi kas RT, dan layanan administrasi real-time.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/surat"
            className="rounded-xl bg-[#A6D4FF] text-[#08174A] px-4 py-2.5 text-sm font-extrabold hover:bg-white shadow-xs transition"
          >
            + Ajukan E-Surat
          </Link>
          <Link
            to="/keuangan"
            className="rounded-xl bg-[#1931C4] border border-[#6C8EFF]/40 text-white px-4 py-2.5 text-sm font-semibold hover:bg-[#6C8EFF] hover:text-[#08174A] transition"
          >
            Cek Kas &amp; Iuran
          </Link>
        </div>
      </div>

      {/* KPI Bento Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white border-[1.5px] border-[#08174A]/15 p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-[11px] sm:text-xs font-semibold">
            <span>KK AKTIF</span>
            <Building2 className="h-4 w-4 sm:h-5 sm:w-5 text-[#1931C4]" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-[#08174A] mt-2">{demo?.totalKk || 0} KK</div>
          <div className="text-[11px] sm:text-xs text-slate-500 mt-1 leading-snug">
            Tetap: {demo?.hunian?.Tetap || 0} • Kontrak: {(demo?.hunian?.Kontrak || 0) + (demo?.hunian?.Kost || 0)}
          </div>
        </div>

        <div className="rounded-2xl bg-white border-[1.5px] border-[#08174A]/15 p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-[11px] sm:text-xs font-semibold">
            <span>TOTAL JIWA</span>
            <Users className="h-4 w-4 sm:h-5 sm:w-5 text-[#6C8EFF]" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-[#08174A] mt-2">{demo?.totalJiwa || 0} Jiwa</div>
          <div className="text-[11px] sm:text-xs text-slate-500 mt-1 leading-snug">
            L: {demo?.gender?.lakiLaki || 0} ({pctL}%) • P: {demo?.gender?.perempuan || 0} ({pctP}%)
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-2xl bg-[#1931C4] text-white p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between text-[#A6D4FF] text-[11px] sm:text-xs font-semibold">
            <span>SALDO KAS RT TRANSPARAN</span>
            <Wallet className="h-4 w-4 sm:h-5 sm:w-5 text-[#A6D4FF]" />
          </div>
          <div className="text-2xl font-extrabold text-white mt-2">{formatRupiah(keu?.saldoAkhir || 0)}</div>
          <div className="text-xs text-[#A6D4FF] mt-1">
            Lunas Bulan Ini: {keu?.tagihanStats?.lunas || 0}/{keu?.tagihanStats?.total_tagihan || 0} KK
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-2xl bg-white border-[1.5px] border-[#08174A]/15 p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-[11px] sm:text-xs font-semibold">
            <span>LAYANAN E-SURAT</span>
            <FileText className="h-4 w-4 sm:h-5 sm:w-5 text-[#08174A]" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-[#08174A] mt-2">{suratList.length} Surat</div>
          <div className="text-xs text-slate-500 mt-1">
            Menunggu Verifikasi: {suratMenunggu} • Siap TTD Ketua: {suratDiverifikasi}
          </div>
        </div>
      </div>

      {/* Demographics Charts + Status Ekonomi */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-[#08174A]">Komposisi Kelompok Usia &amp; Rasio Gender</h2>
            <Link to="/kependudukan" className="text-xs font-semibold text-[#1931C4] hover:underline flex items-center gap-1">
              Kelola Kependudukan <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="space-y-4">
            {usiaGroups.map((g) => (
              <div key={g.label}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium text-slate-700">{g.label}</span>
                  <span className="font-bold text-slate-900">{g.val} jiwa</span>
                </div>
                <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${g.color}`}
                    style={{ width: `${Math.round((g.val / maxUsia) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-xs text-slate-500">KK Tetap</div>
              <div className="text-lg font-extrabold text-slate-900">{demo?.hunian?.Tetap || 0}</div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-xs text-slate-500">KK Kontrak</div>
              <div className="text-lg font-extrabold text-slate-900">{demo?.hunian?.Kontrak || 0}</div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-xs text-slate-500">KK Kost</div>
              <div className="text-lg font-extrabold text-slate-900">{demo?.hunian?.Kost || 0}</div>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-100 p-3">
              <div className="text-xs text-amber-800 font-semibold">Pra-Sejahtera (Bansos)</div>
              <div className="text-lg font-extrabold text-amber-900">{demo?.ekonomi?.PraSejahtera || 0} KK</div>
            </div>
          </div>
        </div>

        {/* Pengumuman / Publikasi Laporan Resmi Warga */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-col">
          <div className="flex items-center gap-2 mb-4">
            <Megaphone className="h-5 w-5 text-[#1931C4]" />
            <h2 className="font-bold text-[#08174A]">Publikasi Laporan Resmi</h2>
          </div>

          <div className="space-y-3 flex-1">
            {publikasi.length === 0 ? (
              <p className="text-sm text-slate-500">Belum ada laporan yang dipublikasikan.</p>
            ) : (
              publikasi.slice(0, 4).map((pub) => (
                <div key={pub.id} className="rounded-xl border border-[#A6D4FF] p-3.5 bg-[#F4F7FF]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-sm text-[#08174A]">{pub.judul}</div>
                    <StatusBadge status="Disetujui" />
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Disahkan oleh {pub.ditandatangani_oleh} • {pub.periode_label}
                  </div>
                  <Link
                    to={`/verifikasi/${pub.qr_token}`}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#1931C4] hover:underline"
                  >
                    <FileCheck className="h-3.5 w-3.5" /> Lihat Pengesahan QR
                  </Link>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent E-Surat */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-bold text-[#08174A]">Aktivitas E-Surat Terbaru</h2>
          <Link to="/surat" className="text-xs font-semibold text-[#1931C4] hover:underline">
            Lihat Semua
          </Link>
        </div>

        {/* Mobile Bento Cards */}
        <div className="md:hidden p-3.5 space-y-2.5">
          {suratList.slice(0, 5).map((s) => (
            <div key={s.id} className="rounded-2xl border border-slate-200 bg-[#F8FAFF] p-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[#08174A] truncate">{s.jenis_surat}</div>
                  <div className="text-xs text-slate-500">{s.nama_pemohon || s.pengirim_asal || '-'}</div>
                </div>
                <StatusBadge status={s.status} />
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 text-[11px]">
                <span className="font-mono text-slate-600 truncate">{s.nomor_surat || 'Menunggu nomor'}</span>
                <span className="text-slate-400 shrink-0">{s.tanggal_surat}</span>
              </div>
            </div>
          ))}
          {suratList.length === 0 && (
            <div className="py-6 text-center text-sm text-slate-500">Belum ada data pengajuan surat.</div>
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
