import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, ShieldAlert, UserPlus } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { BrandLogo } from '../components/BrandLogo';
import { LoadingScreen } from '../components/LoadingState';

interface VerifyResult {
  valid: boolean;
  expires_at: string;
  label?: string | null;
  remaining_uses?: number | null;
}

function formatCountdown(expiresAt: string, nowMs: number): string {
  const diff = new Date(expiresAt).getTime() - nowMs;
  if (diff <= 0) return 'Kedaluwarsa';
  const totalSec = Math.floor(diff / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hours).padStart(2, '0')}j : ${String(mins).padStart(2, '0')}m : ${String(secs).padStart(2, '0')}d`;
}

export function RegisterInvitePage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [verifying, setVerifying] = useState(true);
  const [verifyError, setVerifyError] = useState('');
  const [inviteInfo, setInviteInfo] = useState<VerifyResult | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [form, setForm] = useState({
    nama_lengkap: '',
    nik: '',
    no_wa: '',
    tanggal_lahir: '',
    jenis_kelamin: 'L',
    pekerjaan: '',
    status_nikah: 'BELUM_KAWIN',
    password: '',
    confirm_password: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [registered, setRegistered] = useState(false);

  useEffect(() => {
    if (!token) {
      setVerifyError('Tautan undangan tidak memiliki token verifikasi.');
      setVerifying(false);
      return;
    }

    apiFetch<VerifyResult>(`/auth/invites/verify?token=${encodeURIComponent(token)}`)
      .then((res) => {
        setInviteInfo(res);
      })
      .catch((err: any) => {
        setVerifyError(err.message || 'Tautan undangan tidak valid atau sudah kedaluwarsa.');
      })
      .finally(() => setVerifying(false));
  }, [token]);

  useEffect(() => {
    if (!inviteInfo?.expires_at) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [inviteInfo?.expires_at]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (form.password !== form.confirm_password) {
      setSubmitError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/auth/register-invite', {
        method: 'POST',
        body: JSON.stringify({
          token,
          nama_lengkap: form.nama_lengkap,
          nik: form.nik,
          no_wa: form.no_wa,
          tanggal_lahir: form.tanggal_lahir,
          jenis_kelamin: form.jenis_kelamin,
          pekerjaan: form.pekerjaan,
          status_nikah: form.status_nikah,
          password: form.password,
        }),
      });
      setRegistered(true);
    } catch (err: any) {
      setSubmitError(err.message || 'Gagal menyelesaikan pendaftaran.');
    } finally {
      setSubmitting(false);
    }
  };

  if (verifying) {
    return (
      <LoadingScreen
        label="Memverifikasi tautan undangan..."
        sublabel="Memeriksa tanda tangan JWT & masa berlaku undangan"
      />
    );
  }

  if (verifyError || !inviteInfo) {
    return (
      <div className="min-h-screen bg-[#F8FAFF] flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 border border-rose-200 text-rose-600">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <span className="inline-flex rounded-full bg-rose-50 border border-rose-200 px-3 py-0.5 text-[11px] font-bold text-rose-700">
            UNDANGAN TIDAK VALID
          </span>
          <h1 className="mt-3 text-lg font-bold text-slate-900">
            Tautan Pendaftaran Tidak Dapat Digunakan
          </h1>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">{verifyError}</p>
          <p className="mt-2 text-xs text-slate-500">
            Silakan hubungi Ketua RT atau Sekretaris RT untuk meminta tautan undangan terbaru.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <Link
              to="/"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Ke Beranda
            </Link>
            <Link
              to="/login"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-blue-800 text-xs font-semibold text-white hover:bg-blue-900"
            >
              Halaman Masuk
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (registered) {
    return (
      <div className="min-h-screen bg-[#F8FAFF] flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">Pendaftaran Warga Berhasil!</h1>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            Data kependudukan dan akun SIM-RT Anda sudah aktif. Anda dapat langsung masuk menggunakan NIK atau Nomor WhatsApp yang didaftarkan.
          </p>
          <Link
            to="/login"
            className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-xl bg-blue-800 text-xs font-semibold text-white hover:bg-blue-900"
          >
            Masuk ke SIM-RT Sekarang
          </Link>
        </div>
      </div>
    );
  }

  const countdown = formatCountdown(inviteInfo.expires_at, nowMs);

  return (
    <div className="min-h-screen bg-[#F4F7FF] py-8 px-4">
      <div className="mx-auto w-full max-w-lg rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-7 shadow-sm">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="sm" />
            <div>
              <h1 className="text-sm font-extrabold text-[#08174A]">Pendaftaran Warga SIM-RT</h1>
              <p className="text-xs text-slate-500">
                {inviteInfo.label || 'Undangan Resmi Pengurus RT 003'}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-right shrink-0">
            <p className="text-[10px] font-bold text-amber-800 flex items-center justify-end gap-1">
              <Clock className="h-3 w-3" /> Sisa Waktu
            </p>
            <p className="text-xs font-bold text-amber-900 tabular-nums">{countdown}</p>
          </div>
        </div>

        {submitError && (
          <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 font-medium">
            {submitError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Lengkap (Sesuai KTP) *
            </label>
            <input
              type="text"
              required
              value={form.nama_lengkap}
              onChange={(e) => setForm({ ...form, nama_lengkap: e.target.value })}
              placeholder="Contoh: Ahmad Santoso"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">NIK (16 Digit) *</label>
              <input
                type="text"
                required
                inputMode="numeric"
                maxLength={16}
                value={form.nik}
                onChange={(e) => setForm({ ...form, nik: e.target.value.replace(/\D/g, '') })}
                placeholder="3273xxxxxxxxxxxx"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-[#1931C4] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor WhatsApp *</label>
              <input
                type="tel"
                required
                value={form.no_wa}
                onChange={(e) => setForm({ ...form, no_wa: e.target.value })}
                placeholder="08xxxxxxxxxx"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-[#1931C4] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Lahir *</label>
              <input
                type="date"
                required
                value={form.tanggal_lahir}
                onChange={(e) => setForm({ ...form, tanggal_lahir: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis Kelamin *</label>
              <select
                value={form.jenis_kelamin}
                onChange={(e) => setForm({ ...form, jenis_kelamin: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:border-[#1931C4] focus:outline-none"
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pekerjaan *</label>
              <input
                type="text"
                required
                value={form.pekerjaan}
                onChange={(e) => setForm({ ...form, pekerjaan: e.target.value })}
                placeholder="Contoh: Karyawan Swasta"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status Pernikahan *</label>
              <select
                value={form.status_nikah}
                onChange={(e) => setForm({ ...form, status_nikah: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:border-[#1931C4] focus:outline-none"
              >
                <option value="BELUM_KAWIN">Belum Kawin</option>
                <option value="KAWIN">Kawin</option>
                <option value="CERAI_HIDUP">Cerai Hidup</option>
                <option value="CERAI_MATI">Cerai Mati</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kata Sandi *</label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Minimal 6 karakter"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Konfirmasi Sandi *</label>
              <input
                type="password"
                required
                minLength={6}
                value={form.confirm_password}
                onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                placeholder="Ulangi kata sandi"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || countdown === 'Kedaluwarsa'}
            className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-800 text-sm font-bold text-white hover:bg-blue-900 transition disabled:opacity-50 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            {submitting ? 'Memproses Pendaftaran...' : 'Selesaikan Pendaftaran Warga'}
          </button>
        </form>
      </div>
    </div>
  );
}
