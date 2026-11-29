import React, { useEffect, useState } from 'react';
import { CheckCircle2, Home, KeyRound, Save, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, roleLabel } from '../lib/api';

export function ProfilPage() {
  const { user, warga, kk, refreshProfile } = useAuth();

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

  useEffect(() => {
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
  }, [user, warga]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
    } catch (err: any) {
      setError(err.message || 'Gagal memperbarui data diri.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#08174A]">Ubah Data Diri &amp; Akun</h1>
        <p className="text-xs sm:text-sm text-slate-600 mt-1">
          Perbarui nama lengkap, kontak WhatsApp, NIK, data kependudukan pribadi, serta kata sandi akun Anda.
        </p>
      </div>

      {/* Ringkasan Status Akun & KK */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1931C4]">
            <ShieldCheck className="h-4 w-4" /> Identitas Akun
          </div>
          <div className="mt-2 text-lg font-extrabold text-[#08174A]">{user?.nama}</div>
          <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#EFF5FF] border border-[#A6D4FF] px-3 py-0.5 text-xs font-bold text-[#1931C4]">
            {roleLabel(user?.role || '')}
          </div>
          <div className="mt-3 text-xs text-slate-500">
            Status akun: <span className="font-semibold text-emerald-700">Aktif &amp; Terverifikasi</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1931C4]">
            <Home className="h-4 w-4" /> Data Kartu Keluarga Tertaut
          </div>
          {kk ? (
            <div className="mt-2 space-y-1 text-sm">
              <div className="font-bold text-[#08174A]">{kk.kepala_keluarga}</div>
              <div className="text-xs text-slate-600">No. KK: <span className="font-mono font-semibold">{kk.no_kk}</span></div>
              <div className="text-xs text-slate-500">{kk.alamat} • Status Hunian: {kk.status_hunian}</div>
            </div>
          ) : (
            <div className="mt-2 text-xs text-slate-500 leading-relaxed">
              Akun ini belum ditautkan ke data Kartu Keluarga. Hubungi Ketua RT atau Sekretaris RT untuk menautkan akun ke data KK Anda.
            </div>
          )}
        </div>
      </div>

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

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Data Akun & Kontak */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-[#08174A] border-b border-slate-100 pb-3">
            <UserCheck className="h-5 w-5 text-[#1931C4]" />
            <span>Informasi Akun &amp; Kontak</span>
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

        {/* Biodata Kependudukan jika sudah tertaut */}
        {warga && (
          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-4">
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

        {/* Ganti Kata Sandi */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-[#08174A] border-b border-slate-100 pb-3">
            <KeyRound className="h-5 w-5 text-[#1931C4]" />
            <span>Ubah Kata Sandi (Opsional)</span>
          </div>
          <p className="text-xs text-slate-500">
            Biarkan kosong jika Anda tidak ingin mengganti kata sandi saat ini.
          </p>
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
                placeholder="Ulangi kata sandi baru"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1931C4] px-6 py-3 text-sm font-bold text-white shadow-xs hover:bg-[#08174A] transition disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Menyimpan...' : 'Simpan Perubahan Data Diri'}
          </button>
        </div>
      </form>
    </div>
  );
}
