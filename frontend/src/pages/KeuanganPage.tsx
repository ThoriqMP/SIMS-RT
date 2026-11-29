import React, { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CheckCircle, ChevronDown, ChevronUp, Plus, Receipt, Upload, Wallet, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, formatRupiah } from '../lib/api';
import { compressImageToTarget } from '../lib/imageCompress';
import { StatusBadge } from '../components/StatusBadge';

export function KeuanganPage() {
  const { user } = useAuth();
  const isBendahara = user && ['BENDAHARA', 'KETUA_RT'].includes(user.role);

  const [tab, setTab] = useState<'tagihan' | 'kas'>('tagihan');
  const [summary, setSummary] = useState<any>(null);
  const [tagihan, setTagihan] = useState<any[]>([]);
  const [kasList, setKasList] = useState<any[]>([]);
  const [periodeGen, setPeriodeGen] = useState(new Date().toISOString().slice(0, 7));
  const [expandedTagihanId, setExpandedTagihanId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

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

  const loadData = async () => {
    setLoading(true);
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
          Transparansi Keuangan &amp; Iuran Kas
        </h1>
        <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
          Pengelolaan tagihan iuran bulanan per KK serta buku kas masuk &amp; keluar yang terbuka bagi seluruh warga.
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
          className={`h-9 px-4 rounded-xl text-xs font-semibold transition ${
            tab === 'tagihan' ? 'bg-blue-800 text-white' : 'text-slate-700 hover:bg-slate-50'
          }`}
        >
          Tagihan Iuran ({tagihan.length})
        </button>
        <button
          onClick={() => setTab('kas')}
          className={`h-9 px-4 rounded-xl text-xs font-semibold transition ${
            tab === 'kas' ? 'bg-blue-800 text-white' : 'text-slate-700 hover:bg-slate-50'
          }`}
        >
          Buku Kas ({kasList.length})
        </button>
      </div>

      <div className="space-y-2.5 md:rounded-2xl md:bg-white md:border md:border-slate-200/80 md:shadow-xs md:overflow-hidden">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500">Memuat data keuangan...</div>
        ) : tab === 'tagihan' ? (
          <>
            {/* Mobile Compact Tagihan Cards */}
            <div className="md:hidden space-y-2.5">
              {tagihan.map((t) => {
                const isExpanded = expandedTagihanId === t.id;
                return (
                  <div key={t.id} className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">{t.kepala_keluarga}</div>
                        <div className="text-xs text-slate-500 truncate tabular-nums">
                          {t.alamat} • {t.periode}
                        </div>
                      </div>
                      <StatusBadge status={t.status} />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatRupiah(t.total_tagihan)}
                      </div>
                      <button
                        type="button"
                        onClick={() => setExpandedTagihanId(isExpanded ? null : t.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700"
                      >
                        <span>Detail Rincian</span>
                        {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-50 border border-slate-200/60 p-2.5 text-center text-xs tabular-nums">
                        <div>
                          <div className="text-[11px] text-slate-500">Kas RT</div>
                          <div className="font-semibold text-slate-900">{formatRupiah(t.nominal_kas)}</div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">Sampah</div>
                          <div className="font-semibold text-slate-900">{formatRupiah(t.nominal_sampah)}</div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">Keamanan</div>
                          <div className="font-semibold text-slate-900">{formatRupiah(t.nominal_keamanan)}</div>
                        </div>
                      </div>
                    )}

                    {(t.bukti_bayar_url ||
                      (t.status !== 'Lunas' && t.status !== 'Menunggu Verifikasi') ||
                      (isBendahara && t.status !== 'Lunas')) && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {t.bukti_bayar_url && (
                          <a
                            href={t.bukti_bayar_url}
                            target="_blank"
                            rel="noreferrer"
                            className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-blue-700 inline-flex items-center"
                          >
                            Lihat Bukti
                          </a>
                        )}
                        {t.status !== 'Lunas' && t.status !== 'Menunggu Verifikasi' && (
                          <button
                            onClick={() => setPayTarget(t)}
                            className="flex-1 h-9 px-3 rounded-xl bg-blue-800 hover:bg-blue-900 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5"
                          >
                            <Upload className="h-3.5 w-3.5" /> Bayar / Upload
                          </button>
                        )}
                        {isBendahara && t.status !== 'Lunas' && (
                          <>
                            <button
                              onClick={() => handleVerifyTagihan(t.id, 'lunas')}
                              className="h-9 px-3 rounded-xl bg-emerald-600 text-xs font-semibold text-white inline-flex items-center gap-1"
                            >
                              <CheckCircle className="h-3.5 w-3.5" /> Lunas
                            </button>
                            {t.status === 'Menunggu Verifikasi' && (
                              <button
                                onClick={() => handleVerifyTagihan(t.id, 'tolak')}
                                className="h-9 px-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 inline-flex items-center gap-1"
                              >
                                <XCircle className="h-3.5 w-3.5" /> Tolak
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    )}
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
            {/* Mobile Bento Buku Kas */}
            <div className="md:hidden p-3.5 space-y-2.5">
              {kasList.map((k) => (
                <div key={k.id} className="rounded-2xl border border-slate-200 bg-[#F8FAFF] p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          k.jenis === 'Masuk' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {k.jenis} • {k.kategori}
                      </span>
                      <div className="font-semibold text-sm text-[#08174A] mt-1">{k.deskripsi}</div>
                    </div>
                    <div
                      className={`text-sm font-extrabold shrink-0 ${
                        k.jenis === 'Masuk' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {k.jenis === 'Masuk' ? '+' : '-'} {formatRupiah(k.nominal)}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1.5 border-t border-slate-200/70">
                    <span>{k.tanggal}</span>
                    {k.nota_url ? (
                      <a
                        href={k.nota_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#1931C4]"
                      >
                        <Receipt className="h-3.5 w-3.5" /> Lihat Nota
                      </a>
                    ) : (
                      <span>Tanpa nota</span>
                    )}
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
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          k.jenis === 'Masuk' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {k.jenis}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-800">{k.kategori}</td>
                    <td className="px-5 py-3.5 text-slate-700">{k.deskripsi}</td>
                    <td
                      className={`px-5 py-3.5 text-right font-bold ${
                        k.jenis === 'Masuk' ? 'text-emerald-700' : 'text-rose-700'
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
