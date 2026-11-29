import React, { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { SubPageHeader } from '../components/ProfilHeader';

function getPasswordStrength(password: string): { label: string; color: string; barWidth: string } {
  if (!password) return { label: '', color: 'bg-slate-200', barWidth: 'w-0' };
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 1) return { label: 'Lemah', color: 'bg-rose-500', barWidth: 'w-1/3' };
  if (score === 2) return { label: 'Sedang', color: 'bg-amber-500', barWidth: 'w-2/3' };
  return { label: 'Kuat', color: 'bg-emerald-500', barWidth: 'w-full' };
}

export function ProfilKeamananPage() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const strength = getPasswordStrength(newPassword);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!currentPassword) {
      setError('Kata sandi saat ini wajib diisi.');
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

    setSaving(true);
    try {
      await apiFetch('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess('Kata sandi berhasil diperbarui.');
    } catch (err: any) {
      setError(err.message || 'Gagal memperbarui kata sandi.');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full h-11 pl-3.5 pr-11 rounded-xl border border-slate-200 bg-white text-sm text-[#08174A] focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none';
  const labelCls = 'block text-xs font-semibold text-slate-600 mb-1.5';

  return (
    <div className="max-w-2xl mx-auto bg-white min-h-screen md:min-h-0 md:rounded-3xl md:border md:border-slate-200 md:shadow-xs flex flex-col">
      <SubPageHeader title="Ubah Kata Sandi" />

      <form onSubmit={handleSubmit} className="flex-1 flex flex-col">
        <div className="flex-1 p-4 sm:p-6 space-y-5">
          <div className="rounded-2xl bg-[#F8FAFF] border border-slate-200/80 p-3.5 flex items-start gap-3">
            <span className="h-9 w-9 rounded-xl bg-[#EFF5FF] text-[#1931C4] flex items-center justify-center shrink-0">
              <KeyRound className="h-4 w-4" />
            </span>
            <p className="text-xs text-slate-600 leading-relaxed">
              Gunakan kombinasi minimal 6 karakter dengan huruf dan angka agar akun SIM-RT Anda tetap aman.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs sm:text-sm text-rose-700 font-medium">
              {error}
            </div>
          )}
          {success && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-800 font-medium flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{success}</span>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className={labelCls}>Kata Sandi Saat Ini *</label>
              <div className="relative">
                <input
                  type={showCurrent ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Masukkan kata sandi saat ini"
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                  aria-label="Tampilkan atau sembunyikan kata sandi saat ini"
                >
                  {showCurrent ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <div>
              <label className={labelCls}>Kata Sandi Baru *</label>
              <div className="relative">
                <input
                  type={showNew ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                  aria-label="Tampilkan atau sembunyikan kata sandi baru"
                >
                  {showNew ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              {newPassword && (
                <div className="mt-2 space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full rounded-full transition-all ${strength.color} ${strength.barWidth}`} />
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    Kekuatan kata sandi: <span className="text-[#08174A]">{strength.label}</span>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className={labelCls}>Konfirmasi Kata Sandi Baru *</label>
              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                  aria-label="Tampilkan atau sembunyikan konfirmasi kata sandi"
                >
                  {showConfirm ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Bottom Action Bar */}
        <div className="sticky bottom-0 bg-white border-t border-slate-100 p-4 md:rounded-b-3xl">
          <button
            type="submit"
            disabled={saving}
            className="w-full h-12 rounded-xl bg-blue-800 hover:bg-[#08174A] text-white text-sm font-semibold transition disabled:opacity-50"
          >
            {saving ? 'Memperbarui...' : 'Perbarui Kata Sandi'}
          </button>
        </div>
      </form>
    </div>
  );
}
