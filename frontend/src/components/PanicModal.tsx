import React, { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { apiFetch } from '../lib/api';

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function PanicModal({ open, onClose, onSuccess }: Props) {
  const [kategori, setKategori] = useState('Kebakaran');
  const [lokasi, setLokasi] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('kategori', kategori);
      form.append('judul', `DARURAT: ${kategori}`);
      form.append('lokasi', lokasi);
      form.append('deskripsi', deskripsi);
      form.append('is_darurat', '1');

      await apiFetch('/pengaduan', {
        method: 'POST',
        body: form,
      });
      setLokasi('');
      setDeskripsi('');
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Gagal mengirim peringatan darurat.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border-2 border-rose-500 overflow-hidden">
        <div className="bg-rose-600 px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-6 w-6 animate-pulse" />
            <div>
              <h3 className="font-bold text-base">Tombol Darurat (Panic Button)</h3>
              <p className="text-xs text-rose-100">Langsung mengirim peringatan ke seluruh pengurus RT</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-rose-700" aria-label="Tutup">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">{error}</div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Jenis Keadaan Darurat</label>
            <select
              value={kategori}
              onChange={(e) => setKategori(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium focus:border-rose-500 focus:outline-none"
            >
              <option value="Kebakaran">Kebakaran</option>
              <option value="Pencurian / Keamanan">Pencurian / Keamanan</option>
              <option value="Darurat Medis">Darurat Medis / Kecelakaan</option>
              <option value="Bencana Alam / Banjir">Bencana Alam / Banjir</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Lokasi Kejadian</label>
            <input
              type="text"
              required
              placeholder="Contoh: Jl. Melati Indah No. 12"
              value={lokasi}
              onChange={(e) => setLokasi(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Keterangan Singkat</label>
            <textarea
              required
              rows={3}
              placeholder="Jelaskan kondisi darurat dan bantuan yang dibutuhkan..."
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {submitting ? 'Mengirim Sinyal...' : 'KIRIM DARURAT'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
