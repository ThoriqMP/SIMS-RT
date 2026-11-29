import React, { useEffect, useState } from 'react';
import { BellRing, FileDown, FileSpreadsheet, Megaphone, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, formatRupiah, getAuthFileUrl } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

type ReportTab = 'LPJ_KEUANGAN' | 'LAMPID' | 'AGENDA_SURAT' | 'PENGADUAN_INVENTARIS' | 'WA_SETTINGS';

export function LaporanPage() {
  const { user, settings, refreshProfile } = useAuth();
  const isOfficer = user && ['KETUA_RT', 'SEKRETARIS', 'BENDAHARA'].includes(user.role);
  const canViewAllReports = user && user.role !== 'WARGA';

  const now = new Date();
  const [tab, setTab] = useState<ReportTab>(canViewAllReports ? 'LAMPID' : 'LPJ_KEUANGAN');
  const [periodeMode, setPeriodeMode] = useState<'bulanan' | 'triwulan' | 'tahunan'>('bulanan');
  const [tahun, setTahun] = useState(String(now.getFullYear()));
  const [bulan, setBulan] = useState(String(now.getMonth() + 1));
  const [triwulan, setTriwulan] = useState(String(Math.ceil((now.getMonth() + 1) / 3)));

  const [preview, setPreview] = useState<any>(null);
  const [waLogs, setWaLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [settingsForm, setSettingsForm] = useState<any>(null);

  useEffect(() => {
    if (settings) setSettingsForm({ ...settings });
  }, [settings]);

  const buildQuery = () => {
    const qs = new URLSearchParams();
    qs.set('periode', periodeMode);
    qs.set('tahun', tahun);
    if (periodeMode === 'bulanan') qs.set('bulan', bulan);
    if (periodeMode === 'triwulan') qs.set('triwulan', triwulan);
    return qs.toString();
  };

  const loadPreview = async () => {
    setLoading(true);
    try {
      const q = buildQuery();
      if (tab === 'LAMPID') {
        setPreview(await apiFetch(`/laporan/lampid?${q}`));
      } else if (tab === 'LPJ_KEUANGAN') {
        setPreview(await apiFetch(`/laporan/lpj?${q}`));
      } else if (tab === 'AGENDA_SURAT') {
        setPreview(await apiFetch(`/laporan/agenda-surat?${q}`));
      } else if (tab === 'PENGADUAN_INVENTARIS') {
        setPreview(await apiFetch(`/laporan/pengaduan-inventaris?${q}`));
      } else if (tab === 'WA_SETTINGS' && isOfficer) {
        const res = await apiFetch('/laporan/notifikasi-wa');
        setWaLogs(res.items || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPreview();
  }, [tab, periodeMode, tahun, bulan, triwulan]);

  const endpointBase =
    tab === 'LAMPID'
      ? 'lampid'
      : tab === 'LPJ_KEUANGAN'
      ? 'lpj'
      : tab === 'AGENDA_SURAT'
      ? 'agenda-surat'
      : 'pengaduan-inventaris';

  const handlePublish = async () => {
    const query: Record<string, string> = { periode: periodeMode, tahun };
    if (periodeMode === 'bulanan') query.bulan = bulan;
    if (periodeMode === 'triwulan') query.triwulan = triwulan;

    await apiFetch('/laporan/publikasi', {
      method: 'POST',
      body: JSON.stringify({ jenis_laporan: tab, query }),
    });
    alert('Laporan berhasil dipublikasikan ke halaman dasbor & pengumuman warga dengan tanda tangan QR!');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/auth/settings', {
      method: 'PUT',
      body: JSON.stringify(settingsForm),
    });
    await refreshProfile();
    alert('Pengaturan RT & tarif iuran berhasil diperbarui.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Modul Pelaporan &amp; Rekapitulasi Resmi</h1>
        <p className="text-sm text-slate-500">
          Otomatisasi laporan LAMPID, LPJ Keuangan, Buku Agenda Surat, serta Rekap Aduan &amp; Inventaris dengan ekspor PDF (QR Code) &amp; Excel.
        </p>
      </div>

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-slate-200">
        {canViewAllReports && (
          <button
            onClick={() => setTab('LAMPID')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold ${
              tab === 'LAMPID' ? 'bg-[#1931C4] text-white' : 'text-[#08174A] hover:bg-[#F4F7FF]'
            }`}
          >
            LAMPID (Mutasi Warga)
          </button>
        )}
        <button
          onClick={() => setTab('LPJ_KEUANGAN')}
          className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold ${
            tab === 'LPJ_KEUANGAN' ? 'bg-[#1931C4] text-white' : 'text-[#08174A] hover:bg-[#F4F7FF]'
          }`}
        >
          LPJ Keuangan RT
        </button>
        {canViewAllReports && (
          <>
            <button
              onClick={() => setTab('AGENDA_SURAT')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold ${
                tab === 'AGENDA_SURAT' ? 'bg-[#1931C4] text-white' : 'text-[#08174A] hover:bg-[#F4F7FF]'
              }`}
            >
              Buku Agenda Surat
            </button>
            <button
              onClick={() => setTab('PENGADUAN_INVENTARIS')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold ${
                tab === 'PENGADUAN_INVENTARIS' ? 'bg-[#1931C4] text-white' : 'text-[#08174A] hover:bg-[#F4F7FF]'
              }`}
            >
              Aduan &amp; Kondisi Inventaris
            </button>
          </>
        )}
        {isOfficer && (
          <button
            onClick={() => setTab('WA_SETTINGS')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 ${
              tab === 'WA_SETTINGS' ? 'bg-[#1931C4] text-white' : 'text-[#08174A] hover:bg-[#F4F7FF]'
            }`}
          >
            <Settings className="h-4 w-4" /> Log WA &amp; Pengaturan RT
          </button>
        )}
      </div>

      {tab !== 'WA_SETTINGS' ? (
        <>
          {/* Filter Bar & Export Buttons (FR-6.5) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={periodeMode}
                onChange={(e) => setPeriodeMode(e.target.value as any)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
              >
                <option value="bulanan">Bulanan</option>
                <option value="triwulan">Triwulan</option>
                <option value="tahunan">Tahunan</option>
              </select>

              {periodeMode === 'bulanan' && (
                <select
                  value={bulan}
                  onChange={(e) => setBulan(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {[
                    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
                    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
                  ].map((m, i) => (
                    <option key={m} value={String(i + 1)}>
                      {m}
                    </option>
                  ))}
                </select>
              )}

              {periodeMode === 'triwulan' && (
                <select
                  value={triwulan}
                  onChange={(e) => setTriwulan(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="1">Triwulan I (Jan–Mar)</option>
                  <option value="2">Triwulan II (Apr–Jun)</option>
                  <option value="3">Triwulan III (Jul–Sep)</option>
                  <option value="4">Triwulan IV (Okt–Des)</option>
                </select>
              )}

              <input
                type="number"
                value={tahun}
                onChange={(e) => setTahun(e.target.value)}
                className="w-24 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <a
                href={getAuthFileUrl(`/laporan/${endpointBase}/pdf?${buildQuery()}`)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-rose-700"
              >
                <FileDown className="h-4 w-4" /> Ekspor PDF (+QR)
              </a>
              <a
                href={getAuthFileUrl(`/laporan/${endpointBase}/excel?${buildQuery()}`)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-emerald-800"
              >
                <FileSpreadsheet className="h-4 w-4" /> Ekspor Excel (.xlsx)
              </a>
              {isOfficer && (
                <button
                  onClick={handlePublish}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1931C4] px-3.5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[#08174A]"
                >
                  <Megaphone className="h-4 w-4" /> Publikasikan ke Warga
                </button>
              )}
            </div>
          </div>

          {/* Preview Body */}
          <div className="rounded-2xl bg-white border border-slate-200 p-6">
            {loading || !preview ? (
              <div className="py-10 text-center text-sm text-slate-500">Menyusun pratinjau laporan...</div>
            ) : tab === 'LAMPID' ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-slate-900">Pratinjau LAMPID — {preview.periodeLabel}</h2>
                  <span className="text-xs text-slate-500">
                    {preview.tanggalMulai} s/d {preview.tanggalSelesai}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-center">
                  <div className="rounded-xl bg-emerald-50 p-3">
                    <div className="text-xs text-emerald-700 font-semibold">Lahir (L)</div>
                    <div className="text-2xl font-extrabold text-emerald-900">{preview.summary?.lahir ?? 0}</div>
                  </div>
                  <div className="rounded-xl bg-slate-100 p-3">
                    <div className="text-xs text-slate-600 font-semibold">Mati (M)</div>
                    <div className="text-2xl font-extrabold text-slate-900">{preview.summary?.mati ?? 0}</div>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-3">
                    <div className="text-xs text-amber-700 font-semibold">Pindah (P)</div>
                    <div className="text-2xl font-extrabold text-amber-900">{preview.summary?.pindah ?? 0}</div>
                  </div>
                  <div className="rounded-xl bg-[#A6D4FF]/40 p-3">
                    <div className="text-xs text-[#1931C4] font-semibold">Datang (D)</div>
                    <div className="text-2xl font-extrabold text-[#08174A]">{preview.summary?.datang ?? 0}</div>
                  </div>
                  <div className="rounded-xl bg-[#6C8EFF]/20 p-3">
                    <div className="text-xs text-[#1931C4] font-semibold">KK Aktif</div>
                    <div className="text-2xl font-extrabold text-[#08174A]">{preview.summary?.totalKkAktif ?? 0}</div>
                  </div>
                  <div className="rounded-xl bg-[#08174A] p-3">
                    <div className="text-xs text-[#A6D4FF] font-semibold">Jiwa Aktif</div>
                    <div className="text-2xl font-extrabold text-white">{preview.summary?.totalJiwaAktif ?? 0}</div>
                  </div>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                      <tr>
                        <th className="px-4 py-2.5">Tanggal</th>
                        <th className="px-4 py-2.5">Mutasi</th>
                        <th className="px-4 py-2.5">Nama Warga</th>
                        <th className="px-4 py-2.5">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(preview.items || []).map((m: any) => (
                        <tr key={m.id}>
                          <td className="px-4 py-2.5 text-slate-600">{m.tanggal_kejadian}</td>
                          <td className="px-4 py-2.5 font-bold">{m.jenis_mutasi}</td>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">{m.nama_warga}</td>
                          <td className="px-4 py-2.5 text-slate-600">{m.keterangan}</td>
                        </tr>
                      ))}
                      {(preview.items || []).length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                            Tidak ada mutasi warga pada periode ini.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : tab === 'LPJ_KEUANGAN' ? (
              <div className="space-y-5">
                <h2 className="text-lg font-bold text-slate-900">Pratinjau LPJ Keuangan — {preview.periodeLabel}</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
                    <div className="text-xs text-slate-500">Saldo Awal</div>
                    <div className="text-lg font-extrabold text-slate-900">{formatRupiah(preview.saldoAwal)}</div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-4 border border-emerald-200">
                    <div className="text-xs text-emerald-700">Total Pemasukan</div>
                    <div className="text-lg font-extrabold text-emerald-800">{formatRupiah(preview.totalMasuk)}</div>
                  </div>
                  <div className="rounded-xl bg-rose-50 p-4 border border-rose-200">
                    <div className="text-xs text-rose-700">Total Pengeluaran</div>
                    <div className="text-lg font-extrabold text-rose-800">{formatRupiah(preview.totalKeluar)}</div>
                  </div>
                  <div className="rounded-xl bg-[#08174A] text-white p-4">
                    <div className="text-xs text-[#A6D4FF]">Saldo Akhir</div>
                    <div className="text-lg font-extrabold">{formatRupiah(preview.saldoAkhir)}</div>
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-slate-800 mb-2">
                    Daftar Tunggakan Iuran KK ({preview.tunggakan?.length || 0})
                  </h3>
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                        <tr>
                          <th className="px-4 py-2.5">Kepala Keluarga</th>
                          <th className="px-4 py-2.5">Periode</th>
                          <th className="px-4 py-2.5">Status</th>
                          <th className="px-4 py-2.5 text-right">Nominal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(preview.tunggakan || []).map((t: any) => (
                          <tr key={t.id}>
                            <td className="px-4 py-2.5 font-semibold">{t.kepala_keluarga}</td>
                            <td className="px-4 py-2.5">{t.periode}</td>
                            <td className="px-4 py-2.5">
                              <StatusBadge status={t.status} />
                            </td>
                            <td className="px-4 py-2.5 text-right font-bold">{formatRupiah(t.total_tagihan)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : tab === 'AGENDA_SURAT' ? (
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-slate-900">
                  Buku Agenda Surat Digital — {preview.periodeLabel} ({preview.items?.length || 0} Surat)
                </h2>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                      <tr>
                        <th className="px-4 py-2.5">Tanggal</th>
                        <th className="px-4 py-2.5">Arah</th>
                        <th className="px-4 py-2.5">Nomor Surat</th>
                        <th className="px-4 py-2.5">Jenis &amp; Keperluan</th>
                        <th className="px-4 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(preview.items || []).map((s: any) => (
                        <tr key={s.id}>
                          <td className="px-4 py-2.5">{s.tanggal_surat}</td>
                          <td className="px-4 py-2.5 font-semibold">{s.arah}</td>
                          <td className="px-4 py-2.5 font-mono text-xs">{s.nomor_surat || '-'}</td>
                          <td className="px-4 py-2.5">
                            <div className="font-semibold">{s.jenis_surat}</div>
                            <div className="text-xs text-slate-500">{s.keperluan}</div>
                          </td>
                          <td className="px-4 py-2.5">
                            <StatusBadge status={s.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <h2 className="text-lg font-bold text-slate-900">
                  Rekapitulasi Aduan &amp; Kondisi Inventaris — {preview.periodeLabel}
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
                  <div className="rounded-xl bg-slate-100 p-3">
                    <div className="text-xs text-slate-600">Total Aduan</div>
                    <div className="text-xl font-extrabold">{preview.pengaduanSummary?.total ?? 0}</div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-3">
                    <div className="text-xs text-emerald-700">Selesai</div>
                    <div className="text-xl font-extrabold text-emerald-900">{preview.pengaduanSummary?.selesai ?? 0}</div>
                  </div>
                  <div className="rounded-xl bg-[#A6D4FF]/40 p-3">
                    <div className="text-xs text-[#1931C4]">Diproses</div>
                    <div className="text-xl font-extrabold text-[#08174A]">{preview.pengaduanSummary?.diproses ?? 0}</div>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-3">
                    <div className="text-xs text-amber-700">Menunggu</div>
                    <div className="text-xl font-extrabold text-amber-900">{preview.pengaduanSummary?.menunggu ?? 0}</div>
                  </div>
                  <div className="rounded-xl bg-rose-50 p-3">
                    <div className="text-xs text-rose-700">Darurat</div>
                    <div className="text-xl font-extrabold text-rose-900">{preview.pengaduanSummary?.darurat ?? 0}</div>
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-slate-800 mb-2">Kondisi Aset Inventaris RT</h3>
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                        <tr>
                          <th className="px-4 py-2.5">Kode</th>
                          <th className="px-4 py-2.5">Nama Barang</th>
                          <th className="px-4 py-2.5">Stok</th>
                          <th className="px-4 py-2.5">Kondisi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(preview.inventarisItems || []).map((inv: any) => (
                          <tr key={inv.id}>
                            <td className="px-4 py-2.5 font-mono text-xs">{inv.kode_aset}</td>
                            <td className="px-4 py-2.5 font-semibold">{inv.nama_barang}</td>
                            <td className="px-4 py-2.5">
                              {inv.stok_tersedia}/{inv.jumlah_total}
                            </td>
                            <td className="px-4 py-2.5">
                              <StatusBadge status={inv.kondisi} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* WhatsApp Gateway Log */}
          <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <BellRing className="h-5 w-5 text-[#1931C4]" />
              <h2 className="font-bold text-[#08174A]">Log Notifikasi WhatsApp Gateway</h2>
            </div>
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {waLogs.map((log) => (
                <div key={log.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
                  <div className="flex justify-between font-bold text-slate-800">
                    <span>
                      {log.nama_penerima} ({log.tujuan_wa})
                    </span>
                    <span className="text-emerald-700">{log.status}</span>
                  </div>
                  <div className="text-slate-600">{log.pesan}</div>
                  <div className="text-[11px] text-slate-400">
                    {log.tipe_pesan} • {log.created_at}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* RT Settings */}
          {settingsForm && (
            <form onSubmit={handleSaveSettings} className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-6 space-y-3">
              <h2 className="font-bold text-slate-900">Pengaturan Identitas RT &amp; Tarif Iuran</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Nama RT</label>
                  <input
                    type="text"
                    value={settingsForm.nama_rt}
                    onChange={(e) => setSettingsForm({ ...settingsForm, nama_rt: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Kelurahan</label>
                  <input
                    type="text"
                    value={settingsForm.kelurahan}
                    onChange={(e) => setSettingsForm({ ...settingsForm, kelurahan: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Nama Ketua RT</label>
                  <input
                    type="text"
                    value={settingsForm.ketua_nama}
                    onChange={(e) => setSettingsForm({ ...settingsForm, ketua_nama: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Sekretaris RT</label>
                  <input
                    type="text"
                    value={settingsForm.sekretaris_nama}
                    onChange={(e) => setSettingsForm({ ...settingsForm, sekretaris_nama: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Bendahara RT</label>
                  <input
                    type="text"
                    value={settingsForm.bendahara_nama}
                    onChange={(e) => setSettingsForm({ ...settingsForm, bendahara_nama: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Iuran Kas RT (Rp)</label>
                  <input
                    type="number"
                    value={settingsForm.iuran_kas_rt}
                    onChange={(e) => setSettingsForm({ ...settingsForm, iuran_kas_rt: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Iuran Sampah (Rp)</label>
                  <input
                    type="number"
                    value={settingsForm.iuran_sampah}
                    onChange={(e) => setSettingsForm({ ...settingsForm, iuran_sampah: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Iuran Keamanan (Rp)</label>
                  <input
                    type="number"
                    value={settingsForm.iuran_keamanan}
                    onChange={(e) => setSettingsForm({ ...settingsForm, iuran_keamanan: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Webhook URL WhatsApp Gateway (Opsional)</label>
                <input
                  type="url"
                  placeholder="https://api.wagateway.anda/send"
                  value={settingsForm.wa_webhook_url || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, wa_webhook_url: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button type="submit" className="w-full rounded-xl bg-[#1931C4] py-2.5 text-sm font-bold text-white hover:bg-[#08174A]">
                Simpan Pengaturan
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
