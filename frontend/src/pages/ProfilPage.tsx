import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  FileText,
  Home,
  KeyRound,
  LogOut,
  MapPin,
  Pencil,
  Save,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, roleLabel } from '../lib/api';

function getInitials(name: string | undefined): string {
  if (!name) return 'RT';
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() || '').join('') || 'RT';
}

export function ProfilPage() {
  const { user, warga, kk, logout, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [mobileEditing, setMobileEditing] = useState(false);

  const [nama, setNama] = useState('');
  const [nik, setNik] = useState('');
  const [noWa, setNoWa] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState('L');
  const [tempatLahir, setTempatLahir] = useState('');
  const [tanggalLahir, setTanggalLahir] = useState('');
  const [agama, setAgama] = useState('Islam');
  const [pekerjaan, setPekerjaan] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const syncFormFromAuth = () => {
    if (user) {
      setNama(user.nama || '');
      setNik(user.nik || '');
      setNoWa(user.no_wa || '');
    }
    if (warga) {
      setJenisKelamin(warga.jenis_kelamin || 'L');
      setTempatLahir(warga.tempat_lahir || '');
      setTanggalLahir(warga.tanggal_lahir || '');
      setAgama(warga.agama || 'Islam');
      setPekerjaan(warga.pekerjaan || '');
    }
  };

  useEffect(() => {
    syncFormFromAuth();
  }, [user, warga]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword || confirmPassword) {
      if (!currentPassword) {
        setError('Masukkan kata sandi saat ini untuk mengganti kata sandi.');
        return;
      }
      if (newPassword.length < 6) {
        setError('Kata sandi baru minimal 6 karakter.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('Konfirmasi kata sandi baru tidak cocok.');
        return;
      }
    }

    setSaving(true);
    try {
      const payload: Record<string, string | undefined> = {
        nama,
        nik,
        no_wa: noWa,
      };
      if (warga) {
        payload.jenis_kelamin = jenisKelamin;
        payload.tempat_lahir = tempatLahir;
        payload.tanggal_lahir = tanggalLahir;
        payload.agama = agama;
        payload.pekerjaan = pekerjaan;
      }
      if (newPassword) {
        payload.current_password = currentPassword;
        payload.new_password = newPassword;
      }

      const res = await apiFetch<{ message?: string }>('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      await refreshProfile();
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess(res.message || 'Data diri berhasil diperbarui.');
      setMobileEditing(false);
    } catch (err: any) {
      setError(err.message || 'Gagal memperbarui data diri.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      {/* ==================== MOBILE APP-STYLE PROFILE VIEW ==================== */}
      <div className="md:hidden -mx-3.5 -mt-3.5 bg-white min-h-[calc(100vh-8rem)] rounded-b-3xl overflow-hidden">
        {/* Curved Blue Top Header */}
        <div className="bg-[#1931C4] text-white px-4 pt-4 pb-14 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              if (mobileEditing) {
                syncFormFromAuth();
                setError('');
                setMobileEditing(false);
              } else {
                navigate(-1);
              }
            }}
            className="h-9 w-9 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 transition"
            aria-label="Kembali"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <h1 className="text-base font-bold tracking-tight">
            {mobileEditing ? 'Ubah Data Diri' : 'Profil Saya'}
          </h1>

          {mobileEditing ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSubmit()}
              className="rounded-full bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#1931C4] shadow-xs disabled:opacity-60"
            >
              {saving ? '...' : 'Simpan'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setError('');
                setSuccess('');
                setMobileEditing(true);
              }}
              className="h-9 w-9 rounded-full bg-white text-[#1931C4] flex items-center justify-center shadow-xs"
              aria-label="Edit Profil"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* White Curved Sheet + Overlapping Avatar */}
        <div className="bg-white rounded-t-[28px] -mt-7 px-4 pb-6">
          <div className="flex flex-col items-center text-center">
            <div className="relative -mt-10 h-20 w-20 rounded-full bg-[#08174A] text-[#A6D4FF] border-4 border-white shadow-md flex items-center justify-center text-xl font-extrabold">
              {getInitials(user?.nama)}
              {mobileEditing && (
                <span className="absolute bottom-0 right-0 h-6 w-6 rounded-full bg-[#1931C4] text-white border-2 border-white flex items-center justify-center">
                  <Pencil className="h-3 w-3" />
                </span>
              )}
            </div>
            <h2 className="mt-2.5 text-lg font-extrabold text-[#08174A]">{user?.nama}</h2>
            <p className="text-xs text-slate-500">
              {roleLabel(user?.role || '')} • {user?.no_wa || user?.nik}
            </p>
          </div>

          {error && (
            <div className="mt-4 rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}
          {success && (
            <div className="mt-4 rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800 font-medium flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{success}</span>
            </div>
          )}

          {!mobileEditing ? (
            /* ---- Mobile Overview Menu List ---- */
            <div className="mt-5 rounded-3xl bg-[#F8FAFF] border border-slate-200/70 p-4 space-y-5">
              <div>
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Domisili &amp; Kartu Keluarga
                </div>
                <div className="flex items-center justify-between gap-3 py-1.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="h-8 w-8 rounded-full bg-[#A6D4FF]/50 text-[#1931C4] flex items-center justify-center shrink-0">
                      <MapPin className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#1931C4] truncate">
                        {kk ? kk.alamat : 'RT 003 Wahana Cikarang'}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {kk ? `No. KK: ${kk.no_kk} (${kk.status_hunian})` : 'Belum tertaut ke data KK'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Akun &amp; Layanan RT
                </div>
                <div className="divide-y divide-slate-200/60">
                  <button
                    type="button"
                    onClick={() => setMobileEditing(true)}
                    className="w-full flex items-center justify-between py-3 text-left"
                  >
                    <span className="flex items-center gap-3 text-sm font-semibold text-[#08174A]">
                      <Pencil className="h-4 w-4 text-slate-400" /> Ubah Data Diri &amp; Kontak
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileEditing(true)}
                    className="w-full flex items-center justify-between py-3 text-left"
                  >
                    <span className="flex items-center gap-3 text-sm font-semibold text-[#08174A]">
                      <KeyRound className="h-4 w-4 text-slate-400" /> Ganti Kata Sandi
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </button>
                  <Link to="/kependudukan" className="flex items-center justify-between py-3">
                    <span className="flex items-center gap-3 text-sm font-semibold text-[#08174A]">
                      <Users className="h-4 w-4 text-slate-400" /> Data Kependudukan KK
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </Link>
                  <Link to="/surat" className="flex items-center justify-between py-3">
                    <span className="flex items-center gap-3 text-sm font-semibold text-[#08174A]">
                      <FileText className="h-4 w-4 text-slate-400" /> Layanan E-Surat
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </Link>
                  <Link to="/keuangan" className="flex items-center justify-between py-3">
                    <span className="flex items-center gap-3 text-sm font-semibold text-[#08174A]">
                      <Wallet className="h-4 w-4 text-slate-400" /> Kas &amp; Iuran Bulanan
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </Link>
                </div>
              </div>

              <div className="pt-1 border-t border-slate-200/70">
                <button
                  type="button"
                  onClick={logout}
                  className="w-full flex items-center justify-between py-2 text-left text-rose-600 font-bold text-sm"
                >
                  <span className="flex items-center gap-3">
                    <LogOut className="h-4 w-4" /> Keluar Akun
                  </span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            /* ---- Mobile Edit Profile Form Card ---- */
            <form onSubmit={handleSubmit} className="mt-5 rounded-3xl bg-[#F8FAFF] border border-slate-200/70 p-4 space-y-4">
              <div className="border-b border-slate-200/80 pb-2.5">
                <label className="block text-[11px] font-semibold text-slate-400">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  className="w-full bg-transparent pt-1 text-sm font-bold text-[#08174A] focus:outline-none"
                />
              </div>

              <div className="border-b border-slate-200/80 pb-2.5">
                <label className="block text-[11px] font-semibold text-slate-400">NIK (16 Digit)</label>
                <input
                  type="text"
                  value={nik}
                  placeholder="3216xxxxxxxxxxxx"
                  onChange={(e) => setNik(e.target.value)}
                  className="w-full bg-transparent pt-1 text-sm font-mono font-bold text-[#08174A] focus:outline-none"
                />
              </div>

              <div className="border-b border-slate-200/80 pb-2.5">
                <label className="block text-[11px] font-semibold text-slate-400">Nomor WhatsApp</label>
                <input
                  type="text"
                  value={noWa}
                  placeholder="08xxxxxxxxxx"
                  onChange={(e) => setNoWa(e.target.value)}
                  className="w-full bg-transparent pt-1 text-sm font-bold text-[#08174A] focus:outline-none"
                />
              </div>

              {warga && (
                <>
                  <div className="grid grid-cols-2 gap-3 border-b border-slate-200/80 pb-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400">Jenis Kelamin</label>
                      <select
                        value={jenisKelamin}
                        onChange={(e) => setJenisKelamin(e.target.value)}
                        className="w-full bg-transparent pt-1 text-sm font-bold text-[#08174A] focus:outline-none"
                      >
                        <option value="L">Laki-laki</option>
                        <option value="P">Perempuan</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400">Agama</label>
                      <select
                        value={agama}
                        onChange={(e) => setAgama(e.target.value)}
                        className="w-full bg-transparent pt-1 text-sm font-bold text-[#08174A] focus:outline-none"
                      >
                        <option value="Islam">Islam</option>
                        <option value="Kristen">Kristen</option>
                        <option value="Katolik">Katolik</option>
                        <option value="Hindu">Hindu</option>
                        <option value="Buddha">Buddha</option>
                        <option value="Konghucu">Konghucu</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 border-b border-slate-200/80 pb-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400">Tempat Lahir</label>
                      <input
                        type="text"
                        value={tempatLahir}
                        onChange={(e) => setTempatLahir(e.target.value)}
                        className="w-full bg-transparent pt-1 text-sm font-bold text-[#08174A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400">Tanggal Lahir</label>
                      <input
                        type="date"
                        value={tanggalLahir}
                        onChange={(e) => setTanggalLahir(e.target.value)}
                        className="w-full bg-transparent pt-1 text-sm font-bold text-[#08174A] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="border-b border-slate-200/80 pb-2.5">
                    <label className="block text-[11px] font-semibold text-slate-400">Pekerjaan</label>
                    <input
                      type="text"
                      value={pekerjaan}
                      onChange={(e) => setPekerjaan(e.target.value)}
                      className="w-full bg-transparent pt-1 text-sm font-bold text-[#08174A] focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div className="pt-1 space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Ganti Kata Sandi (Opsional)
                </div>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Kata sandi saat ini"
                  className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 text-sm focus:border-[#1931C4] focus:outline-none"
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Kata sandi baru (min. 6 karakter)"
                  className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 text-sm focus:border-[#1931C4] focus:outline-none"
                />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 text-sm focus:border-[#1931C4] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    syncFormFromAuth();
                    setError('');
                    setMobileEditing(false);
                  }}
                  className="rounded-full bg-white border border-slate-200 py-2.5 text-sm font-bold text-slate-700 shadow-2xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-[#1931C4] py-2.5 text-sm font-bold text-white shadow-sm disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* ==================== DESKTOP PROFILE & SETTINGS VIEW ==================== */}
      <div className="hidden md:block space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-[#08174A]">Profil &amp; Ubah Data Diri</h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola informasi akun, kontak WhatsApp, biodata kependudukan, serta kata sandi Anda.
          </p>
        </div>

        <div className="grid md:grid-cols-12 gap-6 items-start">
          {/* Left Profile Card matching app-style header + rounded avatar */}
          <div className="md:col-span-4 rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-xs">
            <div className="h-24 bg-[#1931C4] px-5 pt-4 flex items-start justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold text-white">
                <ShieldCheck className="h-3.5 w-3.5" /> {roleLabel(user?.role || '')}
              </span>
            </div>
            <div className="px-5 pb-6 -mt-10 flex flex-col items-center text-center">
              <div className="h-20 w-20 rounded-full bg-[#08174A] text-[#A6D4FF] border-4 border-white shadow-md flex items-center justify-center text-xl font-extrabold">
                {getInitials(user?.nama)}
              </div>
              <h2 className="mt-3 text-lg font-extrabold text-[#08174A]">{user?.nama}</h2>
              <p className="text-xs text-slate-500">{user?.no_wa || user?.nik}</p>

              <div className="w-full mt-5 rounded-2xl bg-[#F8FAFF] border border-slate-200/80 p-4 text-left space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1931C4]">
                  <Home className="h-3.5 w-3.5" /> Data Kartu Keluarga
                </div>
                {kk ? (
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-[#08174A]">{kk.kepala_keluarga}</div>
                    <div className="font-mono text-slate-600">No. KK: {kk.no_kk}</div>
                    <div className="text-slate-500">
                      {kk.alamat} • {kk.status_hunian}
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-500 leading-relaxed">
                    Belum tertaut ke data Kartu Keluarga. Hubungi pengurus RT untuk menautkan akun Anda.
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={logout}
                className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-full border border-rose-200 bg-rose-50 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition"
              >
                <LogOut className="h-4 w-4" /> Keluar Akun
              </button>
            </div>
          </div>

          {/* Right Edit Form */}
          <form onSubmit={handleSubmit} className="md:col-span-8 space-y-5">
            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium">
                {error}
              </div>
            )}
            {success && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 font-medium flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{success}</span>
              </div>
            )}

            <div className="rounded-3xl bg-white border border-slate-200 p-6 shadow-xs space-y-4">
              <div className="text-base font-bold text-[#08174A] border-b border-slate-100 pb-3">
                Informasi Akun &amp; Kontak
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap *</label>
                  <input
                    type="text"
                    required
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">NIK (16 Digit)</label>
                  <input
                    type="text"
                    value={nik}
                    placeholder="3216xxxxxxxxxxxx"
                    onChange={(e) => setNik(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-[#1931C4] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nomor WhatsApp</label>
                  <input
                    type="text"
                    value={noWa}
                    placeholder="08xxxxxxxxxx"
                    onChange={(e) => setNoWa(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {warga && (
              <div className="rounded-3xl bg-white border border-slate-200 p-6 shadow-xs space-y-4">
                <div className="text-base font-bold text-[#08174A] border-b border-slate-100 pb-3">
                  Biodata Kependudukan Pribadi
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Jenis Kelamin</label>
                    <select
                      value={jenisKelamin}
                      onChange={(e) => setJenisKelamin(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
                    >
                      <option value="L">Laki-laki</option>
                      <option value="P">Perempuan</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Agama</label>
                    <select
                      value={agama}
                      onChange={(e) => setAgama(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
                    >
                      <option value="Islam">Islam</option>
                      <option value="Kristen">Kristen</option>
                      <option value="Katolik">Katolik</option>
                      <option value="Hindu">Hindu</option>
                      <option value="Buddha">Buddha</option>
                      <option value="Konghucu">Konghucu</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Tempat Lahir</label>
                    <input
                      type="text"
                      value={tempatLahir}
                      onChange={(e) => setTempatLahir(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Tanggal Lahir</label>
                    <input
                      type="date"
                      value={tanggalLahir}
                      onChange={(e) => setTanggalLahir(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">Pekerjaan</label>
                    <input
                      type="text"
                      value={pekerjaan}
                      onChange={(e) => setPekerjaan(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-3xl bg-white border border-slate-200 p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 text-base font-bold text-[#08174A] border-b border-slate-100 pb-3">
                <KeyRound className="h-5 w-5 text-[#1931C4]" />
                <span>Ubah Kata Sandi (Opsional)</span>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Kata Sandi Saat Ini</label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Kata Sandi Baru</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Ulangi Kata Sandi Baru</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-[#1931C4] px-7 py-3 text-sm font-bold text-white shadow-xs hover:bg-[#08174A] transition disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Menyimpan...' : 'Simpan Perubahan Data Diri'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
