import React, { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CheckCircle, ChevronDown, ChevronUp, Plus, Receipt, Upload, Wallet, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, formatRupiah, getCachedApi } from '../lib/api';
import { compressImageToTarget } from '../lib/imageCompress';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingSection } from '../components/LoadingState';

export function KeuanganPage() {
  const { user } = useAuth();
  const isBendahara = user && ['BENDAHARA', 'KETUA_RT'].includes(user.role);

  const cachedSummary = getCachedApi('/keuangan/summary');
  const cachedTagihan = getCachedApi<{ items?: any[] }>('/keuangan/tagihan');
  const cachedKas = getCachedApi<{ items?: any[] }>('/keuangan/kas');

  const [tab, setTab] = useState<'tagihan' | 'kas'>('tagihan');
  const [summary, setSummary] = useState<any>(cachedSummary ?? null);
  const [tagihan, setTagihan] = useState<any[]>(cachedTagihan?.items || []);
  const [kasList, setKasList] = useState<any[]>(cachedKas?.items || []);
  const [periodeGen, setPeriodeGen] = useState(new Date().toISOString().slice(0, 7));
  const [expandedTagihanId, setExpandedTagihanId] = useState<number | null>(null);
  const [loading, setLoading] = useState(!(cachedSummary && cachedTagihan && cachedKas));

  // Payment upload modal
  const [payTarget, setPayTarget] = useState<any>(null);
  const [payMetode, setPayMetode] = useState<'Transfer' | 'Tunai'>('Transfer');
  const [payCatatan, setPayCatatan] = useState('');
  const [payFile, setPayFile] = useState<File | null>(null);

  // Add Kas modal
  const [showKasModal, setShowKasModal] = useState(false);
  const [kasForm, setKasForm] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    jenis: 'Keluar',
    kategori: 'Pemeliharaan Fasilitas',
    deskripsi: '',
    nominal: '',
  });
  const [notaFile, setNotaFile] = useState<File | null>(null);

  const loadData = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const [sRes, tRes, kRes] = await Promise.all([
        apiFetch('/keuangan/summary'),
        apiFetch('/keuangan/tagihan'),
        apiFetch('/keuangan/kas'),
      ]);
      setSummary(sRes);
      setTagihan(tRes.items || []);
      setKasList(kRes.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleGenerate = async () => {
    const res = await apiFetch('/keuangan/tagihan/generate', {
      method: 'POST',
      body: JSON.stringify({ periode: periodeGen }),
    });
    alert(`Berhasil menerbitkan ${res.generatedCount} tagihan baru untuk periode ${res.periode}.`);
    loadData();
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const form = new FormData();
    form.append('metode_bayar', payMetode);
    form.append('catatan_warga', payCatatan);
    if (payFile) {
      const processed = await compressImageToTarget(payFile, { maxBytes: 100 * 1024, maxDimension: 1280 });
      form.append('bukti', processed);
    }

    await apiFetch(`/keuangan/tagihan/${payTarget.id}/bayar`, {
      method: 'POST',
      body: form,
    });
    setPayTarget(null);
    setPayFile(null);
    setPayCatatan('');
    loadData();
  };

  const handleVerifyTagihan = async (id: number, action: 'lunas' | 'tolak') => {
    await apiFetch(`/keuangan/tagihan/${id}/verifikasi`, {
      method: 'PATCH',
      body: JSON.stringify({ action }),
    });
    loadData();
  };

  const handleAddKas = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = new FormData();
    form.append('tanggal', kasForm.tanggal);
    form.append('jenis', kasForm.jenis);
    form.append('kategori', kasForm.kategori);
    form.append('deskripsi', kasForm.deskripsi);
    form.append('nominal', kasForm.nominal);
    if (notaFile) {
      const processed = await compressImageToTarget(notaFile, { maxBytes: 100 * 1024, maxDimension: 1280 });
      form.append('nota', processed);
    }

    await apiFetch('/keuangan/kas', {
      method: 'POST',
      body: form,
    });
    setShowKasModal(false);
    setKasForm({ ...kasForm, deskripsi: '', nominal: '' });
    setNotaFile(null);
    loadData();
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
          {isBendahara ? 'Kelola Tagihan Iuran & Buku Kas RT' : 'Tagihan Iuran & Transparansi Kas'}
        </h1>
        <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
          {isBendahara
            ? 'Terbitkan tagihan bulanan per KK, verifikasi bukti bayar warga, dan catat arus kas masuk & keluar.'
            : 'Cek rincian tagihan iuran bulanan Anda, unggah bukti pembayaran, dan pantau kas RT secara terbuka.'}
        </p>
      </div>

      {/* Hierarki Saldo: Hero Card Saldo Akhir di atas + 2-col Pemasukan/Pengeluaran */}
      <div className="space-y-2.5 sm:space-y-0 sm:grid sm:grid-cols-3 sm:gap-4">
        <div className="rounded-2xl bg-slate-900 text-white p-4 shadow-xs sm:order-3">
          <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
            <Wallet className="h-4 w-4 text-[#A6D4FF]" /> Saldo Akhir Kas RT
          </div>
          <div className="text-2xl font-bold tabular-nums mt-1.5">{formatRupiah(summary?.saldoAkhir || 0)}</div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:col-span-2 sm:gap-4 sm:order-1">
          <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 sm:p-4 shadow-xs">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <span className="h-6 w-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <ArrowDownLeft className="h-3.5 w-3.5" />
              </span>
              <span>Pemasukan Kas</span>
            </div>
            <div className="text-base sm:text-xl font-bold text-emerald-700 tabular-nums mt-2">
              {formatRupiah(summary?.totalMasuk || 0)}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 sm:p-4 shadow-xs">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <span className="h-6 w-6 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
              <span>Pengeluaran Kas</span>
            </div>
            <div className="text-base sm:text-xl font-bold text-rose-700 tabular-nums mt-2">
              {formatRupiah(summary?.totalKeluar || 0)}
            </div>
          </div>
        </div>
      </div>

      {/* Filter Periode & Aksi Bendahara (Seragam h-10) */}
      {isBendahara && (
        <div className="space-y-2 sm:flex sm:items-center sm:justify-between sm:space-y-0 sm:gap-2.5">
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
            <input
              type="month"
              value={periodeGen}
              onChange={(e) => setPeriodeGen(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 tabular-nums focus:border-blue-600 focus:outline-none"
            />
            <button
              onClick={handleGenerate}
              className="h-10 rounded-xl bg-blue-800 hover:bg-blue-900 px-3.5 text-xs font-semibold text-white transition"
            >
              Terbitkan Tagihan
            </button>
          </div>
          <button
            onClick={() => setShowKasModal(true)}
            className="w-full sm:w-auto h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 px-4 text-xs font-semibold transition"
          >
            <Plus className="h-4 w-4" /> Catat Kas / Pengeluaran
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="grid grid-cols-2 sm:w-fit sm:flex gap-2 bg-white p-1.5 rounded-2xl border border-slate-200/80 shadow-xs">
        <button
          onClick={() => setTab('tagihan')}
          className={`h-9 px-4 rounded-xl text-xs font-semibold transition ${tab === 'tagihan' ? 'bg-blue-800 text-white' : 'text-slate-700 hover:bg-slate-50'
            }`}
        >
          Tagihan Iuran ({tagihan.length})
        </button>
        <button
          onClick={() => setTab('kas')}
          className={`h-9 px-4 rounded-xl text-xs font-semibold transition ${tab === 'kas' ? 'bg-blue-800 text-white' : 'text-slate-700 hover:bg-slate-50'
            }`}
        >
          Buku Kas ({kasList.length})
        </button>
      </div>

      <div className="space-y-2.5 md:rounded-2xl md:bg-white md:border md:border-slate-200/80 md:shadow-xs md:overflow-hidden">
        {loading ? (
          <LoadingSection label="Memuat data keuangan..." />
        ) : tab === 'tagihan' ? (
          <>
            {/* Mobile 2-Column Tagihan Cards */}
            <div className="md:hidden grid grid-cols-2 gap-2.5">
              {tagihan.map((t) => {
                const isExpanded = expandedTagihanId === t.id;
                const isLunas = t.status === 'Lunas';
                const isPending = t.status === 'Menunggu Verifikasi';

                const cardSurface = isLunas
                  ? 'bg-white border border-slate-200/80 shadow-2xs'
                  : isPending
                    ? 'bg-gradient-to-b from-amber-50/60 to-white border border-amber-300/90 shadow-xs'
                    : 'bg-white border border-rose-200/80 shadow-2xs';

                const badgeCls = isLunas
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                  : isPending
                    ? 'bg-amber-100 text-amber-800 border border-amber-300'
                    : 'bg-rose-50 text-rose-700 border border-rose-200/80';

                const dotCls = isLunas
                  ? 'bg-emerald-500'
                  : isPending
                    ? 'bg-amber-500 animate-pulse'
                    : 'bg-rose-500';

                return (
                  <div
                    key={t.id}
                    className={`rounded-2xl p-3 flex flex-col justify-between h-full min-w-0 gap-2.5 ${cardSurface}`}
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${badgeCls}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotCls}`} />
                          <span className="truncate">{t.status}</span>
                        </span>
                      </div>

                      <div>
                        <div className="text-sm font-bold text-slate-900 line-clamp-1">{t.kepala_keluarga}</div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5 tabular-nums">
                          {t.periode} • {t.alamat}
                        </div>
                      </div>
                    </div>

                    <div className="mt-auto space-y-2 pt-2 border-t border-slate-100">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-sm font-bold tabular-nums ${isLunas ? 'text-emerald-700' : 'text-slate-900'
                            }`}
                        >
                          {formatRupiah(t.total_tagihan)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setExpandedTagihanId(isExpanded ? null : t.id)}
                          className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-medium inline-flex items-center gap-0.5 shrink-0 transition"
                        >
                          <span>Rincian</span>
                          {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-2 text-[11px] space-y-1 tabular-nums text-slate-600">
                          <div className="flex justify-between">
                            <span>Kas RT</span>
                            <strong className="text-slate-900">{formatRupiah(t.nominal_kas)}</strong>
                          </div>
                          <div className="flex justify-between">
                            <span>Sampah</span>
                            <strong className="text-slate-900">{formatRupiah(t.nominal_sampah)}</strong>
                          </div>
                          <div className="flex justify-between">
                            <span>Keamanan</span>
                            <strong className="text-slate-900">{formatRupiah(t.nominal_keamanan)}</strong>
                          </div>
                          {t.bukti_bayar_url && (
                            <a
                              href={t.bukti_bayar_url}
                              target="_blank"
                              rel="noreferrer"
                              className="block pt-1 text-center font-semibold text-blue-700 hover:underline"
                            >
                              Lihat Bukti Transfer
                            </a>
                          )}
                        </div>
                      )}

                      {!isLunas && !isPending && (
                        <div className="space-y-1.5">
                          <button
                            onClick={() => setPayTarget(t)}
                            className="w-full h-9 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-xs inline-flex items-center justify-center gap-1.5 transition"
                          >
                            <Upload className="h-3.5 w-3.5" /> Bayar
                          </button>
                          {isBendahara && (
                            <button
                              onClick={() => handleVerifyTagihan(t.id, 'lunas')}
                              className="w-full h-8 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold transition"
                            >
                              Tandai Lunas
                            </button>
                          )}
                        </div>
                      )}

                      {isPending && isBendahara && (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            onClick={() => handleVerifyTagihan(t.id, 'lunas')}
                            className="h-8 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                          >
                            Terima
                          </button>
                          <button
                            onClick={() => handleVerifyTagihan(t.id, 'tolak')}
                            className="h-8 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition"
                          >
                            Tolak
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="px-5 py-3">Periode</th>
                    <th className="px-5 py-3">Kepala Keluarga</th>
                    <th className="px-5 py-3">Rincian (Kas + Sampah + Keamanan)</th>
                    <th className="px-5 py-3">Total</th>
                    <th className="px-5 py-3">Bukti &amp; Status</th>
                    <th className="px-5 py-3">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tagihan.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5 font-bold text-slate-900">{t.periode}</td>
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{t.kepala_keluarga}</div>
                        <div className="text-xs text-slate-500">{t.alamat}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {formatRupiah(t.nominal_kas)} + {formatRupiah(t.nominal_sampah)} +{' '}
                        {formatRupiah(t.nominal_keamanan)}
                      </td>
                      <td className="px-5 py-3.5 font-bold text-slate-900">{formatRupiah(t.total_tagihan)}</td>
                      <td className="px-5 py-3.5 space-y-1">
                        <StatusBadge status={t.status} />
                        {t.bukti_bayar_url && (
                          <div>
                            <a
                              href={t.bukti_bayar_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-semibold text-[#1931C4] hover:underline"
                            >
                              Lihat Bukti Transfer
                            </a>
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-2">
                          {t.status !== 'Lunas' && t.status !== 'Menunggu Verifikasi' && (
                            <button
                              onClick={() => setPayTarget(t)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#1931C4] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#08174A]"
                            >
                              <Upload className="h-3.5 w-3.5" /> Bayar / Upload Bukti
                            </button>
                          )}
                          {isBendahara && t.status !== 'Lunas' && (
                            <>
                              <button
                                onClick={() => handleVerifyTagihan(t.id, 'lunas')}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                              >
                                <CheckCircle className="h-3.5 w-3.5" /> Verifikasi Lunas
                              </button>
                              {t.status === 'Menunggu Verifikasi' && (
                                <button
                                  onClick={() => handleVerifyTagihan(t.id, 'tolak')}
                                  className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2.5 py-1.5 text-xs font-bold text-rose-700"
                                >
                                  <XCircle className="h-3.5 w-3.5" /> Tolak
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <>
            {/* Mobile 2-Column Buku Kas */}
            <div className="md:hidden grid grid-cols-2 gap-2.5">
              {kasList.map((k) => (
                <div key={k.id} className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs flex flex-col justify-between gap-2 min-w-0">
                  <div className="space-y-1 min-w-0">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${k.jenis === 'Masuk' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}
                    >
                      {k.jenis}
                    </span>
                    <div className="font-semibold text-xs text-slate-900 line-clamp-2 leading-snug">{k.deskripsi}</div>
                    <div className="text-[11px] text-slate-500 truncate">{k.kategori}</div>
                  </div>
                  <div className="pt-1.5 border-t border-slate-100 space-y-0.5">
                    <div
                      className={`text-xs sm:text-sm font-bold tabular-nums ${k.jenis === 'Masuk' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                    >
                      {k.jenis === 'Masuk' ? '+' : '-'} {formatRupiah(k.nominal)}
                    </div>
                    <div className="text-[10px] text-slate-500 tabular-nums">{k.tanggal}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="px-5 py-3">Tanggal</th>
                    <th className="px-5 py-3">Jenis</th>
                    <th className="px-5 py-3">Kategori</th>
                    <th className="px-5 py-3">Deskripsi</th>
                    <th className="px-5 py-3 text-right">Nominal</th>
                    <th className="px-5 py-3">Nota</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {kasList.map((k) => (
                    <tr key={k.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5 text-slate-600">{k.tanggal}</td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${k.jenis === 'Masuk' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                            }`}
                        >
                          {k.jenis}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-800">{k.kategori}</td>
                      <td className="px-5 py-3.5 text-slate-700">{k.deskripsi}</td>
                      <td
                        className={`px-5 py-3.5 text-right font-bold ${k.jenis === 'Masuk' ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                      >
                        {k.jenis === 'Masuk' ? '+' : '-'} {formatRupiah(k.nominal)}
                      </td>
                      <td className="px-5 py-3.5">
                        {k.nota_url ? (
                          <a
                            href={k.nota_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1931C4] hover:underline"
                          >
                            <Receipt className="h-3.5 w-3.5" /> Nota
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Modal Upload Bukti Bayar */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handlePaySubmit} className="w-full max-w-md bg-white rounded-2xl p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Pembayaran Iuran Periode {payTarget.periode}</h3>
            <div className="rounded-xl bg-[#F4F7FF] p-3 text-sm">
              Total Tagihan: <strong className="text-[#1931C4]">{formatRupiah(payTarget.total_tagihan)}</strong>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Metode Pembayaran</label>
              <select
                value={payMetode}
                onChange={(e) => setPayMetode(e.target.value as 'Transfer' | 'Tunai')}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Transfer">Transfer Bank / QRIS</option>
                <option value="Tunai">Tunai ke Bendahara</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Unggah Bukti Transfer (JPG/PNG/PDF)</label>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setPayFile(e.target.files?.[0] || null)}
                className="w-full text-sm text-slate-600"
              />
            </div>
            <input
              type="text"
              placeholder="Catatan (misal: Transfer BCA a.n Dedi)"
              value={payCatatan}
              onChange={(e) => setPayCatatan(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button type="button" onClick={() => setPayTarget(null)} className="flex-1 rounded-xl border py-2 text-sm font-semibold">
                Batal
              </button>
              <button type="submit" className="flex-1 rounded-xl bg-[#1931C4] text-white py-2 text-sm font-bold hover:bg-[#08174A]">
                Kirim Konfirmasi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Tambah Transaksi Kas */}
      {showKasModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleAddKas} className="w-full max-w-md bg-white rounded-2xl p-6 space-y-3 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Catat Transaksi Kas RT</h3>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={kasForm.jenis}
                onChange={(e) => setKasForm({ ...kasForm, jenis: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
              >
                <option value="Keluar">Pengeluaran (Keluar)</option>
                <option value="Masuk">Pemasukan Lain (Masuk)</option>
              </select>
              <input
                type="date"
                required
                value={kasForm.tanggal}
                onChange={(e) => setKasForm({ ...kasForm, tanggal: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Kategori (misal: Kebersihan, Keamanan, Pemeliharaan)"
              value={kasForm.kategori}
              onChange={(e) => setKasForm({ ...kasForm, kategori: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <input
              type="number"
              required
              min={1000}
              placeholder="Nominal (Rp)"
              value={kasForm.nominal}
              onChange={(e) => setKasForm({ ...kasForm, nominal: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <textarea
              required
              rows={2}
              placeholder="Deskripsi keperluan transaksi..."
              value={kasForm.deskripsi}
              onChange={(e) => setKasForm({ ...kasForm, deskripsi: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Foto Nota / Kuitansi (Opsional)</label>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setNotaFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-600"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setShowKasModal(false)} className="flex-1 rounded-xl border py-2 text-sm font-semibold">
                Batal
              </button>
              <button type="submit" className="flex-1 rounded-xl bg-[#08174A] text-white py-2 text-sm font-bold hover:bg-[#1931C4]">
                Simpan Transaksi
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
