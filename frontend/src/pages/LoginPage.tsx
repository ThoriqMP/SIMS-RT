import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(identifier, password);
      navigate('/dasbor');
    } catch (err: any) {
      setError(err.message || 'Gagal masuk.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FF] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl grid md:grid-cols-2 bg-white rounded-3xl border-[1.5px] border-[#08174A] shadow-[0_6px_0_0_#08174A] overflow-hidden">
        {/* Left Hero */}
        <div className="bg-[#08174A] text-white p-8 sm:p-10 flex flex-col justify-between gap-8">
          <div>
            <div className="inline-flex items-center gap-3.5 mb-8">
              <BrandLogo size="lg" />
              <div className="space-y-0.5">
                <h1 className="text-2xl font-extrabold tracking-tight leading-none">SIM-RT</h1>
                <p className="text-xs text-[#A6D4FF] leading-snug">
                  Sistem Informasi Manajemen Sekretariat RT
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="text-2xl font-extrabold leading-snug tracking-tight">
                Administrasi RT Lebih Cepat, Transparan, &amp; Terintegrasi
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Ajukan surat pengantar dengan validasi QR Code, pantau kas &amp; iuran bulanan secara terbuka, pinjam aset
                inventaris, serta ekspor laporan LAMPID &amp; LPJ resmi.
              </p>
            </div>
          </div>

          <div className="pt-6 border-t border-white/15">
            <p className="text-xs font-semibold text-[#A6D4FF] leading-relaxed">
              RT 003 Wahana Cikarang • Portal Layanan Mandiri &amp; Administrasi Warga
            </p>
          </div>
        </div>

        {/* Right Form */}
        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1931C4] hover:text-[#08174A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Portal Publik RT
            </Link>
          </div>

          <div className="mb-6">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-[11px] font-bold text-[#1931C4] mb-2">
              <KeyRound className="h-3.5 w-3.5" /> MASUK AKUN TERDAFTAR
            </div>
            <h2 className="text-xl font-extrabold text-[#08174A]">Masuk ke SIM-RT</h2>
            <p className="text-xs text-slate-500 mt-1">
              Gunakan NIK atau Nomor WhatsApp yang telah terdaftar.
            </p>
          </div>

          {error && (
            <div className="mb-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                No. WhatsApp atau NIK
              </label>
              <input
                type="text"
                required
                placeholder="Contoh: 081234567804 atau 16 digit NIK"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Kata Sandi</label>
              <input
                type="password"
                required
                placeholder="Masukkan kata sandi"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#1931C4] py-3 text-sm font-bold text-white hover:bg-[#08174A] transition disabled:opacity-50 mt-1 cursor-pointer"
            >
              {loading ? 'Memproses...' : 'Masuk ke SIM-RT'}
            </button>
          </form>

          <div className="mt-6 rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-[#1931C4] shrink-0 mt-0.5" />
            <p className="text-xs text-slate-600 leading-relaxed">
              Pendaftaran warga baru kini dilakukan melalui <strong>Tautan Undangan Resmi</strong> yang dibagikan oleh Pengurus RT 003.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
