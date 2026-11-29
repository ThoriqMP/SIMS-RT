import React, { useEffect, useState } from 'react';
import { CheckCircle, Plus, Receipt, Upload, Wallet, XCircle } from 'lucide-react';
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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">Transparansi Keuangan &amp; Iuran Kas</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Pengelolaan tagihan iuran bulanan per KK serta buku kas masuk &amp; keluar yang terbuka bagi seluruh warga.
          </p>
        </div>

        {isBendahara && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl p-1">
              <input
                type="month"
                value={periodeGen}
                onChange={(e) => setPeriodeGen(e.target.value)}
                className="px-2 py-1 text-xs font-semibold focus:outline-none"
              />
              <button
                onClick={handleGenerate}
                className="rounded-lg bg-[#1931C4] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#08174A]"
              >
                Terbitkan Tagihan
              </button>
            </div>
            <button
              onClick={() => setShowKasModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#08174A] px-3.5 py-2 text-sm font-bold text-[#A6D4FF] hover:bg-[#1931C4] hover:text-white"
            >
              <Plus className="h-4 w-4" /> Catat Kas/Pengeluaran
            </button>
          </div>
        )}
      </div>

      {/* Transparency Summary Bento Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <div className="text-[11px] sm:text-xs font-semibold text-slate-500 uppercase">Pemasukan Kas</div>
          <div className="text-lg sm:text-2xl font-extrabold text-emerald-700 mt-1">{formatRupiah(summary?.totalMasuk || 0)}</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <div className="text-[11px] sm:text-xs font-semibold text-slate-500 uppercase">Pengeluaran Kas</div>
          <div className="text-lg sm:text-2xl font-extrabold text-rose-700 mt-1">{formatRupiah(summary?.totalKeluar || 0)}</div>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-2xl bg-[#08174A] text-white p-4 sm:p-5">
          <div className="text-[11px] sm:text-xs font-semibold text-[#A6D4FF] uppercase flex items-center gap-1.5">
            <Wallet className="h-4 w-4" /> Saldo Akhir Kas RT
          </div>
          <div className="text-xl sm:text-2xl font-extrabold mt-1">{formatRupiah(summary?.saldoAkhir || 0)}</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto gap-1.5 sm:gap-2 bg-white p-1.5 sm:p-2 rounded-2xl border border-slate-200 w-full sm:w-fit">
        <button
          onClick={() => setTab('tagihan')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold ${
            tab === 'tagihan' ? 'bg-[#1931C4] text-white' : 'text-[#08174A] hover:bg-[#F4F7FF]'
          }`}
        >
          Tagihan Iuran ({tagihan.length})
        </button>
        <button
          onClick={() => setTab('kas')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold ${
            tab === 'kas' ? 'bg-[#1931C4] text-white' : 'text-[#08174A] hover:bg-[#F4F7FF]'
          }`}
        >
          Buku Kas Transparan ({kasList.length})
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Memuat data keuangan...</div>
        ) : tab === 'tagihan' ? (
          <>
            {/* Mobile Bento Tagihan */}
            <div className="md:hidden p-3.5 space-y-3">
              {tagihan.map((t) => (
                <div key={t.id} className="rounded-2xl border border-slate-200 bg-[#F8FAFF] p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-block rounded-md bg-[#A6D4FF]/60 px-2 py-0.5 text-[10px] font-extrabold text-[#08174A]">
                        Periode {t.periode}
                      </span>
                      <div className="font-extrabold text-sm text-[#08174A] mt-1">{t.kepala_keluarga}</div>
                      <div className="text-xs text-slate-500">{t.alamat}</div>
                    </div>
                    <StatusBadge status={t.status} />
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-slate-200/80 p-2.5">
                    <div className="text-[11px] text-slate-500">
                      Kas {formatRupiah(t.nominal_kas)} + Sampah {formatRupiah(t.nominal_sampah)} + Keamanan{' '}
                      {formatRupiah(t.nominal_keamanan)}
                    </div>
                    <div className="text-sm font-extrabold text-[#08174A] shrink-0">
                      {formatRupiah(t.total_tagihan)}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {t.bukti_bayar_url && (
                      <a
                        href={t.bukti_bayar_url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#1931C4]"
                      >
                        Lihat Bukti
                      </a>
                    )}
                    {t.status !== 'Lunas' && t.status !== 'Menunggu Verifikasi' && (
                      <button
                        onClick={() => setPayTarget(t)}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#1931C4] px-3 py-1.5 text-xs font-bold text-white"
                      >
                        <Upload className="h-3.5 w-3.5" /> Bayar / Upload
                      </button>
                    )}
                    {isBendahara && t.status !== 'Lunas' && (
                      <>
                        <button
                          onClick={() => handleVerifyTagihan(t.id, 'lunas')}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                        >
                          <CheckCircle className="h-3.5 w-3.5" /> Lunas
                        </button>
                        {t.status === 'Menunggu Verifikasi' && (
                          <button
                            onClick={() => handleVerifyTagihan(t.id, 'tolak')}
                            className="inline-flex items-center gap-1 rounded-xl bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-700"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Tolak
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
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
