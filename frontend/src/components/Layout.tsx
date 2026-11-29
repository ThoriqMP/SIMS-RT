import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  FileText,
  Home,
  LogOut,
  Menu,
  MessageSquareWarning,
  UserCircle,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, roleLabel } from '../lib/api';
import { EmergencyAlert } from '../types';
import { PanicModal } from './PanicModal';
import { DemoNoticeModal } from './DemoNoticeModal';
import { BrandLogo } from './BrandLogo';

export function Layout() {
  const { user, settings, showDemoNotice, dismissDemoNotice, logout } = useAuth();
  const location = useLocation();
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [panicOpen, setPanicOpen] = useState(false);
  const [alerts, setAlerts] = useState<EmergencyAlert[]>([]);
  const [pendingUsers, setPendingUsers] = useState(0);
  const canManageUsers = Boolean(user && ['KETUA_RT', 'SEKRETARIS'].includes(user.role));
  const isProfilRoute = location.pathname === '/profil' || location.pathname.startsWith('/profil/');
  const isProfilSubpage = location.pathname.startsWith('/profil/');

  const fetchAlerts = async () => {
    try {
      const data = await apiFetch<{ alerts: EmergencyAlert[] }>('/pengaduan/darurat-aktif');
      setAlerts(data.alerts || []);
    } catch {
      // ignore transient poll error
    }
  };

  useEffect(() => {
    fetchAlerts();
    const timer = setInterval(fetchAlerts, 10000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!canManageUsers) {
      setPendingUsers(0);
      return;
    }
    apiFetch<{ pendingCount: number }>('/auth/users?status=PENDING')
      .then((d) => setPendingUsers(d.pendingCount || 0))
      .catch(() => {});
  }, [canManageUsers]);

  const navItems: Array<{ to: string; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { to: '/dasbor', label: 'Dasbor', icon: Home },
    { to: '/kependudukan', label: 'Kependudukan', icon: Users },
    ...(canManageUsers
      ? [{ to: '/pengguna', label: 'Manajemen Pengguna', icon: UserCog, badge: pendingUsers }]
      : []),
    { to: '/surat', label: 'E-Surat', icon: FileText },
    { to: '/keuangan', label: 'Kas & Iuran', icon: Wallet },
    { to: '/inventaris', label: 'Inventaris', icon: Boxes },
    { to: '/pengaduan', label: 'Pengaduan', icon: MessageSquareWarning },
    { to: '/laporan', label: 'Laporan Resmi', icon: BarChart3 },
    { to: '/profil', label: 'Ubah Data Diri', icon: UserCircle },
  ];

  const renderNavLink = (
    item: { to: string; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number },
    onClick?: () => void
  ) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.to === '/dasbor'}
        onClick={onClick}
        className={({ isActive }) =>
          `flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${isActive
            ? 'bg-[#1931C4] text-white shadow-xs'
            : 'text-slate-600 hover:bg-[#EFF5FF] hover:text-[#08174A]'
          }`
        }
      >
        <span className="flex items-center gap-3 min-w-0">
          <Icon className="h-5 w-5 shrink-0" />
          <span className="truncate">{item.label}</span>
        </span>
        {item.badge !== undefined && item.badge > 0 && (
          <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-[#08174A]">
            {item.badge}
          </span>
        )}
      </NavLink>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFF] text-[#08174A] overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="p-5 border-b border-slate-200 flex items-center gap-3">
          <BrandLogo size="md" />
          <div className="min-w-0">
            <div className="font-extrabold text-[#08174A] tracking-tight">SIM-RT</div>
            <div className="text-xs text-slate-500 truncate">{settings?.nama_rt || 'Sekretariat RT'}</div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => renderNavLink(item))}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <button
            onClick={() => setPanicOpen(true)}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-rose-700 transition"
          >
            <AlertTriangle className="h-4 w-4" />
            <span>Tombol Darurat</span>
          </button>

          <div className="rounded-xl bg-[#F4F7FF] border border-[#A6D4FF] p-3">
            <Link to="/profil" className="flex items-center gap-2.5 group">
              {user?.foto_url ? (
                <img
                  src={user.foto_url}
                  alt={user.nama}
                  className="h-9 w-9 rounded-full object-cover border-2 border-white shadow-xs shrink-0"
                />
              ) : (
                <span className="h-9 w-9 rounded-full bg-[#08174A] text-[#A6D4FF] flex items-center justify-center text-xs font-extrabold shrink-0">
                  {(user?.nama || 'RT').slice(0, 2).toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-[#1931C4] uppercase tracking-wider">
                  {roleLabel(user?.role || '')}
                </div>
                <div className="text-sm font-bold text-[#08174A] truncate group-hover:text-[#1931C4]">
                  {user?.nama}
                </div>
                <div className="text-[11px] text-slate-500 truncate">{user?.no_wa || user?.nik}</div>
              </div>
            </Link>
            <button
              onClick={logout}
              className="mt-2.5 w-full flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#08174A] hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 w-full">
        {/* Top Mobile/Context Header (hidden on mobile /profil routes so profile has its own clean header) */}
        <header
          className={`sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 lg:px-8 h-14 lg:h-16 items-center justify-between ${
            isProfilRoute ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Link to="/dasbor" className="lg:hidden flex items-center gap-2">
              <BrandLogo size="sm" />
              <div className="font-extrabold text-[#08174A]">SIM-RT</div>
            </Link>
            <div className="hidden lg:block text-sm text-slate-600">
              <span className="font-semibold text-slate-900">{settings?.nama_rt || 'RT 003 WAHANA CIKARANG'}</span>
              <span className="mx-2 text-slate-300">•</span>
              <span>Kel. {settings?.kelurahan || 'Sukadami'}, {settings?.kota || 'Kabupaten Bekasi'}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/galeri"
              className="hidden sm:inline-flex items-center rounded-xl border border-[#08174A]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#08174A] hover:bg-[#EFF5FF]"
            >
              Galeri
            </Link>
            <Link
              to="/pengurus"
              className="hidden sm:inline-flex items-center rounded-xl border border-[#08174A]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#08174A] hover:bg-[#EFF5FF]"
            >
              Pengurus RT
            </Link>
            <Link
              to="/"
              className="hidden sm:inline-flex items-center rounded-xl border border-[#08174A]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#08174A] hover:bg-[#EFF5FF]"
            >
              Portal Publik
            </Link>
            <button
              onClick={() => setPanicOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white shadow-sm"
            >
              <AlertTriangle className="h-4 w-4" />
              <span>Darurat</span>
            </button>
            <Link
              to="/profil"
              className="hidden sm:inline-flex items-center gap-2 rounded-full bg-[#A6D4FF]/50 border border-[#6C8EFF]/50 px-2.5 py-1 text-xs font-semibold text-[#08174A] hover:bg-[#A6D4FF]/80 transition"
              title="Ubah Data Diri"
            >
              {user?.foto_url ? (
                <img
                  src={user.foto_url}
                  alt={user.nama}
                  className="h-5 w-5 rounded-full object-cover border border-white"
                />
              ) : (
                <UserCircle className="h-4 w-4" />
              )}
              <span>
                {user?.nama} ({roleLabel(user?.role || '')})
              </span>
            </Link>
          </div>
        </header>

        {/* Active Emergency Alert Banner */}
        {alerts.length > 0 && (
          <div className="bg-rose-600 text-white px-4 lg:px-8 py-3">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start sm:items-center gap-2.5">
                <AlertTriangle className="h-5 w-5 shrink-0 animate-bounce mt-0.5 sm:mt-0" />
                <div className="text-sm">
                  <span className="font-extrabold">PERINGATAN DARURAT AKTIF ({alerts.length}): </span>
                  <span>
                    {alerts[0].judul} di <strong>{alerts[0].lokasi}</strong> — Pelapor: {alerts[0].nama_pelapor}
                  </span>
                </div>
              </div>
              <Link
                to="/pengaduan"
                className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50 text-center"
              >
                Tindak Lanjuti Sekarang
              </Link>
            </div>
          </div>
        )}

        <main
          className={`flex-1 max-w-7xl w-full min-w-0 mx-auto ${
            isProfilSubpage
              ? 'p-0 lg:p-8 pb-6 lg:pb-10'
              : isProfilRoute
                ? 'p-0 lg:p-8 pb-28 lg:pb-10'
                : 'px-4 pt-3 pb-28 sm:p-5 lg:p-8 lg:pb-10'
          }`}
        >
          <Outlet />
        </main>
      </div>

      {/* Mobile Pop-up Menu (Blurred Backdrop) */}
      {moreMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-[#08174A]/35 backdrop-blur-md flex items-end justify-center p-4 pb-24"
          onClick={() => setMoreMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] rounded-3xl bg-white/90 backdrop-blur-2xl border border-white shadow-2xl p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-slate-200/70 pb-3">
              <Link
                to="/profil"
                onClick={() => setMoreMenuOpen(false)}
                className="flex items-center gap-2.5 min-w-0"
              >
                {user?.foto_url ? (
                  <img
                    src={user.foto_url}
                    alt={user.nama}
                    className="h-9 w-9 rounded-full object-cover border-2 border-[#A6D4FF] shrink-0"
                  />
                ) : (
                  <span className="h-9 w-9 rounded-full bg-[#08174A] text-[#A6D4FF] flex items-center justify-center text-xs font-extrabold shrink-0">
                    {(user?.nama || 'RT').slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#1931C4]">
                    {roleLabel(user?.role || '')}
                  </div>
                  <div className="text-sm font-extrabold text-[#08174A] truncate">{user?.nama}</div>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setMoreMenuOpen(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
                aria-label="Tutup Menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                { to: '/kependudukan', label: 'Kependudukan', icon: Users },
                ...(canManageUsers
                  ? [{ to: '/pengguna', label: 'Pengguna', icon: UserCog, badge: pendingUsers }]
                  : []),
                { to: '/inventaris', label: 'Inventaris', icon: Boxes },
                { to: '/laporan', label: 'Laporan', icon: BarChart3 },
                { to: '/profil', label: 'Data Diri', icon: UserCircle },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMoreMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-xs font-bold transition ${
                        isActive
                          ? 'bg-[#1931C4] text-white shadow-xs'
                          : 'bg-[#F4F7FF] text-[#08174A] hover:bg-[#EFF5FF]'
                      }`
                    }
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {'badge' in item && item.badge !== undefined && item.badge > 0 && (
                      <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-[#08174A]">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>

            <div className="pt-2 border-t border-slate-200/70">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Portal Publik
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center">
                <Link
                  to="/galeri"
                  onClick={() => setMoreMenuOpen(false)}
                  className="rounded-xl bg-slate-100/80 py-2 px-1 text-[11px] font-semibold text-[#08174A]"
                >
                  Galeri
                </Link>
                <Link
                  to="/pengurus"
                  onClick={() => setMoreMenuOpen(false)}
                  className="rounded-xl bg-slate-100/80 py-2 px-1 text-[11px] font-semibold text-[#08174A]"
                >
                  Pengurus
                </Link>
                <Link
                  to="/"
                  onClick={() => setMoreMenuOpen(false)}
                  className="rounded-xl bg-slate-100/80 py-2 px-1 text-[11px] font-semibold text-[#08174A]"
                >
                  Beranda
                </Link>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                logout();
              }}
              className="w-full flex items-center justify-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              <LogOut className="h-4 w-4" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      )}

      {/* Floating Glass Mobile Bottom Navigation (hidden on /profil/* form sub-pages) */}
      {!isProfilSubpage && (
      <nav
        aria-label="Navigasi Dasbor Mobile"
        className="lg:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-[360px] rounded-full bg-white/85 backdrop-blur-2xl backdrop-saturate-150 border border-white/90 shadow-[0_12px_32px_-4px_rgba(8,23,74,0.22)] ring-1 ring-[#08174A]/10 p-1.5 grid grid-cols-5 gap-1"
      >
        {[
          { to: '/dasbor', label: 'Dasbor', icon: Home },
          { to: '/surat', label: 'Surat', icon: FileText },
          { to: '/keuangan', label: 'Kas', icon: Wallet },
          { to: '/pengaduan', label: 'Aduan', icon: MessageSquareWarning },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/dasbor'}
              onClick={() => setMoreMenuOpen(false)}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 rounded-full py-1.5 px-1 text-[10px] font-bold leading-tight transition ${
                  isActive
                    ? 'bg-[#1931C4] text-white shadow-sm'
                    : 'text-[#08174A]/75 hover:bg-[#08174A]/5 hover:text-[#08174A]'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreMenuOpen((v) => !v)}
          className={`relative flex flex-col items-center justify-center gap-0.5 rounded-full py-1.5 px-1 text-[10px] font-bold leading-tight transition ${
            moreMenuOpen ||
            ['/kependudukan', '/pengguna', '/inventaris', '/laporan', '/profil'].includes(location.pathname)
              ? 'bg-[#08174A] text-white shadow-sm'
              : 'text-[#08174A]/75 hover:bg-[#08174A]/5 hover:text-[#08174A]'
          }`}
        >
          {moreMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          <span>Menu</span>
          {pendingUsers > 0 && !moreMenuOpen && (
            <span className="absolute top-1 right-2.5 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-white" />
          )}
        </button>
      </nav>
      )}

      <PanicModal open={panicOpen} onClose={() => setPanicOpen(false)} onSuccess={fetchAlerts} />
      <DemoNoticeModal open={showDemoNotice} onDismiss={dismissDemoNotice} />
    </div>
  );
}
