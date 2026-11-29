import React, { useEffect, useState } from 'react';
import { AlertTriangle, Camera, MapPin, MessageSquarePlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getCachedApi } from '../lib/api';
import { compressImageToTarget } from '../lib/imageCompress';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingSection } from '../components/LoadingState';

export function PengaduanPage() {
  const { user } = useAuth();
  const isPengurus = user && ['KETUA_RT', 'SEKRETARIS', 'BENDAHARA'].includes(user.role);

  const cachedPengaduan = getCachedApi<{ items?: any[] }>('/pengaduan');

  const [items, setItems] = useState<any[]>(cachedPengaduan?.items || []);
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [loading, setLoading] = useState(!cachedPengaduan);
  const [showCreate, setShowCreate] = useState(false);

  const [kategori, setKategori] = useState('Fasilitas Umum');
  const [judul, setJudul] = useState('');
  const [lokasi, setLokasi] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [foto, setFoto] = useState<File | null>(null);

  const [handleTarget, setHandleTarget] = useState<any>(null);
  const [handleStatus, setHandleStatus] = useState('Diproses');
  const [handleTanggapan, setHandleTanggapan] = useState('');

  const loadData = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await apiFetch('/pengaduan');
      setItems(res.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = new FormData();
    form.append('kategori', kategori);
    form.append('judul', judul);
    form.append('lokasi', lokasi);
    form.append('deskripsi', deskripsi);
    form.append('is_darurat', '0');
    if (foto) {
      const compressed = await compressImageToTarget(foto, { maxBytes: 100 * 1024, maxDimension: 1280 });
      form.append('foto', compressed);
    }

    await apiFetch('/pengaduan', { method: 'POST', body: form });
    setShowCreate(false);
    setJudul('');
    setLokasi('');
    setDeskripsi('');
    setFoto(null);
    loadData();
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handleTarget) return;
    await apiFetch(`/pengaduan/${handleTarget.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: handleStatus, tanggapan: handleTanggapan }),
    });
    setHandleTarget(null);
    loadData();
  };

  const filteredItems = statusFilter === 'Semua' ? items : items.filter((it) => it.status === statusFilter);

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            {isPengurus ? 'Tindak Lanjut Aduan & Darurat' : 'Lapor Masalah & Pengaduan Warga'}
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
            {isPengurus
              ? 'Pantau laporan warga, perbarui status penanganan, dan tanggapi kondisi darurat lingkungan.'
              : 'Laporkan kerusakan fasilitas atau masalah kebersihan/keamanan. Gunakan tombol Darurat di header atas saat insiden mendesak.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:justify-between">
          <button
            onClick={() => setShowCreate(true)}
            className="h-10 px-3.5 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
          >
            <MessageSquarePlus className="h-4 w-4 shrink-0" /> Buat Aduan Warga
          </button>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:border-blue-600 focus:outline-none"
            aria-label="Filter status pengaduan"
          >
            <option value="Semua">Status: Semua ({items.length})</option>
            <option value="Menunggu">Menunggu</option>
            <option value="Diproses">Diproses</option>
            <option value="Selesai">Selesai</option>
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingSection label="Memuat daftar pengaduan..." />
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-8 text-center text-xs text-slate-500 shadow-xs">
          Tidak ada aduan untuk filter status ini.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl bg-white p-3 sm:p-4 border shadow-xs flex flex-col justify-between gap-2.5 min-w-0 ${item.is_darurat ? 'border-rose-400 ring-2 ring-rose-100' : 'border-slate-200/80'
                }`}
            >
              <div className="space-y-1.5 min-w-0">
                {/* Header Kartu */}
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] sm:text-xs font-semibold text-slate-700 truncate max-w-[110px]">
                    {item.kategori}
                  </span>
                  <StatusBadge status={item.status} />
                </div>

                {/* Body Kartu */}
                <h2 className="text-xs sm:text-sm font-semibold text-slate-900 leading-snug line-clamp-2">
                  {item.judul}
                </h2>
                <div className="flex items-center gap-1 text-[11px] text-slate-500 truncate">
                  <MapPin className="h-3 w-3 text-blue-700 shrink-0" />
                  <span className="truncate">{item.lokasi}</span>
                </div>
                <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed line-clamp-2">{item.deskripsi}</p>

                {item.foto_url && (
                  <a href={item.foto_url} target="_blank" rel="noreferrer" className="block pt-1">
                    <img
                      src={item.foto_url}
                      alt={item.judul}
                      className="h-24 sm:h-36 w-full object-cover rounded-xl border border-slate-200/80"
                    />
                  </a>
                )}

                {item.tanggapan && (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/60 text-[11px] sm:text-xs text-slate-700 leading-snug line-clamp-2">
                    <span className="font-bold text-slate-900">Tanggapan: </span>
                    {item.tanggapan}
                  </div>
                )}
              </div>

              {/* Footer Kartu */}
              <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                <span className="text-[10px] sm:text-xs text-slate-400 tabular-nums truncate">
                  {item.created_at?.slice(0, 10)}
                </span>
                {isPengurus && (
                  <button
                    onClick={() => {
                      setHandleTarget(item);
                      setHandleStatus(item.status === 'Menunggu' ? 'Diproses' : item.status);
                      setHandleTanggapan(item.tanggapan || '');
                    }}
                    className="w-full sm:w-auto px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-[11px] sm:text-xs transition text-center"
                  >
                    Perbarui Status
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Buat Pengaduan */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-md bg-white rounded-2xl p-6 space-y-3.5 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Kirim Tiket Pengaduan Warga</h3>
            <select
              value={kategori}
              onChange={(e) => setKategori(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
            >
              <option value="Fasilitas Umum">Fasilitas Umum</option>
              <option value="Kebersihan">Kebersihan</option>
              <option value="Keamanan">Keamanan</option>
              <option value="Sosial">Sosial</option>
              <option value="Lainnya">Lainnya</option>
            </select>
            <input
              type="text"
              required
              placeholder="Judul Keluhan (misal: Lampu jalan mati)"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Lokasi Kejadian"
              value={lokasi}
              onChange={(e) => setLokasi(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              placeholder="Jelaskan detail keluhan..."
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
              <Camera className="h-4 w-4 text-[#1931C4]" />
              <span>Lampirkan Foto (Opsional):</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setFoto(e.target.files?.[0] || null)}
                className="text-xs"
              />
            </label>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="flex-1 rounded-xl border py-2 text-sm font-semibold">
                Batal
              </button>
              <button type="submit" className="flex-1 rounded-xl bg-[#1931C4] text-white py-2 text-sm font-bold hover:bg-[#08174A]">
                Kirim Pengaduan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Tindak Lanjut Pengurus */}
      {handleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleUpdateStatus} className="w-full max-w-md bg-white rounded-2xl p-6 space-y-3.5 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Tindak Lanjut Pengaduan</h3>
            <div className="text-sm font-semibold text-slate-700">{handleTarget.judul}</div>
            <select
              value={handleStatus}
              onChange={(e) => setHandleStatus(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
            >
              <option value="Menunggu">Menunggu</option>
              <option value="Diproses">Diproses</option>
              <option value="Selesai">Selesai</option>
            </select>
            <textarea
              rows={3}
              placeholder="Tulis tanggapan atau hasil penanganan pengurus..."
              value={handleTanggapan}
              onChange={(e) => setHandleTanggapan(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setHandleTarget(null)} className="flex-1 rounded-xl border py-2 text-sm font-semibold">
                Batal
              </button>
              <button type="submit" className="flex-1 rounded-xl bg-[#1931C4] text-white py-2 text-sm font-bold hover:bg-[#08174A]">
                Simpan Pembaruan
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
}
