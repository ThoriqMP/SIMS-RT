import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronRight,
  KeyRound,
  LogOut,
  MapPin,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { roleLabel } from '../lib/api';
import { getInitials } from '../components/ProfilHeader';

export function ProfilPage() {
  const { user, kk, logout, refreshProfile } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    refreshProfile();
  }, []);

  const handleLogout = () => {
    setLoggingOut(true);
    logout();
  };

  return (
    <div className="max-w-3xl mx-auto">
      {/* ==================== MOBILE & DESKTOP UNIFIED OVERVIEW ==================== */}
      <div className="bg-white md:rounded-3xl md:border md:border-slate-200 md:shadow-xs overflow-hidden">
        {/* Proportional Blue Header (144px, no back arrow or pencil) */}
        <div className="h-[144px] bg-[#1931C4] text-white px-5 pt-6 pb-12 flex items-start justify-center">
          <h1 className="text-lg font-extrabold tracking-tight">Profil Saya</h1>
        </div>

        {/* White Curved Body with Overlapping 72x72 Avatar */}
        <div className="bg-white rounded-t-[28px] -mt-7 px-4 sm:px-6 pb-6">
          <div className="flex flex-col items-center text-center">
            <div className="-mt-9 h-[72px] w-[72px] rounded-full bg-[#08174A] text-[#A6D4FF] border-4 border-white shadow-md flex items-center justify-center text-xl font-extrabold overflow-hidden shrink-0">
              {user?.foto_url ? (
                <img src={user.foto_url} alt={user.nama} className="h-full w-full object-cover" />
              ) : (
                <span>{getInitials(user?.nama)}</span>
              )}
            </div>

            <h2 className="mt-3 text-lg font-extrabold text-[#08174A] leading-snug">{user?.nama}</h2>
            <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#EFF5FF] border border-[#A6D4FF] px-3 py-0.5 text-xs font-semibold text-[#1931C4]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>
                {roleLabel(user?.role || '')} • {user?.no_wa || user?.nik}
              </span>
            </div>
          </div>

          {/* Content Sections (space-y-4) */}
          <div className="mt-6 space-y-4">
            {/* 1. Card Domisili & KK (Clickable to /profil/keluarga) */}
            <Link
              to="/profil/keluarga"
              className="block rounded-2xl bg-[#F8FAFF] border border-slate-200/80 p-4 hover:border-[#1931C4]/40 hover:bg-[#EFF5FF]/60 transition"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="h-10 w-10 rounded-xl bg-[#A6D4FF]/60 text-[#1931C4] flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Domisili &amp; Kartu Keluarga
                    </div>
                    <div className="text-sm font-extrabold text-[#08174A] truncate">
                      {kk ? kk.alamat : 'Belum tertaut ke data KK'}
                    </div>
                    {kk ? (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono">No. KK: {kk.no_kk}</span>
                        <span className="inline-flex rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                          {kk.status_hunian}
                        </span>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500">
                        Hubungi Pengurus RT untuk menautkan akun ke data KK Anda.
                      </div>
                    )}
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-slate-400 shrink-0 mt-1" />
              </div>
            </Link>

            {/* 2. Group Menu "Pengaturan Akun" */}
            <div>
              <div className="px-1 mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                Pengaturan Akun
              </div>
              <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-2xs">
                <Link
                  to="/profil/edit"
                  className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50 transition"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="h-9 w-9 rounded-xl bg-[#EFF5FF] text-[#1931C4] flex items-center justify-center shrink-0">
                      <UserCheck className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-[#08174A]">Ubah Data Diri &amp; Kontak</span>
                      <span className="block text-xs text-slate-500 truncate">
                        Foto profil, nama, nomor WhatsApp, &amp; biodata
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                </Link>

                <Link
                  to="/profil/keluarga"
                  className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50 transition"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="h-9 w-9 rounded-xl bg-[#EFF5FF] text-[#1931C4] flex items-center justify-center shrink-0">
                      <Users className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-[#08174A]">Data Kependudukan &amp; Anggota KK</span>
                      <span className="block text-xs text-slate-500 truncate">
                        Rincian kartu keluarga dan daftar anggota keluarga
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                </Link>

                <Link
                  to="/profil/keamanan"
                  className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50 transition"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="h-9 w-9 rounded-xl bg-[#EFF5FF] text-[#1931C4] flex items-center justify-center shrink-0">
                      <KeyRound className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-[#08174A]">Ubah Kata Sandi</span>
                      <span className="block text-xs text-slate-500 truncate">
                        Perbarui kata sandi untuk keamanan akun Anda
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                </Link>
              </div>
            </div>

            {/* 3. Soft-Danger Logout Button directly below menu */}
            <div className="pt-2">
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 py-3.5 text-sm font-medium transition"
              >
                <LogOut className="h-4 w-4" />
                <span>Keluar Akun</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
