import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { BrandLogo } from '../components/BrandLogo';

interface DemoAccount {
  role: string;
  label: string;
  identifier: string;
  nama: string;
}

export function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [regNama, setRegNama] = useState('');
  const [regNik, setRegNik] = useState('');
  const [regWa, setRegWa] = useState('');
  const [regPass, setRegPass] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);

  useEffect(() => {
    apiFetch<{ accounts: DemoAccount[] }>('/auth/demo-accounts')
      .then((d) => setDemoAccounts(d.accounts))
      .catch(() => {});
  }, []);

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

  const handleQuickDemo = async (acc: DemoAccount) => {
    setError('');
    setLoading(true);
    try {
      await login(acc.identifier, 'simrt123');
      navigate('/dasbor');
    } catch (err: any) {
      setError(err.message || 'Gagal masuk demo.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await register({
        nama: regNama,
        nik: regNik || undefined,
        no_wa: regWa || undefined,
        password: regPass,
      });
      if (res.pendingReview) {
        setNotice(res.message);
        setRegNama('');
        setRegNik('');
        setRegWa('');
        setRegPass('');
        setMode('login');
      } else {
        navigate('/dasbor');
      }
    } catch (err: any) {
      setError(err.message || 'Gagal mendaftar.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#08174A] via-[#1931C4] to-[#08174A] flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid md:grid-cols-2 bg-white rounded-3xl border-[1.5px] border-[#08174A] shadow-[0_6px_0_0_#08174A] overflow-hidden">
        {/* Left Hero */}
        <div className="bg-[#08174A] text-white p-8 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-3 mb-6">
              <BrandLogo size="lg" />
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight">SIM-RT</h1>
                <p className="text-xs text-[#A6D4FF]">Sistem Informasi Manajemen Sekretariat RT</p>
              </div>
            </div>
            <h2 className="text-xl font-bold leading-snug mb-3">
              Administrasi RT Lebih Cepat, Transparan, &amp; Terintegrasi
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Ajukan surat pengantar dengan validasi QR Code, pantau kas &amp; iuran bulanan secara terbuka, pinjam aset
              inventaris, serta ekspor laporan LAMPID &amp; LPJ resmi.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-white/15">
            <div className="text-xs font-bold uppercase tracking-wider text-[#A6D4FF] mb-3">
              Akses Demo Cepat (Kata sandi: simrt123)
            </div>
            <div className="grid grid-cols-2 gap-2">
              {demoAccounts.map((acc) => (
                <button
                  key={acc.identifier}
                  type="button"
                  disabled={loading}
                  onClick={() => handleQuickDemo(acc)}
                  className="text-left rounded-xl bg-white/10 hover:bg-[#1931C4] px-3 py-2 transition border border-white/15"
                >
                  <div className="text-xs font-bold text-[#A6D4FF]">{acc.label}</div>
                  <div className="text-[11px] text-white truncate">{acc.nama}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Form */}
        <div className="p-8 flex flex-col justify-center">
          <div className="mb-4">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1931C4] hover:text-[#08174A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Portal Publik RT
            </Link>
          </div>
          <div className="flex rounded-xl bg-[#F4F7FF] p-1 mb-6 border border-[#A6D4FF]/60">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'login' ? 'bg-[#08174A] text-white shadow-xs' : 'text-slate-600'
              }`}
            >
              <KeyRound className="h-4 w-4" /> Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                setNotice('');
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'register' ? 'bg-[#08174A] text-white shadow-xs' : 'text-slate-600'
              }`}
            >
              <UserPlus className="h-4 w-4" /> Daftar Warga
            </button>
          </div>

          {notice && (
            <div className="mb-4 rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 text-sm text-amber-900 font-medium">
              <div className="font-bold mb-0.5">Pendaftaran Menunggu Peninjauan Pengurus RT</div>
              <div>{notice}</div>
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium">
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">NIK atau Nomor WhatsApp</label>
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
                <label className="block text-sm font-semibold text-slate-700 mb-1">Kata Sandi</label>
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
                className="w-full rounded-xl bg-[#1931C4] py-3 text-sm font-bold text-white hover:bg-[#08174A] transition disabled:opacity-50"
              >
                {loading ? 'Memproses...' : 'Masuk ke SIM-RT'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  placeholder="Sesuai KTP"
                  value={regNama}
                  onChange={(e) => setRegNama(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-4 py-2 text-sm focus:border-[#1931C4] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">NIK (16 Digit)</label>
                <input
                  type="text"
                  placeholder="Opsional jika menggunakan No. WhatsApp"
                  value={regNik}
                  onChange={(e) => setRegNik(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-4 py-2 text-sm focus:border-[#1931C4] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Nomor WhatsApp</label>
                <input
                  type="text"
                  placeholder="08xxxxxxxxxx"
                  value={regWa}
                  onChange={(e) => setRegWa(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-4 py-2 text-sm focus:border-[#1931C4] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Kata Sandi</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Minimal 6 karakter"
                  value={regPass}
                  onChange={(e) => setRegPass(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-4 py-2 text-sm focus:border-[#1931C4] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#1931C4] py-3 text-sm font-bold text-white hover:bg-[#08174A] transition disabled:opacity-50"
              >
                {loading ? 'Mendaftarkan...' : 'Daftar Akun Warga'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
