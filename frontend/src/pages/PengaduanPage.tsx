import React, { useEffect, useState } from 'react';
import { AlertTriangle, Camera, MapPin, MessageSquarePlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { compressImageToTarget } from '../lib/imageCompress';
import { StatusBadge } from '../components/StatusBadge';
import { PanicModal } from '../components/PanicModal';

export function PengaduanPage() {
  const { user } = useAuth();
  const isPengurus = user && ['KETUA_RT', 'SEKRETARIS', 'BENDAHARA'].includes(user.role);

  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showPanic, setShowPanic] = useState(false);

  const [kategori, setKategori] = useState('Fasilitas Umum');
  const [judul, setJudul] = useState('');
  const [lokasi, setLokasi] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [foto, setFoto] = useState<File | null>(null);

  const [handleTarget, setHandleTarget] = useState<any>(null);
  const [handleStatus, setHandleStatus] = useState('Diproses');
  const [handleTanggapan, setHandleTanggapan] = useState('');

  const loadData = async () => {
    setLoading(true);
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">Pengaduan &amp; Pelaporan Darurat</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Laporkan kerusakan fasilitas, masalah kebersihan/keamanan, atau aktifkan Tombol Darurat saat insiden mendesak.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => setShowPanic(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-700 shadow-sm"
          >
            <AlertTriangle className="h-4 w-4" /> Tombol Darurat
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1931C4] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#08174A]"
          >
            <MessageSquarePlus className="h-4 w-4" /> Buat Aduan Warga
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Memuat daftar pengaduan...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl bg-white p-5 border space-y-3 ${
                item.is_darurat ? 'border-rose-400 ring-2 ring-rose-100' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {item.is_darurat === 1 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                      <AlertTriangle className="h-3 w-3" /> DARURAT
                    </span>
                  )}
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {item.kategori}
                  </span>
                </div>
                <StatusBadge status={item.status} />
              </div>

              <div>
                <h3 className="font-bold text-slate-900 text-base">{item.judul}</h3>
                <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                  <MapPin className="h-3.5 w-3.5 text-[#1931C4]" />
                  <span>{item.lokasi}</span>
                  <span>•</span>
                  <span>Pelapor: {item.nama_pelapor}</span>
                </div>
              </div>

              <p className="text-sm text-slate-700">{item.deskripsi}</p>

              {item.foto_url && (
                <a href={item.foto_url} target="_blank" rel="noreferrer" className="block">
                  <img
                    src={item.foto_url}
                    alt={item.judul}
                    className="h-40 w-full object-cover rounded-xl border border-slate-200"
                  />
                </a>
              )}

              {item.tanggapan && (
                <div className="rounded-xl bg-[#EFF5FF] border border-[#A6D4FF] p-3 text-xs text-[#08174A]">
                  <span className="font-bold">Tanggapan Pengurus:</span> {item.tanggapan}
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                <span>{item.created_at}</span>
                {isPengurus && (
                  <button
                    onClick={() => {
                      setHandleTarget(item);
                      setHandleStatus(item.status === 'Menunggu' ? 'Diproses' : item.status);
                      setHandleTanggapan(item.tanggapan || '');
                    }}
                    className="font-bold text-[#1931C4] hover:underline"
                  >
                    Perbarui Status &amp; Tanggapi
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

      <PanicModal open={showPanic} onClose={() => setShowPanic(false)} onSuccess={loadData} />
    </div>
  );
}
