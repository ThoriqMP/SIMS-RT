import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Calendar,
  FileCheck2,
  MapPin,
  Megaphone,
  Plus,
  QrCode,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, formatRupiah } from '../lib/api';
import { PublicLayout } from '../components/PublicLayout';

export function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [portal, setPortal] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [qrTokenInput, setQrTokenInput] = useState('');
  const [hoveredBar, setHoveredBar] = useState<any>(null);

  const canPostAnn = user && ['WARGA', 'KETUA_RT', 'SEKRETARIS', 'BENDAHARA'].includes(user.role);
  const canPinAnn = user && ['KETUA_RT', 'SEKRETARIS'].includes(user.role);
  const [showAddAnn, setShowAddAnn] = useState(false);
  const [annForm, setAnnForm] = useState({
    judul: '',
    kategori: 'Agenda Warga',
    isi: '',
    tanggal_kegiatan: new Date().toISOString().slice(0, 10),
    lokasi: 'Balai Sekretariat RT',
    is_pinned: false,
  });

  const loadPortal = async () => {
    try {
      const data = await apiFetch('/public/portal');
      setPortal(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPortal();
  }, []);

  const handleVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = qrTokenInput.trim();
    if (!cleaned) return;
    navigate(`/verifikasi/${encodeURIComponent(cleaned)}`);
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/public/pengumuman', {
      method: 'POST',
      body: JSON.stringify(annForm),
    });
    setShowAddAnn(false);
    setAnnForm({
      judul: '',
      kategori: 'Agenda Warga',
      isi: '',
      tanggal_kegiatan: new Date().toISOString().slice(0, 10),
      lokasi: 'Balai Sekretariat RT',
      is_pinned: false,
    });
    loadPortal();
  };

  const handleDeleteAnnouncement = async (id: number) => {
    await apiFetch(`/public/pengumuman/${id}`, { method: 'DELETE' });
    loadPortal();
  };

  const settings = portal?.settings;
  const stats = portal?.stats;
  const lunasPct =
    stats?.tagihanTotalCount > 0 ? Math.round((stats.tagihanLunasCount / stats.tagihanTotalCount) * 100) : 0;

  const cashflow: Array<{ bulan: string; masuk: number; keluar: number }> = stats?.monthlyCashflow || [];
  const maxCashBar = Math.max(1, ...cashflow.flatMap((c) => [Number(c.masuk || 0), Number(c.keluar || 0)]));
  const totalFlow = Math.max(1, Number(stats?.totalMasuk || 0) + Number(stats?.totalKeluar || 0));
  const masukSharePct = Math.round((Number(stats?.totalMasuk || 0) / totalFlow) * 100);
  const keluarSharePct = 100 - masukSharePct;

  const gaugeRadius = 26;
  const gaugeCirc = 2 * Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCirc * (1 - lunasPct / 100);

  const parseReportSummary = (raw: string | undefined): Record<string, any> | null => {
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  };

  return (
    <PublicLayout settings={settings}>
      {/* Hero Section (Split 2-col editorial + custom geometric SVG illustration) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8 sm:pt-10 sm:pb-12 lg:pt-16 lg:pb-14">
        <div className="grid lg:grid-cols-12 gap-6 lg:gap-10 items-center">
          <div className="lg:col-span-6 min-w-0 space-y-4 sm:space-y-6">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#A6D4FF] px-2.5 py-1 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-[#08174A]">
              <MapPin className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              Portal Resmi {settings?.nama_rt || 'RT 003 WAHANA CIKARANG'}
            </span>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.15] text-[#08174A]">
              Mengelola Administrasi RT Secara Digital &amp; Transparan
            </h1>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
              Portal layanan mandiri warga {settings?.nama_rt || 'RT 003 WAHANA CIKARANG'}, Kel.{' '}
              {settings?.kelurahan || 'Sukadami'}, {settings?.kota || 'Kabupaten Bekasi'}. Ajukan surat pengantar bertanda
              tangan QR Code, pantau saldo kas terbuka, pinjam inventaris, dan ikuti agenda lingkungan.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
              <Link
                to={user ? '/surat' : '/login'}
                className="inline-flex items-center gap-2 rounded-xl bg-[#08174A] px-4 py-2.5 sm:px-6 sm:py-3.5 text-xs sm:text-sm font-bold text-white hover:bg-[#1931C4] transition shadow-sm"
              >
                <span>{user ? 'Ajukan E-Surat Sekarang' : 'Masuk Layanan Warga'}</span>
              </Link>
              <a
                href="#verifikasi"
                className="inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-[#08174A] px-4 py-2.5 sm:px-5 sm:py-3.5 text-xs sm:text-sm font-bold text-[#08174A] hover:bg-[#F4F7FF] transition"
              >
                <QrCode className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#1931C4]" />
                <span>Cek Keaslian Surat</span>
              </a>
            </div>
          </div>

          {/* Right Vector Illustration (Megaphone + Community Rings in 4-Blue Palette) */}
          <div className="lg:col-span-6 flex justify-center">
            <svg
              viewBox="0 0 520 400"
              className="w-full max-w-[270px] sm:max-w-md lg:max-w-lg h-auto"
              role="img"
              aria-label="Ilustrasi Portal Digital SIM-RT"
            >
              {/* Orbital Rings */}
              <ellipse cx="260" cy="215" rx="215" ry="72" transform="rotate(-12 260 215)" fill="none" stroke="#CBD5E1" strokeWidth="1.5" />
              <ellipse cx="260" cy="215" rx="180" ry="56" transform="rotate(-12 260 215)" fill="none" stroke="#A6D4FF" strokeWidth="1.5" />
              <ellipse cx="260" cy="215" rx="145" ry="42" transform="rotate(-12 260 215)" fill="none" stroke="#6C8EFF" strokeWidth="1.2" strokeDasharray="6 6" />

              {/* Decorative Stars */}
              <path d="M90 85 L97 103 L115 110 L97 117 L90 135 L83 117 L65 110 L83 103 Z" fill="#08174A" />
              <path d="M140 295 L149 318 L172 327 L149 336 L140 359 L131 336 L108 327 L131 318 Z" fill="#1931C4" />
              <circle cx="72" cy="185" r="14" fill="#A6D4FF" />
              <circle cx="432" cy="278" r="10" fill="#6C8EFF" />
              <circle cx="388" cy="312" r="7" fill="#08174A" />

              {/* Megaphone Body */}
              <g transform="translate(155, 110) rotate(-18 110 95)">
                {/* Handle */}
                <rect x="65" y="128" width="24" height="58" rx="8" fill="#08174A" />
                {/* Back Cone */}
                <rect x="28" y="72" width="44" height="62" rx="12" fill="#1931C4" stroke="#08174A" strokeWidth="3" />
                {/* Main Horn */}
                <polygon points="68,70 198,24 198,182 68,136" fill="#FFFFFF" stroke="#08174A" strokeWidth="3.5" strokeLinejoin="round" />
                {/* Accent Stripe */}
                <polygon points="78,76 142,52 142,154 78,130" fill="#A6D4FF" stroke="#08174A" strokeWidth="2.5" strokeLinejoin="round" />
                {/* Front Rim */}
                <ellipse cx="198" cy="103" rx="20" ry="79" fill="#6C8EFF" stroke="#08174A" strokeWidth="3.5" />
                <ellipse cx="198" cy="103" rx="10" ry="44" fill="#08174A" />
              </g>

              {/* Floating Icon Badges */}
              <circle cx="378" cy="74" r="24" fill="#08174A" />
              <path d="M378 64 C373 64 369 68 369 73 C369 80 378 86 378 86 C378 86 387 80 387 73 C387 68 383 64 378 64 Z" fill="#A6D4FF" />

              <circle cx="436" cy="96" r="24" fill="#A6D4FF" stroke="#08174A" strokeWidth="2" />
              <rect x="426" y="86" width="20" height="20" rx="4" fill="#08174A" />
              <rect x="430" y="90" width="5" height="5" fill="#A6D4FF" />
              <rect x="437" y="90" width="5" height="5" fill="#A6D4FF" />
              <rect x="430" y="97" width="12" height="5" fill="#FFFFFF" />

              <circle cx="438" cy="162" r="22" fill="#1931C4" />
              <path d="M430 162 L436 168 L447 156" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />

              <circle cx="404" cy="222" r="24" fill="#6C8EFF" stroke="#08174A" strokeWidth="2" />
              <path d="M404 210 L413 214 V222 C413 228 409 233 404 235 C399 233 395 228 395 222 V214 Z" fill="#FFFFFF" />
            </svg>
          </div>
        </div>

        {/* Clean Trust & Live Metrics Strip (Mirroring logo bar in reference) */}
        <div className="mt-6 pt-6 sm:mt-10 sm:pt-8 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4 text-center">
          <div className="px-2 py-1.5 sm:px-3 sm:py-2">
            <div className="text-base sm:text-xl font-extrabold text-[#08174A]">{loading ? '...' : `${stats?.totalKkAktif || 0} KK`}</div>
            <div className="text-[11px] sm:text-xs font-semibold text-slate-500">Keluarga Aktif</div>
          </div>
          <div className="px-2 py-1.5 sm:px-3 sm:py-2">
            <div className="text-base sm:text-xl font-extrabold text-[#08174A]">{loading ? '...' : `${stats?.totalJiwaAktif || 0} Jiwa`}</div>
            <div className="text-[11px] sm:text-xs font-semibold text-slate-500">Warga Terdata</div>
          </div>
          <div className="px-2 py-1.5 sm:px-3 sm:py-2">
            <div className="text-base sm:text-xl font-extrabold text-[#1931C4]">{loading ? '...' : formatRupiah(stats?.saldoAkhir || 0)}</div>
            <div className="text-[11px] sm:text-xs font-semibold text-slate-500">Saldo Kas RT</div>
          </div>
          <div className="px-2 py-1.5 sm:px-3 sm:py-2">
            <div className="text-base sm:text-xl font-extrabold text-[#08174A]">{loading ? '...' : `${lunasPct}%`}</div>
            <div className="text-[11px] sm:text-xs font-semibold text-slate-500">Kepatuhan Iuran</div>
          </div>
          <div className="px-2 py-1.5 sm:px-3 sm:py-2">
            <div className="text-base sm:text-xl font-extrabold text-[#08174A]">{portal?.inventaris?.length || 0} Aset</div>
            <div className="text-[11px] sm:text-xs font-semibold text-slate-500">Inventaris Bersama</div>
          </div>
          <div className="px-2 py-1.5 sm:px-3 sm:py-2">
            <div className="text-base sm:text-xl font-extrabold text-[#1931C4]">QR Verified</div>
            <div className="text-[11px] sm:text-xs font-semibold text-slate-500">Pengesahan Digital</div>
          </div>
        </div>
      </section>

      {/* Section 1: 2x2 Alternating Bento Services (Matching WizardZ Services Grid) */}
      <section id="layanan" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16 space-y-6 sm:space-y-10">
        <div className="flex flex-col md:flex-row md:items-center gap-3 sm:gap-5">
          <h2 className="inline-block rounded-lg bg-[#A6D4FF] px-3 py-1 sm:px-3.5 sm:py-1.5 text-lg sm:text-2xl lg:text-3xl font-extrabold text-[#08174A] w-fit">
            Layanan Warga
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 max-w-xl">
            Empat layanan mandiri utama sekretariat {settings?.nama_rt || 'RT 003 WAHANA CIKARANG'} yang dapat diakses warga kapan saja
            untuk memangkas birokrasi dan menjaga transparansi.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {/* Card 1: Light Surface */}
          <Link
            to={user ? '/surat' : '/login'}
            className="rt-card-bento group rounded-2xl sm:rounded-3xl bg-white p-5 sm:p-8 flex items-center justify-between gap-4 hover:-translate-y-0.5 transition"
          >
            <div className="space-y-5 sm:space-y-8">
              <div>
                <span className="inline-block rounded-md bg-[#A6D4FF] px-2.5 py-0.5 text-base sm:text-xl font-extrabold text-[#08174A]">
                  E-Surat Mandiri
                </span>
                <br />
                <span className="inline-block rounded-md bg-[#A6D4FF] px-2.5 py-0.5 text-base sm:text-xl font-extrabold text-[#08174A] mt-1">
                  &amp; Validasi QR Code
                </span>
              </div>
              <div className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-bold text-[#08174A]">
                <span className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-[#08174A] text-[#A6D4FF] flex items-center justify-center group-hover:bg-[#1931C4] transition">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
                <span>{user ? 'Ajukan Surat' : 'Masuk Layanan'}</span>
              </div>
            </div>
            <svg viewBox="0 0 120 110" className="w-28 h-24 shrink-0 hidden sm:block">
              <rect x="24" y="12" width="66" height="84" rx="10" fill="#F4F7FF" stroke="#08174A" strokeWidth="2.5" />
              <line x1="38" y1="32" x2="76" y2="32" stroke="#1931C4" strokeWidth="3" strokeLinecap="round" />
              <line x1="38" y1="46" x2="68" y2="46" stroke="#6C8EFF" strokeWidth="3" strokeLinecap="round" />
              <rect x="54" y="58" width="24" height="24" rx="4" fill="#08174A" />
              <rect x="59" y="63" width="6" height="6" fill="#A6D4FF" />
              <rect x="67" y="71" width="6" height="6" fill="#FFFFFF" />
            </svg>
          </Link>

          {/* Card 2: Royal Cobalt Surface */}
          <Link
            to={user ? '/keuangan' : '/login'}
            className="rt-card-bento group rounded-2xl sm:rounded-3xl bg-[#1931C4] text-white p-5 sm:p-8 flex items-center justify-between gap-4 hover:-translate-y-0.5 transition"
          >
            <div className="space-y-5 sm:space-y-8">
              <div>
                <span className="inline-block rounded-md bg-white px-2.5 py-0.5 text-base sm:text-xl font-extrabold text-[#08174A]">
                  Transparansi Kas
                </span>
                <br />
                <span className="inline-block rounded-md bg-white px-2.5 py-0.5 text-base sm:text-xl font-extrabold text-[#08174A] mt-1">
                  &amp; Iuran Bulanan
                </span>
              </div>
              <div className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-bold text-white">
                <span className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-white text-[#08174A] flex items-center justify-center">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
                <span>Cek Tagihan &amp; Kas</span>
              </div>
            </div>
            <svg viewBox="0 0 120 110" className="w-28 h-24 shrink-0 hidden sm:block">
              <rect x="16" y="24" width="88" height="62" rx="12" fill="#08174A" stroke="#A6D4FF" strokeWidth="2.5" />
              <rect x="26" y="42" width="44" height="10" rx="5" fill="#6C8EFF" />
              <circle cx="84" cy="56" r="10" fill="#A6D4FF" />
              <rect x="26" y="62" width="30" height="8" rx="4" fill="#FFFFFF" />
            </svg>
          </Link>

          {/* Card 3: Deep Midnight Navy Surface */}
          <Link
            to={user ? '/inventaris' : '/login'}
            className="rt-card-bento group rounded-2xl sm:rounded-3xl bg-[#08174A] text-white p-5 sm:p-8 flex items-center justify-between gap-4 hover:-translate-y-0.5 transition"
          >
            <div className="space-y-5 sm:space-y-8">
              <div>
                <span className="inline-block rounded-md bg-white px-2.5 py-0.5 text-base sm:text-xl font-extrabold text-[#08174A]">
                  Inventaris &amp;
                </span>
                <br />
                <span className="inline-block rounded-md bg-white px-2.5 py-0.5 text-base sm:text-xl font-extrabold text-[#08174A] mt-1">
                  Peminjaman Aset
                </span>
              </div>
              <div className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-bold text-white">
                <span className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-[#A6D4FF] text-[#08174A] flex items-center justify-center">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
                <span>Lihat {portal?.inventaris?.length || 0} Aset Tersedia</span>
              </div>
            </div>
            <svg viewBox="0 0 120 110" className="w-28 h-24 shrink-0 hidden sm:block">
              <polygon points="60,16 102,38 60,60 18,38" fill="#A6D4FF" stroke="#FFFFFF" strokeWidth="2" />
              <polygon points="18,38 60,60 60,96 18,74" fill="#6C8EFF" stroke="#FFFFFF" strokeWidth="2" />
              <polygon points="102,38 60,60 60,96 102,74" fill="#1931C4" stroke="#FFFFFF" strokeWidth="2" />
            </svg>
          </Link>

          {/* Card 4: Soft Ice-Blue Accent Surface */}
          <Link
            to={user ? '/pengaduan' : '/login'}
            className="rt-card-bento group rounded-2xl sm:rounded-3xl bg-[#F4F7FF] p-5 sm:p-8 flex items-center justify-between gap-4 hover:-translate-y-0.5 transition"
          >
            <div className="space-y-5 sm:space-y-8">
              <div>
                <span className="inline-block rounded-md bg-[#A6D4FF] px-2.5 py-0.5 text-base sm:text-xl font-extrabold text-[#08174A]">
                  Pengaduan &amp;
                </span>
                <br />
                <span className="inline-block rounded-md bg-[#A6D4FF] px-2.5 py-0.5 text-base sm:text-xl font-extrabold text-[#08174A] mt-1">
                  Tombol Darurat
                </span>
              </div>
              <div className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-bold text-[#08174A]">
                <span className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-[#08174A] text-[#A6D4FF] flex items-center justify-center group-hover:bg-[#1931C4] transition">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
                <span>Kirim Aduan / Siaga</span>
              </div>
            </div>
            <svg viewBox="0 0 120 110" className="w-28 h-24 shrink-0 hidden sm:block">
              <circle cx="60" cy="55" r="36" fill="#FFFFFF" stroke="#08174A" strokeWidth="2.5" />
              <polygon points="60,29 84,73 36,73" fill="#6C8EFF" stroke="#08174A" strokeWidth="2.5" strokeLinejoin="round" />
              <line x1="60" y1="45" x2="60" y2="59" stroke="#08174A" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="60" cy="66" r="2.2" fill="#08174A" />
            </svg>
          </Link>
        </div>
      </section>

      {/* Mid Callout Banner: Verifikasi QR Publik (Matching "Let's make things happen") */}
      <section id="verifikasi" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8 sm:pb-12 lg:pb-16">
        <div className="rounded-2xl sm:rounded-3xl bg-[#EFF5FF] border-[1.5px] border-[#08174A] p-5 sm:p-8 lg:p-12 grid lg:grid-cols-12 gap-6 sm:gap-8 items-center">
          <div className="lg:col-span-7 min-w-0 space-y-3 sm:space-y-4">
            <div className="inline-flex items-center gap-2 rounded-lg bg-[#A6D4FF] px-2.5 py-1 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-[#08174A]">
              <QrCode className="h-3.5 w-3.5" /> Verifikasi Dokumen Publik
            </div>
            <h2 className="text-xl sm:text-3xl font-extrabold text-[#08174A] leading-snug">
              Pastikan Keaslian Surat Pengantar &amp; Laporan Resmi RT
            </h2>
            <p className="text-sm sm:text-base text-slate-600 max-w-2xl">
              Pihak Kelurahan, RW, Sekolah, atau Perbankan dapat memeriksa keabsahan dokumen PDF dengan memindai QR Code
              atau memasukkan kode token verifikasi secara langsung tanpa perlu login.
            </p>
            <form onSubmit={handleVerifySubmit} className="flex flex-col sm:flex-row gap-3 pt-2 max-w-xl">
              <input
                type="text"
                required
                placeholder="Masukkan kode token QR dokumen..."
                value={qrTokenInput}
                onChange={(e) => setQrTokenInput(e.target.value)}
                className="w-full min-w-0 flex-1 rounded-xl bg-white border-[1.5px] border-[#08174A] px-4 py-3 text-sm text-[#08174A] placeholder:text-slate-400 focus:border-[#1931C4] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#08174A] hover:bg-[#1931C4] px-6 py-3 text-sm font-bold text-white transition shrink-0"
              >
                Verifikasi Sekarang
              </button>
            </form>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <svg viewBox="0 0 260 190" className="w-60 h-44" aria-hidden="true">
              <ellipse cx="130" cy="110" rx="108" ry="38" fill="none" stroke="#6C8EFF" strokeWidth="1.5" />
              <ellipse cx="130" cy="110" rx="84" ry="26" fill="none" stroke="#1931C4" strokeWidth="1.5" />
              <circle cx="130" cy="86" r="38" fill="#08174A" />
              <rect x="114" y="70" width="32" height="32" rx="6" fill="#A6D4FF" />
              <rect x="120" y="76" width="8" height="8" fill="#08174A" />
              <rect x="132" y="76" width="8" height="8" fill="#08174A" />
              <rect x="120" y="88" width="20" height="8" fill="#1931C4" />
              <path d="M188 118 L196 136 L214 144 L196 152 L188 170 L180 152 L162 144 L180 136 Z" fill="#1931C4" />
              <path d="M62 34 L67 46 L79 51 L67 56 L62 68 L57 56 L45 51 L57 46 Z" fill="#6C8EFF" />
            </svg>
          </div>
        </div>
      </section>

      {/* Section 2: Transparansi Lingkungan (Dark 3-Column Card matching "Case study") */}
      <section id="transparansi" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8 sm:pb-12 lg:pb-16 space-y-6 sm:space-y-8">
        <div className="flex flex-col md:flex-row md:items-center gap-3 sm:gap-5">
          <h2 className="inline-block rounded-lg bg-[#A6D4FF] px-3 py-1 sm:px-3.5 sm:py-1.5 text-lg sm:text-2xl lg:text-3xl font-extrabold text-[#08174A] w-fit">
            Transparansi
          </h2>
          <p className="text-sm text-slate-600 max-w-xl">
            Ringkasan keuangan kas RT, inventaris siap pinjam, dan arsip laporan resmi yang telah disahkan secara
            terbuka untuk seluruh warga.
          </p>
        </div>

        <div className="rounded-2xl sm:rounded-3xl bg-[#08174A] text-white p-5 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/15 gap-6 sm:gap-8 lg:gap-0">
          {/* Col 1 (5 cols): Arus Kas, Radial Donut Gauge, Comparison Bar & Monthly Spark Chart */}
          <div className="lg:col-span-5 min-w-0 lg:pr-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
                <div className="min-w-0">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#A6D4FF]">
                    Arus Kas &amp; Iuran RT
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-white mt-1.5">
                    {loading ? '...' : formatRupiah(stats?.saldoAkhir || 0)}
                  </div>
                  <div className="text-xs text-slate-300 mt-1">Saldo kas aktif saat ini</div>
                </div>

                {/* Radial Progress Donut Gauge Kepatuhan Iuran */}
                <div className="flex items-center gap-3 rounded-2xl bg-white/10 border border-white/10 px-3.5 py-2.5 shrink-0">
                  <svg viewBox="0 0 68 68" className="h-14 w-14 -rotate-90">
                    <circle
                      cx="34"
                      cy="34"
                      r={gaugeRadius}
                      fill="none"
                      stroke="rgba(255,255,255,0.14)"
                      strokeWidth="6.5"
                    />
                    <circle
                      cx="34"
                      cy="34"
                      r={gaugeRadius}
                      fill="none"
                      stroke="#A6D4FF"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      strokeDasharray={gaugeCirc}
                      strokeDashoffset={gaugeOffset}
                    />
                  </svg>
                  <div>
                    <div className="text-base font-extrabold text-[#A6D4FF] leading-none">{lunasPct}%</div>
                    <div className="text-[11px] text-slate-300 mt-1">
                      {stats?.tagihanLunasCount || 0}/{stats?.tagihanTotalCount || 0} KK Lunas
                    </div>
                  </div>
                </div>
              </div>

              {/* Stacked Ratio Bar: Pemasukan vs Pengeluaran */}
              <div className="space-y-2">
                <div className="flex flex-wrap justify-between gap-2 text-xs font-semibold">
                  <span className="text-[#A6D4FF]">Masuk: {formatRupiah(stats?.totalMasuk || 0)}</span>
                  <span className="text-[#6C8EFF]">Keluar: {formatRupiah(stats?.totalKeluar || 0)}</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden flex">
                  <div className="h-full bg-[#A6D4FF]" style={{ width: `${masukSharePct}%` }} />
                  <div className="h-full bg-[#6C8EFF]" style={{ width: `${keluarSharePct}%` }} />
                </div>
              </div>

              {/* Mini Monthly Cashflow Bar Chart */}
              <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold uppercase tracking-wider text-slate-300">Tren Kas Bulanan</span>
                  {hoveredBar ? (
                    <span className="text-[#A6D4FF] font-semibold">
                      {hoveredBar.bulan}: +{formatRupiah(hoveredBar.masuk)} / -{formatRupiah(hoveredBar.keluar)}
                    </span>
                  ) : (
                    <span className="flex items-center gap-3 text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-[#A6D4FF]" /> Masuk
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-[#6C8EFF]" /> Keluar
                      </span>
                    </span>
                  )}
                </div>

                {cashflow.length === 0 ? (
                  <div className="text-xs text-slate-400 py-4 text-center">Belum ada data transaksi bulanan.</div>
                ) : (
                  <div className="flex items-end justify-between gap-2 h-24 pt-2">
                    {cashflow.map((m) => {
                      const hMasuk = Math.max(8, Math.round((Number(m.masuk || 0) / maxCashBar) * 100));
                      const hKeluar = Math.max(6, Math.round((Number(m.keluar || 0) / maxCashBar) * 100));
                      return (
                        <div
                          key={m.bulan}
                          onMouseEnter={() => setHoveredBar(m)}
                          onMouseLeave={() => setHoveredBar(null)}
                          className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end cursor-pointer group"
                        >
                          <div className="w-full flex items-end justify-center gap-1 flex-1">
                            <div
                              className="w-3 sm:w-3.5 rounded-t-md bg-[#A6D4FF] group-hover:bg-white transition-all"
                              style={{ height: `${hMasuk}%` }}
                              title={`Masuk ${m.bulan}: ${formatRupiah(m.masuk)}`}
                            />
                            <div
                              className="w-3 sm:w-3.5 rounded-t-md bg-[#6C8EFF] group-hover:bg-[#1931C4] transition-all"
                              style={{ height: `${hKeluar}%` }}
                              title={`Keluar ${m.bulan}: ${formatRupiah(m.keluar)}`}
                            />
                          </div>
                          <span className="text-[10px] font-mono text-slate-400 group-hover:text-white">
                            {m.bulan.slice(5)}/{m.bulan.slice(2, 4)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <Link
              to={user ? '/keuangan' : '/login'}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#A6D4FF] hover:text-white"
            >
              <span>Buka Buku Kas Lengkap</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Col 2 (4 cols): Meteran Stok Inventaris (Progress Bars) */}
          <div className="pt-6 lg:pt-0 lg:px-8 lg:col-span-4 min-w-0 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold uppercase tracking-wider text-[#A6D4FF]">
                  Ketersediaan Inventaris RT
                </div>
                <span className="text-[11px] font-semibold text-slate-300">
                  {portal?.inventaris?.length || 0} jenis aset
                </span>
              </div>

              <div className="space-y-3.5">
                {(portal?.inventaris || []).slice(0, 4).map((inv: any) => {
                  const pct =
                    inv.jumlah_total > 0 ? Math.round((inv.stok_tersedia / inv.jumlah_total) * 100) : 0;
                  const isFull = inv.stok_tersedia === inv.jumlah_total;
                  return (
                    <div key={inv.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-white truncate flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${inv.kondisi !== 'Baik'
                              ? 'bg-amber-400'
                              : isFull
                                ? 'bg-[#A6D4FF]'
                                : 'bg-[#6C8EFF]'
                              }`}
                          />
                          <span className="truncate">{inv.nama_barang}</span>
                        </span>
                        <span className="font-bold text-[#A6D4FF] shrink-0">
                          {inv.stok_tersedia}/{inv.jumlah_total}{' '}
                          <span className="text-[10px] text-slate-400 font-normal">({pct}%)</span>
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${isFull ? 'bg-[#A6D4FF]' : 'bg-[#6C8EFF]'
                            }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <Link
              to={user ? '/inventaris' : '/login'}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#A6D4FF] hover:text-white"
            >
              <span>Ajukan Peminjaman Aset</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Col 3 (3 cols): Timeline Arsip Laporan Resmi + Mini QR Stamp */}
          <div className="pt-6 lg:pt-0 lg:pl-8 lg:col-span-3 min-w-0 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#A6D4FF]">
                Laporan Resmi Terpublikasi
              </div>
              {(portal?.publikasi || []).length === 0 ? (
                <p className="text-sm text-slate-300">Belum ada laporan dipublikasikan.</p>
              ) : (
                <div className="relative pl-4 border-l border-white/20 space-y-4">
                  {(portal?.publikasi || []).slice(0, 2).map((pub: any) => {
                    const summaryObj = parseReportSummary(pub.ringkasan_json);
                    return (
                      <div key={pub.id} className="relative">
                        <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#A6D4FF] ring-4 ring-[#08174A]" />
                        <div className="rounded-2xl bg-white/10 border border-white/10 p-3.5 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-bold text-xs sm:text-sm text-white leading-snug">{pub.judul}</div>
                            <span className="h-7 w-7 rounded-lg bg-[#A6D4FF] text-[#08174A] flex items-center justify-center shrink-0">
                              <QrCode className="h-4 w-4" />
                            </span>
                          </div>
                          {summaryObj?.saldoAkhir !== undefined && (
                            <div className="inline-block rounded-md bg-[#1931C4]/80 px-2 py-0.5 text-[11px] font-bold text-[#A6D4FF]">
                              Saldo LPJ: {formatRupiah(summaryObj.saldoAkhir)}
                            </div>
                          )}
                          <div className="text-[11px] text-slate-300">
                            {pub.periode_label} • {pub.ditandatangani_oleh}
                          </div>
                          <Link
                            to={`/verifikasi/${pub.qr_token}`}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#A6D4FF] hover:underline"
                          >
                            <FileCheck2 className="h-3.5 w-3.5" /> Validasi QR Resmi
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <Link
              to={user ? '/laporan' : '/login'}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#A6D4FF] hover:text-white"
            >
              <span>Lihat Modul Pelaporan</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Section 3: Papan Pengumuman & Agenda Warga */}
      <section id="pengumuman" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 sm:pb-16 space-y-6 sm:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col md:flex-row md:items-center gap-3 sm:gap-5">
            <h2 className="inline-block rounded-lg bg-[#A6D4FF] px-3 py-1 sm:px-3.5 sm:py-1.5 text-lg sm:text-2xl lg:text-3xl font-extrabold text-[#08174A] w-fit">
              Pengumuman
            </h2>
            <p className="text-sm text-slate-600 max-w-xl">
              Agenda kegiatan warga, informasi kerja bakti, posyandu, dan pemberitahuan resmi pengurus RT.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/pengumuman"
              className="inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-[#08174A] bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#08174A] hover:bg-[#F4F7FF]"
            >
              <span>Semua Artikel</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            {canPostAnn && (
              <button
                onClick={() => setShowAddAnn(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1931C4] px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#08174A] w-fit"
              >
                <Plus className="h-4 w-4" /> Wartakan
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-6">
          {(portal?.pengumuman || []).slice(0, 3).map((item: any) => {
            const canDelete = user && (canPinAnn || item.created_by === user.id);
            return (
              <Link
                key={item.id}
                to="/pengumuman"
                className={`rt-card-bento group rounded-3xl p-6 flex flex-col justify-between gap-4 transition hover:-translate-y-0.5 ${
                  item.is_pinned ? 'bg-[#EFF5FF]' : 'bg-white'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#A6D4FF] px-2.5 py-0.5 text-xs font-extrabold text-[#08174A]">
                      <Megaphone className="h-3 w-3" /> {item.kategori}
                    </span>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleDeleteAnnouncement(item.id);
                        }}
                        className="text-slate-400 hover:text-rose-600 p-1"
                        title="Hapus pengumuman"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <h3 className="font-extrabold text-lg text-[#08174A] leading-snug group-hover:text-[#1931C4]">
                    {item.judul}
                  </h3>
                  <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed">{item.isi}</p>
                </div>

                <div className="pt-4 border-t border-slate-200 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-[#1931C4]">
                    <Calendar className="h-3.5 w-3.5" /> {item.tanggal_kegiatan}
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-500">
                    <MapPin className="h-3.5 w-3.5" /> {item.lokasi}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Modal Tambah Pengumuman */}
      {showAddAnn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#08174A]/60 p-4 backdrop-blur-xs">
          <form onSubmit={handleCreateAnnouncement} className="w-full max-w-md bg-white rounded-2xl p-6 space-y-3.5 shadow-xl border-[1.5px] border-[#08174A]">
            <h3 className="text-lg font-bold text-[#08174A]">Wartakan Pengumuman / Agenda Warga</h3>
            <input
              type="text"
              required
              placeholder="Judul pengumuman"
              value={annForm.judul}
              onChange={(e) => setAnnForm({ ...annForm, judul: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={annForm.kategori}
                onChange={(e) => setAnnForm({ ...annForm, kategori: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Agenda Warga">Agenda Warga</option>
                <option value="Kesehatan">Kesehatan</option>
                <option value="Musyawarah">Musyawarah</option>
                <option value="Keamanan">Keamanan</option>
                <option value="Bansos">Bansos</option>
              </select>
              <input
                type="date"
                required
                value={annForm.tanggal_kegiatan}
                onChange={(e) => setAnnForm({ ...annForm, tanggal_kegiatan: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Lokasi kegiatan"
              value={annForm.lokasi}
              onChange={(e) => setAnnForm({ ...annForm, lokasi: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              placeholder="Isi pengumuman lengkap..."
              value={annForm.isi}
              onChange={(e) => setAnnForm({ ...annForm, isi: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            {canPinAnn && (
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={annForm.is_pinned}
                  onChange={(e) => setAnnForm({ ...annForm, is_pinned: e.target.checked })}
                />
                Sematkan di urutan teratas (Pinned)
              </label>
            )}
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setShowAddAnn(false)} className="flex-1 rounded-xl border py-2 text-sm font-semibold">
                Batal
              </button>
              <button type="submit" className="flex-1 rounded-xl bg-[#1931C4] text-white py-2 text-sm font-bold">
                Publikasikan
              </button>
            </div>
          </form>
        </div>
      )}
    </PublicLayout>
  );
}
