import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Megaphone, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { PublicLayout } from '../components/PublicLayout';

export function PengumumanCreatePage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const canPost = Boolean(user && ['WARGA', 'KETUA_RT', 'SEKRETARIS', 'BENDAHARA'].includes(user.role));
  const canPin = Boolean(user && ['KETUA_RT', 'SEKRETARIS'].includes(user.role));

  const [formState, setFormState] = useState({
    judul: '',
    kategori: 'Agenda Warga',
    isi: '',
    tanggal_kegiatan: new Date().toISOString().slice(0, 10),
    lokasi: 'Lingkungan RT 003 Wahana Cikarang',
    is_pinned: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiFetch('/public/pengumuman', {
        method: 'POST',
        body: JSON.stringify(formState),
      });
      navigate('/pengumuman');
    } catch (err: any) {
      setError(err.message || 'Gagal menerbitkan pengumuman.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        <Link
          to="/pengumuman"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#1931C4] hover:text-[#08174A]"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke Pengumuman &amp; Warta
        </Link>

        {!canPost ? (
          <div className="rounded-3xl border border-slate-200/80 bg-white p-8 text-center space-y-3 shadow-xs">
            <h1 className="text-lg font-extrabold text-[#08174A]">Masuk Diperlukan</h1>
            <p className="text-xs text-slate-600">
              Hanya akun warga atau pengurus RT 003 yang terdaftar yang dapat menulis pengumuman.
            </p>
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded-xl bg-[#1931C4] px-5 py-2.5 text-xs font-bold text-white"
            >
              Masuk ke SIM-RT
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rt-card-bento rounded-3xl bg-white p-6 sm:p-8 space-y-4"
          >
            <div>
              <span className="inline-flex items-center gap-1 rounded-md bg-[#A6D4FF] px-2.5 py-0.5 text-xs font-extrabold text-[#08174A]">
                <Megaphone className="h-3 w-3" /> Warta Warga RT 003
              </span>
              <h1 className="mt-2 text-xl sm:text-2xl font-extrabold text-[#08174A]">
                Wartakan Pengumuman / Artikel Warga
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Informasi yang dipublikasikan akan tampil di portal publik dan halaman utama RT.
              </p>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 font-medium">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Judul Pengumuman / Artikel *
              </label>
              <input
                type="text"
                required
                placeholder="Contoh: Kerja Bakti Bersih Saluran Blok B"
                value={formState.judul}
                onChange={(e) => setFormState({ ...formState, judul: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori *</label>
                <select
                  value={formState.kategori}
                  onChange={(e) => setFormState({ ...formState, kategori: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:border-[#1931C4] focus:outline-none"
                >
                  <option value="Agenda Warga">Agenda Warga</option>
                  <option value="Kesehatan">Kesehatan</option>
                  <option value="Musyawarah">Musyawarah</option>
                  <option value="Keamanan">Keamanan</option>
                  <option value="Bansos">Bansos</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tanggal Kegiatan *
                </label>
                <input
                  type="date"
                  required
                  value={formState.tanggal_kegiatan}
                  onChange={(e) => setFormState({ ...formState, tanggal_kegiatan: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Lokasi Kegiatan *</label>
              <input
                type="text"
                required
                placeholder="Lokasi kegiatan"
                value={formState.lokasi}
                onChange={(e) => setFormState({ ...formState, lokasi: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Isi Artikel / Pengumuman Lengkap *
              </label>
              <textarea
                required
                rows={5}
                placeholder="Tuliskan informasi lengkap untuk warga..."
                value={formState.isi}
                onChange={(e) => setFormState({ ...formState, isi: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1931C4] focus:outline-none"
              />
            </div>

            {canPin && (
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={formState.is_pinned}
                  onChange={(e) => setFormState({ ...formState, is_pinned: e.target.checked })}
                />
                Sematkan di urutan teratas (Pinned)
              </label>
            )}

            <div className="grid grid-cols-2 gap-3 pt-2">
              <Link
                to="/pengumuman"
                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#1931C4] text-white text-xs sm:text-sm font-bold hover:bg-[#08174A] disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Menerbitkan...' : 'Publikasikan'}
              </button>
            </div>
          </form>
        )}
      </main>
    </PublicLayout>
  );
}
