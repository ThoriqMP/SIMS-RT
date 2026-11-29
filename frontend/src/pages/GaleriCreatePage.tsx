import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera, ImagePlus, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { compressImageToTarget, formatFileSize } from '../lib/imageCompress';

export function GaleriCreatePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const canPost = user && ['WARGA', 'KETUA_RT', 'SEKRETARIS', 'BENDAHARA'].includes(user.role);

  const [formState, setFormState] = useState({
    judul: '',
    kategori: 'Kerja Bakti',
    deskripsi: '',
    tanggal_kegiatan: new Date().toISOString().slice(0, 10),
    lokasi: 'Lingkungan RT 003 Wahana Cikarang',
  });
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [sizeInfo, setSizeInfo] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!canPost) {
    return (
      <div className="max-w-xl mx-auto rounded-2xl bg-white border border-rose-200 p-6 text-center space-y-3">
        <ShieldAlert className="h-10 w-10 text-rose-500 mx-auto" />
        <h1 className="text-base font-bold text-slate-900">Akses Terbatas Warga RT 003</h1>
        <p className="text-xs text-slate-600">
          Hanya akun terdaftar warga dan pengurus RT 003 yang dapat mewartakan dokumentasi kegiatan.
        </p>
        <Link
          to="/dasbor/galeri"
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-800 px-4 py-2 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Galeri
        </Link>
      </div>
    );
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageToTarget(file, { maxBytes: 100 * 1024, maxDimension: 1280 });
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setFotoFile(compressed);
      setPreviewUrl(URL.createObjectURL(compressed));
      setSizeInfo(
        file.size > compressed.size
          ? `Dikompresi otomatis: ${formatFileSize(file.size)} → ${formatFileSize(compressed.size)}`
          : `Ukuran file: ${formatFileSize(compressed.size)}`
      );
    } catch {
      setError('Gagal memproses foto. Pastikan file berupa gambar yang valid.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fotoFile) {
      setError('Pilih file foto kegiatan terlebih dahulu.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const form = new FormData();
      form.append('judul', formState.judul);
      form.append('kategori', formState.kategori);
      form.append('deskripsi', formState.deskripsi);
      form.append('tanggal_kegiatan', formState.tanggal_kegiatan);
      form.append('lokasi', formState.lokasi);
      form.append('foto', fotoFile);

      await apiFetch('/galeri', { method: 'POST', body: form });
      navigate('/dasbor/galeri');
    } catch (err: any) {
      setError(err.message || 'Gagal mengunggah dokumentasi.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none';
  const labelCls = 'block text-xs font-semibold text-slate-600 mb-1.5';

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center gap-3">
        <Link
          to="/dasbor/galeri"
          className="h-9 w-9 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-50 transition shrink-0"
          aria-label="Kembali ke Galeri"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            Wartakan Dokumentasi Kegiatan RT 003
          </h1>
          <p className="text-xs text-slate-600">
            Bagikan foto dan cerita kegiatan warga agar tampil di Galeri Warga RT 003.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs sm:text-sm text-rose-700 font-medium">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white border border-slate-200/80 shadow-xs p-4 sm:p-6 space-y-4"
      >
        <div>
          <label className={labelCls}>Judul Kegiatan *</label>
          <input
            type="text"
            required
            placeholder="Contoh: Kerja Bakti Pembersihan Saluran Blok B"
            value={formState.judul}
            onChange={(e) => setFormState({ ...formState, judul: e.target.value })}
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Kategori</label>
            <select
              value={formState.kategori}
              onChange={(e) => setFormState({ ...formState, kategori: e.target.value })}
              className={inputCls}
            >
              <option value="Kerja Bakti">Kerja Bakti</option>
              <option value="Kesehatan & Sosial">Kesehatan &amp; Sosial</option>
              <option value="Perayaan Warga">Perayaan Warga</option>
              <option value="Musyawarah">Musyawarah</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Tanggal Kegiatan *</label>
            <input
              type="date"
              required
              value={formState.tanggal_kegiatan}
              onChange={(e) => setFormState({ ...formState, tanggal_kegiatan: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Lokasi Kegiatan *</label>
          <input
            type="text"
            required
            placeholder="Lokasi kegiatan"
            value={formState.lokasi}
            onChange={(e) => setFormState({ ...formState, lokasi: e.target.value })}
            className={inputCls}
          />
        </div>

        <div>
          <label className={labelCls}>Cerita Singkat Kegiatan *</label>
          <textarea
            required
            rows={4}
            placeholder="Ceritakan singkat kegiatan warga ini..."
            value={formState.deskripsi}
            onChange={(e) => setFormState({ ...formState, deskripsi: e.target.value })}
            className="w-full p-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
          />
        </div>

        <div>
          <label className={labelCls}>Unggah Foto Kegiatan (Otomatis dikompresi ≤ 100 KB) *</label>
          <label className="block rounded-2xl border-2 border-dashed border-slate-200 hover:border-blue-400 bg-slate-50/70 p-4 text-center cursor-pointer transition">
            {previewUrl ? (
              <div className="space-y-2">
                <img
                  src={previewUrl}
                  alt="Pratinjau foto kegiatan"
                  className="max-h-56 w-full object-cover rounded-xl mx-auto border border-slate-200"
                />
                <div className="text-xs font-semibold text-blue-700">
                  {sizeInfo} • Klik untuk ganti foto
                </div>
              </div>
            ) : (
              <div className="py-4 space-y-1.5">
                <ImagePlus className="h-8 w-8 text-blue-700 mx-auto" />
                <div className="text-xs font-semibold text-slate-700">Pilih Foto (JPG / PNG / WEBP)</div>
                <div className="text-[11px] text-slate-500">Foto kamera besar akan otomatis dikompresi agar ringan</div>
              </div>
            )}
            <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <Link
            to="/dasbor/galeri"
            className="h-11 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-sm font-semibold flex items-center justify-center transition"
          >
            Batal
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="h-11 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition disabled:opacity-50"
          >
            <Camera className="h-4 w-4" />
            <span>{submitting ? 'Mengunggah...' : 'Publikasikan'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
