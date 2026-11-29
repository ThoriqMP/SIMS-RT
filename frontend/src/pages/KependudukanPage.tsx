import React, { useEffect, useState } from 'react';
import { Plus, Search, UserPlus, Users, Repeat } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

export function KependudukanPage() {
  const { user } = useAuth();
  const isOfficer = user && ['SEKRETARIS', 'KETUA_RT'].includes(user.role);
  const canViewMutasi = user && ['SEKRETARIS', 'KETUA_RT', 'BENDAHARA', 'RW'].includes(user.role);

  const [tab, setTab] = useState<'warga' | 'kk' | 'mutasi'>('warga');
  const [wargaList, setWargaList] = useState<any[]>([]);
  const [kkList, setKkList] = useState<any[]>([]);
  const [mutasiList, setMutasiList] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [filterEkonomi, setFilterEkonomi] = useState('');
  const [filterHunian, setFilterHunian] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal states
  const [showAddKk, setShowAddKk] = useState(false);
  const [showAddWarga, setShowAddWarga] = useState(false);
  const [showAddMutasi, setShowAddMutasi] = useState(false);

  const [kkForm, setKkForm] = useState({
    no_kk: '',
    kepala_keluarga: '',
    alamat: '',
    status_hunian: 'Tetap',
    status_ekonomi: 'Mampu',
  });
  const [wargaForm, setWargaForm] = useState({
    kk_id: '',
    nik: '',
    nama_lengkap: '',
    jenis_kelamin: 'L',
    tempat_lahir: 'Bandung',
    tanggal_lahir: '1990-01-01',
    agama: 'Islam',
    pekerjaan: 'Karyawan Swasta',
    hubungan_keluarga: 'Anggota Keluarga',
    no_wa: '',
  });
  const [mutasiForm, setMutasiForm] = useState({
    warga_id: '',
    kk_id: '',
    nama_warga: '',
    nik_warga: '',
    jenis_kelamin: 'L',
    jenis_mutasi: 'Datang',
    tanggal_kejadian: new Date().toISOString().slice(0, 10),
    keterangan: '',
    dokumen_pendukung: '',
    tambah_ke_warga: true,
  });

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (filterEkonomi) qs.set('status_ekonomi', filterEkonomi);
      if (filterHunian) qs.set('status_hunian', filterHunian);

      const reqs: Promise<any>[] = [
        apiFetch(`/kependudukan/warga?${qs.toString()}`),
        apiFetch(`/kependudukan/kk?${qs.toString()}`),
      ];
      if (canViewMutasi) {
        reqs.push(apiFetch('/kependudukan/mutasi'));
      }

      const [wRes, kRes, mRes] = await Promise.all(reqs);
      setWargaList(wRes.items || []);
      setKkList(kRes.items || []);
      if (mRes) setMutasiList(mRes.items || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filterEkonomi, filterHunian]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadData();
  };

  const handleCreateKk = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/kependudukan/kk', { method: 'POST', body: JSON.stringify(kkForm) });
      setShowAddKk(false);
      setKkForm({ no_kk: '', kepala_keluarga: '', alamat: '', status_hunian: 'Tetap', status_ekonomi: 'Mampu' });
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleCreateWarga = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/kependudukan/warga', { method: 'POST', body: JSON.stringify(wargaForm) });
      setShowAddWarga(false);
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleCreateMutasi = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/kependudukan/mutasi', { method: 'POST', body: JSON.stringify(mutasiForm) });
      setShowAddMutasi(false);
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const toggleEkonomi = async (kk: any) => {
    const next = kk.status_ekonomi === 'Mampu' ? 'Pra-Sejahtera' : 'Mampu';
    await apiFetch(`/kependudukan/kk/${kk.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status_ekonomi: next }),
    });
    loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">Manajemen Kependudukan</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {user?.role === 'WARGA'
              ? 'Data Kartu Keluarga dan anggota keluarga Anda (NIK warga lain disamarkan demi privasi).'
              : 'Basis data terpusat Kartu Keluarga, Warga, penyaringan Bansos, dan Mutasi Warga.'}
          </p>
        </div>

        {isOfficer && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setShowAddKk(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-4 w-4" /> Tambah KK
            </button>
            <button
              onClick={() => {
                if (kkList.length > 0 && !wargaForm.kk_id) {
                  setWargaForm((f) => ({ ...f, kk_id: String(kkList[0].id) }));
                }
                setShowAddWarga(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1931C4] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#08174A]"
            >
              <UserPlus className="h-4 w-4" /> Tambah Warga
            </button>
            <button
              onClick={() => {
                if (kkList.length > 0 && !mutasiForm.kk_id) {
                  setMutasiForm((f) => ({ ...f, kk_id: String(kkList[0].id) }));
                }
                setShowAddMutasi(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#08174A] px-3.5 py-2 text-sm font-semibold text-[#A6D4FF] hover:bg-[#1931C4] hover:text-white"
            >
              <Repeat className="h-4 w-4" /> Catat Mutasi
            </button>
          </div>
        )}
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-3 sm:p-4 rounded-2xl border border-slate-200">
        <div className="flex overflow-x-auto gap-1.5 sm:gap-2 pb-1 sm:pb-0">
          <button
            onClick={() => setTab('warga')}
            className={`px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 ${
              tab === 'warga' ? 'bg-[#1931C4] text-white' : 'bg-[#F4F7FF] text-[#08174A] hover:bg-[#A6D4FF]/40'
            }`}
          >
            Daftar Warga ({wargaList.length})
          </button>
          <button
            onClick={() => setTab('kk')}
            className={`px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 ${
              tab === 'kk' ? 'bg-[#1931C4] text-white' : 'bg-[#F4F7FF] text-[#08174A] hover:bg-[#A6D4FF]/40'
            }`}
          >
            Kartu Keluarga ({kkList.length})
          </button>
          {canViewMutasi && (
            <button
              onClick={() => setTab('mutasi')}
              className={`px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 ${
                tab === 'mutasi' ? 'bg-[#1931C4] text-white' : 'bg-[#F4F7FF] text-[#08174A] hover:bg-[#A6D4FF]/40'
              }`}
            >
              Mutasi Warga ({mutasiList.length})
            </button>
          )}
        </div>

        {user?.role !== 'WARGA' && tab !== 'mutasi' && (
          <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-2">
            <select
              value={filterHunian}
              onChange={(e) => setFilterHunian(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value="">Semua Hunian</option>
              <option value="Tetap">Tetap</option>
              <option value="Kontrak">Kontrak</option>
              <option value="Kost">Kost</option>
            </select>
            <select
              value={filterEkonomi}
              onChange={(e) => setFilterEkonomi(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value="">Semua Ekonomi</option>
              <option value="Pra-Sejahtera">Pra-Sejahtera (Bansos)</option>
              <option value="Mampu">Mampu</option>
            </select>
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari nama / NIK / alamat..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="rounded-xl border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:border-[#1931C4] focus:outline-none"
              />
            </div>
            <button type="submit" className="rounded-xl bg-[#08174A] px-3.5 py-2 text-xs font-bold text-white">
              Cari
            </button>
          </form>
        )}
      </div>

      {error && <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700">{error}</div>}

      {/* Content: Mobile Bento + Desktop Table */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="py-12 text-center text-slate-500 text-sm">Memuat data kependudukan...</div>
        ) : tab === 'warga' ? (
          <>
            <div className="md:hidden p-3.5 space-y-3">
              {wargaList.map((w) => (
                <div key={w.id} className="rounded-2xl border border-slate-200 bg-[#F8FAFF] p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-[#08174A]">{w.nama_lengkap}</div>
                      <div className="text-xs text-slate-500">{w.pekerjaan} • {w.hubungan_keluarga}</div>
                    </div>
                    <StatusBadge status={w.status_hidup} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-white border border-slate-200/80 p-2.5 text-xs">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-400">NIK</div>
                      <div className="font-mono text-slate-700 truncate">{w.nik}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-400">Gender &amp; Usia</div>
                      <div className="font-semibold text-slate-700">{w.jenis_kelamin} • {w.umur} th</div>
                    </div>
                    <div className="col-span-2">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Alamat</div>
                      <div className="text-slate-700">{w.alamat}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={w.status_hunian} />
                    <StatusBadge status={w.status_ekonomi} />
                  </div>
                </div>
              ))}
              {wargaList.length === 0 && (
                <div className="py-8 text-center text-sm text-slate-500">Tidak ada data warga yang cocok.</div>
              )}
            </div>
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-5 py-3">Nama Lengkap</th>
                  <th className="px-5 py-3">NIK</th>
                  <th className="px-5 py-3">L/P • Usia</th>
                  <th className="px-5 py-3">Hubungan</th>
                  <th className="px-5 py-3">Alamat &amp; Hunian</th>
                  <th className="px-5 py-3">Ekonomi</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {wargaList.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-900">{w.nama_lengkap}</div>
                      <div className="text-xs text-slate-500">{w.pekerjaan}</div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-700">{w.nik}</td>
                    <td className="px-5 py-3.5 text-slate-700">
                      {w.jenis_kelamin} • {w.umur} th
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{w.hubungan_keluarga}</td>
                    <td className="px-5 py-3.5">
                      <div className="text-slate-700">{w.alamat}</div>
                      <div className="mt-0.5">
                        <StatusBadge status={w.status_hunian} />
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={w.status_ekonomi} />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={w.status_hidup} />
                    </td>
                  </tr>
                ))}
                {wargaList.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-slate-500">
                      Tidak ada data warga yang cocok.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            </div>
          </>
        ) : tab === 'kk' ? (
          <>
            <div className="md:hidden p-3.5 space-y-3">
              {kkList.map((k) => (
                <div key={k.id} className="rounded-2xl border border-slate-200 bg-[#F8FAFF] p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-[#08174A]">{k.kepala_keluarga}</div>
                      <div className="font-mono text-xs text-slate-500 mt-0.5">KK: {k.no_kk}</div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-xs font-bold text-[#1931C4] shrink-0">
                      <Users className="h-3 w-3" /> {k.jumlah_anggota} jiwa
                    </span>
                  </div>
                  <div className="rounded-xl bg-white border border-slate-200/80 p-2.5 text-xs text-slate-600">
                    {k.alamat}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={k.status_hunian} />
                      <StatusBadge status={k.status_ekonomi} />
                    </div>
                    {isOfficer && (
                      <button
                        onClick={() => toggleEkonomi(k)}
                        className="rounded-lg bg-white border border-[#1931C4]/30 px-2.5 py-1 text-xs font-bold text-[#1931C4]"
                      >
                        Ubah Ekonomi
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-5 py-3">No. KK</th>
                  <th className="px-5 py-3">Kepala Keluarga</th>
                  <th className="px-5 py-3">Alamat</th>
                  <th className="px-5 py-3">Anggota</th>
                  <th className="px-5 py-3">Hunian</th>
                  <th className="px-5 py-3">Ekonomi (Bansos)</th>
                  {isOfficer && <th className="px-5 py-3">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {kkList.map((k) => (
                  <tr key={k.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-700">{k.no_kk}</td>
                    <td className="px-5 py-3.5 font-bold text-slate-900">{k.kepala_keluarga}</td>
                    <td className="px-5 py-3.5 text-slate-600">{k.alamat}</td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                        <Users className="h-3.5 w-3.5 text-[#1931C4]" /> {k.jumlah_anggota} jiwa
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={k.status_hunian} />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={k.status_ekonomi} />
                    </td>
                    {isOfficer && (
                      <td className="px-5 py-3.5">
                        <button
                          onClick={() => toggleEkonomi(k)}
                          className="text-xs font-semibold text-[#1931C4] hover:underline"
                        >
                          Ubah Status Ekonomi
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </>
        ) : (
          <>
            <div className="md:hidden p-3.5 space-y-3">
              {mutasiList.map((m) => (
                <div key={m.id} className="rounded-2xl border border-slate-200 bg-[#F8FAFF] p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-sm text-[#08174A]">{m.nama_warga}</div>
                      <div className="font-mono text-xs text-slate-500">{m.nik_warga || '-'}</div>
                    </div>
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold shrink-0 ${
                        m.jenis_mutasi === 'Lahir' || m.jenis_mutasi === 'Datang'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {m.jenis_mutasi}
                    </span>
                  </div>
                  <div className="rounded-xl bg-white border border-slate-200/80 p-2.5 text-xs text-slate-700 space-y-1">
                    <div>{m.keterangan}</div>
                    {m.dokumen_pendukung && (
                      <div className="text-[11px] text-slate-500">Dokumen: {m.dokumen_pendukung}</div>
                    )}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-400">{m.tanggal_kejadian}</div>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-5 py-3">Jenis Mutasi</th>
                  <th className="px-5 py-3">Nama Warga</th>
                  <th className="px-5 py-3">NIK</th>
                  <th className="px-5 py-3">Keterangan &amp; Dokumen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mutasiList.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5 text-slate-600">{m.tanggal_kejadian}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          m.jenis_mutasi === 'Lahir' || m.jenis_mutasi === 'Datang'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {m.jenis_mutasi}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-bold text-slate-900">{m.nama_warga}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600">{m.nik_warga || '-'}</td>
                    <td className="px-5 py-3.5">
                      <div className="text-slate-700">{m.keterangan}</div>
                      {m.dokumen_pendukung && (
                        <div className="text-xs text-slate-500 mt-0.5">Dokumen: {m.dokumen_pendukung}</div>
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

      {/* Modal Tambah KK */}
      {showAddKk && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleCreateKk} className="w-full max-w-md bg-white rounded-2xl p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Tambah Kartu Keluarga Baru</h3>
            <input
              type="text"
              required
              placeholder="Nomor KK (16 digit)"
              value={kkForm.no_kk}
              onChange={(e) => setKkForm({ ...kkForm, no_kk: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Nama Kepala Keluarga"
              value={kkForm.kepala_keluarga}
              onChange={(e) => setKkForm({ ...kkForm, kepala_keluarga: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Alamat Lengkap"
              value={kkForm.alamat}
              onChange={(e) => setKkForm({ ...kkForm, alamat: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={kkForm.status_hunian}
                onChange={(e) => setKkForm({ ...kkForm, status_hunian: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Tetap">Tetap</option>
                <option value="Kontrak">Kontrak</option>
                <option value="Kost">Kost</option>
              </select>
              <select
                value={kkForm.status_ekonomi}
                onChange={(e) => setKkForm({ ...kkForm, status_ekonomi: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Mampu">Mampu</option>
                <option value="Pra-Sejahtera">Pra-Sejahtera</option>
              </select>
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setShowAddKk(false)} className="flex-1 rounded-xl border py-2 text-sm font-semibold">
                Batal
              </button>
              <button type="submit" className="flex-1 rounded-xl bg-[#1931C4] text-white py-2 text-sm font-bold hover:bg-[#08174A]">
                Simpan KK
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Tambah Warga */}
      {showAddWarga && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleCreateWarga} className="w-full max-w-lg bg-white rounded-2xl p-6 space-y-3 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-900">Tambah Anggota Warga</h3>
            <select
              required
              value={wargaForm.kk_id}
              onChange={(e) => setWargaForm({ ...wargaForm, kk_id: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Pilih Kartu Keluarga</option>
              {kkList.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.kepala_keluarga} — {k.no_kk}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="NIK (16 digit)"
                value={wargaForm.nik}
                onChange={(e) => setWargaForm({ ...wargaForm, nik: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Nama Lengkap"
                value={wargaForm.nama_lengkap}
                onChange={(e) => setWargaForm({ ...wargaForm, nama_lengkap: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={wargaForm.jenis_kelamin}
                onChange={(e) => setWargaForm({ ...wargaForm, jenis_kelamin: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
              <input
                type="text"
                required
                placeholder="Tempat Lahir"
                value={wargaForm.tempat_lahir}
                onChange={(e) => setWargaForm({ ...wargaForm, tempat_lahir: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="date"
                required
                value={wargaForm.tanggal_lahir}
                onChange={(e) => setWargaForm({ ...wargaForm, tanggal_lahir: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Hubungan Keluarga"
                value={wargaForm.hubungan_keluarga}
                onChange={(e) => setWargaForm({ ...wargaForm, hubungan_keluarga: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Pekerjaan"
                value={wargaForm.pekerjaan}
                onChange={(e) => setWargaForm({ ...wargaForm, pekerjaan: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <input
              type="text"
              placeholder="No. WhatsApp (opsional)"
              value={wargaForm.no_wa}
              onChange={(e) => setWargaForm({ ...wargaForm, no_wa: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setShowAddWarga(false)} className="flex-1 rounded-xl border py-2 text-sm font-semibold">
                Batal
              </button>
              <button type="submit" className="flex-1 rounded-xl bg-[#1931C4] text-white py-2 text-sm font-bold hover:bg-[#08174A]">
                Simpan Warga
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Catat Mutasi */}
      {showAddMutasi && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleCreateMutasi} className="w-full max-w-lg bg-white rounded-2xl p-6 space-y-3 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Catat Mutasi Warga (LAMPID)</h3>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={mutasiForm.jenis_mutasi}
                onChange={(e) => setMutasiForm({ ...mutasiForm, jenis_mutasi: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
              >
                <option value="Lahir">Lahir (L)</option>
                <option value="Mati">Mati (M)</option>
                <option value="Pindah">Pindah Keluar (P)</option>
                <option value="Datang">Datang / Pendatang Baru (D)</option>
              </select>
              <input
                type="date"
                required
                value={mutasiForm.tanggal_kejadian}
                onChange={(e) => setMutasiForm({ ...mutasiForm, tanggal_kejadian: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            {['Mati', 'Pindah'].includes(mutasiForm.jenis_mutasi) ? (
              <select
                required
                value={mutasiForm.warga_id}
                onChange={(e) => setMutasiForm({ ...mutasiForm, warga_id: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Pilih Warga Terdaftar</option>
                {wargaList
                  .filter((w) => w.status_hidup === 'Hidup')
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.nama_lengkap} ({w.nik})
                    </option>
                  ))}
              </select>
            ) : (
              <>
                <select
                  value={mutasiForm.kk_id}
                  onChange={(e) => setMutasiForm({ ...mutasiForm, kk_id: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Pilih KK Terkait</option>
                  {kkList.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.kepala_keluarga} — {k.alamat}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Nama Lengkap"
                    value={mutasiForm.nama_warga}
                    onChange={(e) => setMutasiForm({ ...mutasiForm, nama_warga: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="NIK (16 digit)"
                    value={mutasiForm.nik_warga}
                    onChange={(e) => setMutasiForm({ ...mutasiForm, nik_warga: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </>
            )}

            <input
              type="text"
              placeholder="Dokumen Pendukung (Akta / Surat Pindah / dll.)"
              value={mutasiForm.dokumen_pendukung}
              onChange={(e) => setMutasiForm({ ...mutasiForm, dokumen_pendukung: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              required
              placeholder="Keterangan mutasi..."
              value={mutasiForm.keterangan}
              onChange={(e) => setMutasiForm({ ...mutasiForm, keterangan: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />

            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setShowAddMutasi(false)} className="flex-1 rounded-xl border py-2 text-sm font-semibold">
                Batal
              </button>
              <button type="submit" className="flex-1 rounded-xl bg-[#08174A] text-white py-2 text-sm font-bold hover:bg-[#1931C4]">
                Catat Mutasi
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
