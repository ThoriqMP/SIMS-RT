import React, { useEffect, useState } from 'react';
import { Boxes, Check, HandHelping, Plus, RotateCcw, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getCachedApi } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingSection } from '../components/LoadingState';

export function InventarisPage() {
  const { user } = useAuth();
  const isOfficer = user && ['SEKRETARIS', 'KETUA_RT'].includes(user.role);

  const cachedInv = getCachedApi<{ items?: any[] }>('/inventaris');
  const cachedPin = getCachedApi<{ items?: any[] }>('/inventaris/peminjaman/list');

  const [tab, setTab] = useState<'katalog' | 'peminjaman'>('katalog');
  const [inventaris, setInventaris] = useState<any[]>(cachedInv?.items || []);
  const [peminjaman, setPeminjaman] = useState<any[]>(cachedPin?.items || []);
  const [loading, setLoading] = useState(!(cachedInv && cachedPin));

  const [showAddAsset, setShowAddAsset] = useState(false);
  const [assetForm, setAssetForm] = useState({
    kode_aset: '',
    nama_barang: '',
    kategori: 'Acara & Hajatan',
    jumlah_total: 1,
    lokasi_penyimpanan: 'Gudang Balai RT 003',
    kondisi: 'Baik',
    keterangan: '',
  });

  const [pinjamTarget, setPinjamTarget] = useState<any>(null);
  const [pinjamForm, setPinjamForm] = useState({
    jumlah: 1,
    tanggal_pinjam: new Date().toISOString().slice(0, 10),
    tanggal_rencana_kembali: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
    keperluan: '',
  });

  const loadData = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const [invRes, pinRes] = await Promise.all([apiFetch('/inventaris'), apiFetch('/inventaris/peminjaman/list')]);
      setInventaris(invRes.items || []);
      setPeminjaman(pinRes.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/inventaris', { method: 'POST', body: JSON.stringify(assetForm) });
      setShowAddAsset(false);
      setAssetForm({
        kode_aset: '',
        nama_barang: '',
        kategori: 'Acara & Hajatan',
        jumlah_total: 1,
        lokasi_penyimpanan: 'Gudang Balai RT 003',
        kondisi: 'Baik',
        keterangan: '',
      });
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handlePinjamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinjamTarget) return;
    try {
      await apiFetch('/inventaris/peminjaman', {
        method: 'POST',
        body: JSON.stringify({
          inventaris_id: pinjamTarget.id,
          ...pinjamForm,
        }),
      });
      setPinjamTarget(null);
      setPinjamForm({ ...pinjamForm, jumlah: 1, keperluan: '' });
      setTab('peminjaman');
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handlePinjamAction = async (id: number, action: 'setujui' | 'tolak' | 'kembalikan') => {
    try {
      await apiFetch(`/inventaris/peminjaman/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const updateKondisi = async (item: any, kondisi: string) => {
    await apiFetch(`/inventaris/${item.id}`, {
      method: 'PUT',
      body: JSON.stringify({ kondisi }),
    });
    loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            {isOfficer ? 'Kelola Aset & Peminjaman Inventaris' : 'Pinjam Aset & Inventaris RT'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {isOfficer
              ? 'Kelola daftar aset milik RT, setujui pengajuan peminjaman, dan catat pengembalian barang.'
              : 'Lihat ketersediaan perlengkapan RT dan ajukan peminjaman aset bersama secara praktis.'}
          </p>
        </div>

        {isOfficer && (
          <button
            onClick={() => setShowAddAsset(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1931C4] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#08174A]"
          >
            <Plus className="h-4 w-4" /> Tambah Aset Baru
          </button>
        )}
      </div>

      <div className="flex overflow-x-auto gap-1.5 sm:gap-2 bg-white p-1.5 sm:p-2 rounded-2xl border border-slate-200 w-full sm:w-fit">
        <button
          onClick={() => setTab('katalog')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold ${tab === 'katalog' ? 'bg-[#1931C4] text-white' : 'text-[#08174A] hover:bg-[#F4F7FF]'
            }`}
        >
          Katalog Aset ({inventaris.length})
        </button>
        <button
          onClick={() => setTab('peminjaman')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold ${tab === 'peminjaman' ? 'bg-[#1931C4] text-white' : 'text-[#08174A] hover:bg-[#F4F7FF]'
            }`}
        >
          Riwayat &amp; Pengajuan Pinjam ({peminjaman.length})
        </button>
      </div>

      {loading ? (
        <LoadingSection label="Memuat data inventaris..." />
      ) : tab === 'katalog' ? (
        <div className="grid grid-cols-2 md:grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-4">
          {inventaris.map((item) => (
            <div key={item.id} className="rounded-2xl bg-white border border-slate-200/80 p-3 sm:p-5 shadow-xs flex flex-col justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-mono text-[10px] sm:text-xs font-bold text-[#08174A] bg-[#A6D4FF]/60 px-2 py-0.5 rounded-md">
                    {item.kode_aset}
                  </span>
                  <StatusBadge status={item.kondisi} />
                </div>
                <h3 className="font-semibold text-xs sm:text-base text-slate-900 mt-2 line-clamp-2 leading-snug">
                  {item.nama_barang}
                </h3>
                <div className="text-[11px] sm:text-xs text-slate-500 truncate mt-0.5">{item.kategori}</div>
                {item.keterangan && <p className="hidden sm:block text-xs text-slate-600 mt-2 line-clamp-2">{item.keterangan}</p>}
              </div>

              <div className="pt-2.5 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 hidden sm:inline-flex items-center gap-1">
                    <Boxes className="h-3.5 w-3.5" /> Stok
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {item.stok_tersedia}/{item.jumlah_total} unit
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-1.5 sm:gap-2">
                  <button
                    disabled={item.stok_tersedia <= 0}
                    onClick={() => {
                      setPinjamTarget(item);
                      setPinjamForm((f) => ({ ...f, jumlah: 1 }));
                    }}
                    className="flex-1 h-8 sm:h-9 inline-flex items-center justify-center gap-1 rounded-xl bg-blue-800 hover:bg-blue-900 text-[11px] sm:text-xs font-semibold text-white disabled:opacity-40"
                  >
                    <HandHelping className="h-3.5 w-3.5 shrink-0" /> <span>Pinjam</span>
                  </button>

                  {isOfficer && (
                    <select
                      value={item.kondisi}
                      onChange={(e) => updateKondisi(item, e.target.value)}
                      className="h-8 sm:h-9 rounded-xl border border-slate-200 px-2 text-[11px] font-semibold text-slate-700"
                    >
                      <option value="Baik">Baik</option>
                      <option value="Rusak Ringan">Rusak Ringan</option>
                      <option value="Rusak Berat">Rusak Berat</option>
                      <option value="Hilang">Hilang</option>
                    </select>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-xs">
          <div className="md:hidden p-3 grid grid-cols-2 gap-2.5">
            {peminjaman.map((p) => (
              <div key={p.id} className="rounded-xl border border-slate-200/80 bg-[#F8FAFF] p-3 flex flex-col justify-between gap-2 min-w-0">
                <div className="space-y-1 min-w-0">
                  <StatusBadge status={p.status} />
                  <div className="font-semibold text-xs sm:text-sm text-slate-900 line-clamp-1 pt-0.5">{p.nama_barang}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {p.nama_peminjam} • {p.jumlah} unit
                  </div>
                  <div className="text-[10px] text-slate-500 tabular-nums">{p.tanggal_pinjam}</div>
                </div>
                {isOfficer && (p.status === 'Menunggu' || p.status === 'Dipinjam') && (
                  <div className="pt-1.5 border-t border-slate-200/60">
                    {p.status === 'Menunggu' && (
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          onClick={() => handlePinjamAction(p.id, 'setujui')}
                          className="h-7 rounded-lg bg-emerald-600 text-[11px] font-semibold text-white"
                        >
                          Setujui
                        </button>
                        <button
                          onClick={() => handlePinjamAction(p.id, 'tolak')}
                          className="h-7 rounded-lg bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-700"
                        >
                          Tolak
                        </button>
                      </div>
                    )}
                    {p.status === 'Dipinjam' && (
                      <button
                        onClick={() => handlePinjamAction(p.id, 'kembalikan')}
                        className="w-full h-7 rounded-lg bg-blue-800 text-[11px] font-semibold text-white"
                      >
                        Kembali
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-5 py-3">Barang</th>
                  <th className="px-5 py-3">Peminjam</th>
                  <th className="px-5 py-3">Jumlah</th>
                  <th className="px-5 py-3">Jadwal Pinjam</th>
                  <th className="px-5 py-3">Keperluan</th>
                  <th className="px-5 py-3">Status</th>
                  {isOfficer && <th className="px-5 py-3">Aksi Pengurus</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {peminjaman.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-900">{p.nama_barang}</div>
                      <div className="font-mono text-xs text-slate-500">{p.kode_aset}</div>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-800">{p.nama_peminjam}</td>
                    <td className="px-5 py-3.5 font-bold">{p.jumlah} unit</td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      <div>Pinjam: {p.tanggal_pinjam}</div>
                      <div>Rencana Kembali: {p.tanggal_rencana_kembali}</div>
                      {p.tanggal_dikembalikan && (
                        <div className="text-emerald-700 font-semibold">Dikembalikan: {p.tanggal_dikembalikan}</div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{p.keperluan}</td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={p.status} />
                    </td>
                    {isOfficer && (
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          {p.status === 'Menunggu' && (
                            <>
                              <button
                                onClick={() => handlePinjamAction(p.id, 'setujui')}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white"
                              >
                                <Check className="h-3.5 w-3.5" /> Setujui
                              </button>
                              <button
                                onClick={() => handlePinjamAction(p.id, 'tolak')}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2.5 py-1.5 text-xs font-bold text-rose-700"
                              >
                                <XCircle className="h-3.5 w-3.5" /> Tolak
                              </button>
                            </>
                          )}
                          {p.status === 'Dipinjam' && (
                            <button
                              onClick={() => handlePinjamAction(p.id, 'kembalikan')}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#1931C4] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#08174A]"
                            >
                              <RotateCcw className="h-3.5 w-3.5" /> Tandai Kembali
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Tambah Aset */}
      {showAddAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleCreateAsset} className="w-full max-w-md bg-white rounded-2xl p-6 space-y-3 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Tambah Aset Inventaris RT</h3>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Kode Aset (misal: INV-006)"
                value={assetForm.kode_aset}
                onChange={(e) => setAssetForm({ ...assetForm, kode_aset: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                required
                min={1}
                placeholder="Jumlah Total"
                value={assetForm.jumlah_total}
                onChange={(e) => setAssetForm({ ...assetForm, jumlah_total: Number(e.target.value) })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Nama Barang"
              value={assetForm.nama_barang}
              onChange={(e) => setAssetForm({ ...assetForm, nama_barang: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={assetForm.kategori}
                onChange={(e) => setAssetForm({ ...assetForm, kategori: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Acara & Hajatan">Acara &amp; Hajatan</option>
                <option value="Medis & Kematian">Medis &amp; Kematian</option>
                <option value="Kebersihan">Kebersihan</option>
                <option value="Elektronik">Elektronik</option>
              </select>
              <select
                value={assetForm.kondisi}
                onChange={(e) => setAssetForm({ ...assetForm, kondisi: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Baik">Baik</option>
                <option value="Rusak Ringan">Rusak Ringan</option>
                <option value="Rusak Berat">Rusak Berat</option>
              </select>
            </div>
            <input
              type="text"
              required
              placeholder="Lokasi Penyimpanan"
              value={assetForm.lokasi_penyimpanan}
              onChange={(e) => setAssetForm({ ...assetForm, lokasi_penyimpanan: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <textarea
              rows={2}
              placeholder="Keterangan aset..."
              value={assetForm.keterangan}
              onChange={(e) => setAssetForm({ ...assetForm, keterangan: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setShowAddAsset(false)} className="flex-1 rounded-xl border py-2 text-sm font-semibold">
                Batal
              </button>
              <button type="submit" className="flex-1 rounded-xl bg-[#1931C4] text-white py-2 text-sm font-bold hover:bg-[#08174A]">
                Simpan Aset
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Ajukan Pinjam */}
      {pinjamTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handlePinjamSubmit} className="w-full max-w-md bg-white rounded-2xl p-6 space-y-3.5 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Pinjam {pinjamTarget.nama_barang}</h3>
            <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl">
              Stok tersedia saat ini: <strong>{pinjamTarget.stok_tersedia} unit</strong>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Jumlah Pinjam</label>
              <input
                type="number"
                required
                min={1}
                max={pinjamTarget.stok_tersedia}
                value={pinjamForm.jumlah}
                onChange={(e) => setPinjamForm({ ...pinjamForm, jumlah: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tgl Pinjam</label>
                <input
                  type="date"
                  required
                  value={pinjamForm.tanggal_pinjam}
                  onChange={(e) => setPinjamForm({ ...pinjamForm, tanggal_pinjam: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Rencana Kembali</label>
                <input
                  type="date"
                  required
                  value={pinjamForm.tanggal_rencana_kembali}
                  onChange={(e) => setPinjamForm({ ...pinjamForm, tanggal_rencana_kembali: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Keperluan Peminjaman</label>
              <textarea
                required
                rows={2}
                placeholder="Contoh: Acara hajatan / kerja bakti blok B"
                value={pinjamForm.keperluan}
                onChange={(e) => setPinjamForm({ ...pinjamForm, keperluan: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setPinjamTarget(null)} className="flex-1 rounded-xl border py-2 text-sm font-semibold">
                Batal
              </button>
              <button type="submit" className="flex-1 rounded-xl bg-[#1931C4] text-white py-2 text-sm font-bold hover:bg-[#08174A]">
                Ajukan Peminjaman
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
