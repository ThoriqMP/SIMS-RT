import React, { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { AlertTriangle, ArrowUpRight, Menu, PhoneCall, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { BrandLogo } from './BrandLogo';

interface Props {
  children: React.ReactNode;
  settings?: any;
}

export function PublicLayout({ children, settings: propSettings }: Props) {
  const { user, settings: ctxSettings } = useAuth();
  const [publicSettings, setPublicSettings] = useState<any>(propSettings || ctxSettings || null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (propSettings) {
      setPublicSettings(propSettings);
      return;
    }
    if (ctxSettings) {
      setPublicSettings(ctxSettings);
      return;
    }
    apiFetch('/public/pengurus')
      .then((res) => setPublicSettings(res.settings))
      .catch(() => {});
  }, [propSettings, ctxSettings]);

  const settings = propSettings || publicSettings;

  const navLinkCls = ({ isActive }: { isActive: boolean }) =>
    `transition ${isActive ? 'text-[#1931C4] font-bold underline underline-offset-8 decoration-2' : 'hover:text-[#1931C4]'}`;

  return (
    <div className="min-h-screen bg-white text-[#08174A] flex flex-col">
      {/* Shared Portal Publik Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 min-w-0">
            <BrandLogo size="md" />
            <div className="min-w-0">
              <div className="font-extrabold text-lg tracking-tight text-[#08174A] leading-none">SIM-RT</div>
              <div className="text-xs font-medium text-slate-500 truncate mt-1">
                {settings?.nama_rt || 'RT 003 WAHANA CIKARANG'}
              </div>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#08174A]">
            <a href="/#layanan" className="hover:text-[#1931C4] transition">
              Layanan
            </a>
            <a href="/#verifikasi" className="hover:text-[#1931C4] transition">
              Verifikasi QR
            </a>
            <a href="/#transparansi" className="hover:text-[#1931C4] transition">
              Transparansi
            </a>
            <NavLink to="/pengumuman" className={navLinkCls}>
              Pengumuman
            </NavLink>
            <NavLink to="/pengurus" className={navLinkCls}>
              Pengurus
            </NavLink>
            <NavLink to="/galeri" className={navLinkCls}>
              Galeri Warga
            </NavLink>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to={user ? '/dasbor' : '/login'}
              className="inline-flex items-center gap-2 rounded-xl border-[1.5px] border-[#08174A] bg-white px-4 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-[#08174A] hover:bg-[#08174A] hover:text-white transition"
            >
              <span>{user ? 'Buka Dasbor' : 'Masuk / Daftar'}</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl border border-[#08174A]/30 text-[#08174A]"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2 text-sm font-semibold text-[#08174A]">
            <a href="/#layanan" onClick={() => setMobileMenuOpen(false)} className="block py-1.5">
              Layanan
            </a>
            <a href="/#verifikasi" onClick={() => setMobileMenuOpen(false)} className="block py-1.5">
              Verifikasi QR
            </a>
            <a href="/#transparansi" onClick={() => setMobileMenuOpen(false)} className="block py-1.5">
              Transparansi
            </a>
            <Link to="/pengumuman" onClick={() => setMobileMenuOpen(false)} className="block py-1.5">
              Pengumuman
            </Link>
            <Link to="/pengurus" onClick={() => setMobileMenuOpen(false)} className="block py-1.5">
              Pengurus
            </Link>
            <Link to="/galeri" onClick={() => setMobileMenuOpen(false)} className="block py-1.5">
              Galeri Warga
            </Link>
          </div>
        )}
      </header>

      <div className="flex-1">{children}</div>

      {/* Shared Portal Publik Footer */}
      <footer id="kontak" className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <div className="rounded-t-3xl bg-[#08174A] text-white p-8 lg:p-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <BrandLogo size="sm" />
                <div className="font-extrabold text-lg">{settings?.nama_rt || 'RT 003 WAHANA CIKARANG'}</div>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                Sekretariat: {settings?.alamat_sekretariat || 'Perumahan Wahana Cikarang Blok B No. 12'}
                <br />
                Kel. {settings?.kelurahan || 'Sukadami'}, Kec. {settings?.kecamatan || 'Cikarang Selatan'},{' '}
                {settings?.kota || 'Kabupaten Bekasi'}
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="inline-block rounded-md bg-[#A6D4FF] px-2.5 py-0.5 text-xs font-extrabold text-[#08174A]">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> Direktori &amp; Artikel Warga
                </span>
              </div>
              <div className="space-y-2 pt-1 text-sm">
                <div>
                  <Link
                    to="/pengumuman"
                    className="font-bold text-white hover:text-[#A6D4FF] inline-flex items-center gap-1"
                  >
                    Pengumuman &amp; Warta Warga <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div>
                  <Link
                    to="/pengurus"
                    className="font-bold text-white hover:text-[#A6D4FF] inline-flex items-center gap-1"
                  >
                    Struktur Organisasi Pengurus RT <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div>
                  <Link
                    to="/galeri"
                    className="font-bold text-white hover:text-[#A6D4FF] inline-flex items-center gap-1"
                  >
                    Galeri Kegiatan Warga <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                  <div className="text-xs text-slate-400">Terbuka dibaca publik • Mewartakan khusus akun RT 003</div>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="inline-block rounded-md bg-rose-500 px-2.5 py-0.5 text-xs font-extrabold text-white">
                <span className="inline-flex items-center gap-1">
                  <PhoneCall className="h-3.5 w-3.5" /> Kontak Darurat 24 Jam
                </span>
              </div>
              <ul className="text-sm text-slate-300 space-y-1.5 pt-1">
                <li>Darurat Terpadu: <strong className="text-white">112</strong></li>
                <li>Damkar: <strong className="text-white">113</strong> • Ambulans: <strong className="text-white">118 / 119</strong></li>
                <li>Kepolisian: <strong className="text-white">110</strong> • Poskamling Blok B</li>
              </ul>
              <Link
                to={user ? '/pengaduan' : '/login'}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#A6D4FF] hover:underline"
              >
                <AlertTriangle className="h-3.5 w-3.5" /> Aktifkan Tombol Darurat Warga →
              </Link>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-white/15 text-xs text-slate-400 flex flex-col sm:flex-row justify-between gap-2">
            <span>© {new Date().getFullYear()} SIM-RT — Sistem Informasi Manajemen Sekretariat RT</span>
            <span>Transparan • Akuntabel • Melayani Warga</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
