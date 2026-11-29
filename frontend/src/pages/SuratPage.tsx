import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Download, FilePlus2, QrCode, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getAuthFileUrl, getCachedApi } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingSection } from '../components/LoadingState';

const JENIS_SURAT = [
  'Pengantar KTP/KK',
  'Keterangan Domisili',
  'Pengantar SKCK',
  'Keterangan Tidak Mampu',
  'Surat Keterangan Usaha',
  'Surat Pengantar Nikah',
  'Lainnya',
];

export function SuratPage() {
  const { user } = useAuth();
  const isSekretaris = user?.role === 'SEKRETARIS' || user?.role === 'KETUA_RT';
  const isKetua = user?.role === 'KETUA_RT';

  const cachedSurat = getCachedApi<{ items?: any[] }>('/surat');
  const cachedWarga = getCachedApi<{ items?: any[] }>('/kependudukan/warga');

  const [items, setItems] = useState<any[]>(cachedSurat?.items || []);
  const [wargaOptions, setWargaOptions] = useState<any[]>(cachedWarga?.items || []);
  const [loading, setLoading] = useState(!(cachedSurat && cachedWarga));
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'Keluar' | 'Masuk'>('Keluar');

  const [form, setForm] = useState({
    jenis_surat: JENIS_SURAT[0],
    warga_id: '',
    keperluan: '',
    keterangan: '',
    nomor_surat: '',
    pengirim_asal: '',
    tanggal_surat: new Date().toISOString().slice(0, 10),
  });

  const loadData = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const [sRes, wRes] = await Promise.all([apiFetch('/surat'), apiFetch('/kependudukan/warga')]);
      setItems(sRes.items || []);
      setWargaOptions(wRes.items || []);
      if (wRes.items?.length && !form.warga_id) {
        setForm((f) => ({ ...f, warga_id: String(wRes.items[0].id) }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/surat', {
        method: 'POST',
        body: JSON.stringify({
          arah: modalMode,
          ...form,
        }),
      });
      setShowModal(false);
      setForm((f) => ({ ...f, keperluan: '', keterangan: '', nomor_surat: '', pengirim_asal: '' }));
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleVerifikasi = async (id: number, action: 'verifikasi' | 'tolak') => {
    const catatan_penolakan = action === 'tolak' ? prompt('Alasan penolakan:') || 'Berkas belum lengkap' : undefined;
    await apiFetch(`/surat/${id}/verifikasi`, {
      method: 'PATCH',
      body: JSON.stringify({ action, catatan_penolakan }),
    });
    loadData();
  };

  const handleSetujui = async (id: number, action: 'setujui' | 'tolak') => {
    const catatan_penolakan = action === 'tolak' ? prompt('Alasan penolakan:') || 'Ditolak Ketua RT' : undefined;
    await apiFetch(`/surat/${id}/setujui`, {
      method: 'PATCH',
      body: JSON.stringify({ action, catatan_penolakan }),
    });
    loadData();
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            {isSekretaris ? 'Kelola & Validasi Persuratan (E-Surat)' : 'Pengajuan Surat Mandiri'}
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
            {isSekretaris
              ? 'Tinjau permohonan surat warga, kelola nomor surat sekretariat, serta sahkan tanda tangan QR Code.'
              : 'Ajukan surat pengantar RT dan pantau status verifikasi hingga pengesahan QR Code Anda.'}
          </p>
        </div>

        <div className={isSekretaris ? 'grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap' : 'flex'}>
          <button
            onClick={() => {
              setModalMode('Keluar');
              setShowModal(true);
            }}
            className={`h-10 px-3.5 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition ${!isSekretaris ? 'w-full sm:w-auto' : ''
              }`}
          >
            <FilePlus2 className="h-4 w-4 shrink-0" /> Ajukan Surat Baru
          </button>
          {isSekretaris && (
            <button
              onClick={() => {
                setModalMode('Masuk');
                setShowModal(true);
              }}
              className="h-10 px-3.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
            >
              + Catat Surat Masuk
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2.5 md:rounded-2xl md:bg-white md:border md:border-slate-200/80 md:shadow-xs md:overflow-hidden">
        {loading ? (
          <LoadingSection label="Memuat daftar surat..." />
        ) : (
          <>
            {/* Mobile 2-Column Compact Cards */}
            <div className="md:hidden grid grid-cols-2 gap-2.5">
              {items.map((s) => (
                <div key={s.id} className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs flex flex-col justify-between gap-2.5 min-w-0">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                        {s.arah}
                      </span>
                      <StatusBadge status={s.status} />
                    </div>
                    <h2 className="text-xs sm:text-sm font-semibold text-slate-900 line-clamp-2 leading-snug">
                      {s.jenis_surat}
                    </h2>
                    <div className="text-[11px] text-slate-500 truncate">
                      {s.nama_pemohon || s.pengirim_asal || '-'}
                    </div>
                    <div className="text-[10px] text-slate-500 tabular-nums truncate">
                      {s.tanggal_surat} • {s.nomor_surat || 'Belum bernomor'}
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  {((isSekretaris && s.status === 'Menunggu') ||
                    (isKetua && (s.status === 'Diverifikasi' || s.status === 'Menunggu')) ||
                    (s.status === 'Disetujui' && s.arah === 'Keluar')) && (
                      <div className="pt-2 border-t border-slate-100 space-y-1.5">
                        {isSekretaris && s.status === 'Menunggu' && (
                          <div className="grid grid-cols-2 gap-1">
                            <button
                              onClick={() => handleVerifikasi(s.id, 'verifikasi')}
                              className="h-7 rounded-lg bg-blue-800 text-white text-[11px] font-semibold"
                            >
                              Verifikasi
                            </button>
                            <button
                              onClick={() => handleVerifikasi(s.id, 'tolak')}
                              className="h-7 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold"
                            >
                              Tolak
                            </button>
                          </div>
                        )}
                        {isKetua && (s.status === 'Diverifikasi' || s.status === 'Menunggu') && (
                          <button
                            onClick={() => handleSetujui(s.id, 'setujui')}
                            className="w-full h-8 rounded-lg bg-blue-800 text-white text-[11px] font-semibold"
                          >
                            TTD QR
                          </button>
                        )}
                        {s.status === 'Disetujui' && s.arah === 'Keluar' && (
                          <div className={s.qr_token ? 'grid grid-cols-2 gap-1' : 'grid grid-cols-1'}>
                            <a
                              href={getAuthFileUrl(`/surat/${s.id}/pdf`)}
                              target="_blank"
                              rel="noreferrer"
                              className="h-8 rounded-lg bg-slate-900 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                            >
                              <Download className="h-3 w-3" /> PDF
                            </a>
                            {s.qr_token && (
                              <Link
                                to={`/verifikasi/${s.qr_token}`}
                                className="h-8 rounded-lg border border-slate-200 bg-white text-slate-700 text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                              >
                                <QrCode className="h-3 w-3" /> QR
                              </Link>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                </div>
              ))}
              {items.length === 0 && (
                <div className="col-span-2 rounded-2xl border border-slate-200/80 bg-white py-10 text-center text-xs text-slate-500">
                  Belum ada pengajuan surat.
                </div>
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="px-5 py-3">Tanggal &amp; Nomor</th>
                    <th className="px-5 py-3">Jenis Surat</th>
                    <th className="px-5 py-3">Pemohon / Pengirim</th>
                    <th className="px-5 py-3">Keperluan</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Aksi &amp; Dokumen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5">
                        <div className="text-xs text-slate-500">{s.tanggal_surat}</div>
                        <div className="font-mono text-xs font-bold text-slate-900 mt-0.5">
                          {s.nomor_surat || 'Belum bernomor'}
                        </div>
                        <span className="text-[11px] font-semibold text-[#1931C4]">{s.arah}</span>
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900">{s.jenis_surat}</td>
                      <td className="px-5 py-3.5 text-slate-700">{s.nama_pemohon || s.pengirim_asal || '-'}</td>
                      <td className="px-5 py-3.5 max-w-xs">
                        <div className="text-slate-700">{s.keperluan}</div>
                        {s.catatan_penolakan && (
                          <div className="text-xs text-rose-600 mt-0.5">Catatan: {s.catatan_penolakan}</div>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={s.status} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {isSekretaris && s.status === 'Menunggu' && (
                            <>
                              <button
                                onClick={() => handleVerifikasi(s.id, 'verifikasi')}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#6C8EFF] px-2.5 py-1.5 text-xs font-bold text-[#08174A] hover:bg-[#A6D4FF]"
                              >
                                <Check className="h-3.5 w-3.5" /> Verifikasi
                              </button>
                              <button
                                onClick={() => handleVerifikasi(s.id, 'tolak')}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-200"
                              >
                                <XCircle className="h-3.5 w-3.5" /> Tolak
                              </button>
                            </>
                          )}

                          {isKetua && (s.status === 'Diverifikasi' || s.status === 'Menunggu') && (
                            <button
                              onClick={() => handleSetujui(s.id, 'setujui')}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#1931C4] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#08174A]"
                            >
                              <QrCode className="h-3.5 w-3.5" /> Setujui &amp; TTD QR
                            </button>
                          )}

                          {s.status === 'Disetujui' && s.arah === 'Keluar' && (
                            <>
                              <a
                                href={getAuthFileUrl(`/surat/${s.id}/pdf`)}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg bg-[#08174A] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#1931C4]"
                              >
                                <Download className="h-3.5 w-3.5" /> Unduh PDF
                              </a>
                              {s.qr_token && (
                                <Link
                                  to={`/verifikasi/${s.qr_token}`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                  <QrCode className="h-3.5 w-3.5" /> Cek QR
                                </Link>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                        Belum ada pengajuan surat.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Modal Ajukan Surat */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleCreate} className="w-full max-w-lg bg-white rounded-2xl p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">
              {modalMode === 'Masuk' ? 'Catat Surat Masuk Eksternal' : 'Formulir Pengajuan Surat Mandiri'}
            </h3>

            {modalMode === 'Keluar' ? (
              <>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Jenis Surat</label>
                  <select
                    value={form.jenis_surat}
                    onChange={(e) => setForm({ ...form, jenis_surat: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  >
                    {JENIS_SURAT.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>

                {wargaOptions.length > 0 && (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">Atas Nama Warga</label>
                    <select
                      value={form.warga_id}
                      onChange={(e) => setForm({ ...form, warga_id: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    >
                      {wargaOptions.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.nama_lengkap} — {w.nik}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Nomor Surat Masuk"
                  value={form.nomor_surat}
                  onChange={(e) => setForm({ ...form, nomor_surat: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Pengirim / Instansi Asal"
                  value={form.pengirim_asal}
                  onChange={(e) => setForm({ ...form, pengirim_asal: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                {modalMode === 'Masuk' ? 'Perihal Surat' : 'Keperluan Pengajuan'}
              </label>
              <textarea
                required
                rows={3}
                placeholder="Contoh: Untuk persyaratan mengurus perpanjangan KTP / melamar pekerjaan"
                value={form.keperluan}
                onChange={(e) => setForm({ ...form, keperluan: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Keterangan Tambahan (Opsional)</label>
              <input
                type="text"
                placeholder="Catatan untuk sekretaris / Ketua RT"
                value={form.keterangan}
                onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="flex-1 rounded-xl border py-2.5 text-sm font-semibold">
                Batal
              </button>
              <button type="submit" className="flex-1 rounded-xl bg-[#1931C4] text-white py-2.5 text-sm font-bold hover:bg-[#08174A]">
                {modalMode === 'Masuk' ? 'Simpan Surat Masuk' : 'Kirim Pengajuan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
