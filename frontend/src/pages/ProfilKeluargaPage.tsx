import React, { useEffect, useState } from 'react';
import { CheckCircle2, Home, Lock, Pencil, UserPlus, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import { SubPageHeader } from '../components/ProfilHeader';

export function ProfilKeluargaPage() {
  const { user, kk, refreshProfile } = useAuth();
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Edit KK Modal
  const [editingKk, setEditingKk] = useState(false);
  const [kkForm, setKkForm] = useState({
    kepala_keluarga: '',
    alamat: '',
    status_hunian: 'Tetap',
  });

  // Add / Edit Member Modal
  const [memberModalMode, setMemberModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingMemberId, setEditingMemberId] = useState<number | null>(null);
  const [memberForm, setMemberForm] = useState({
    nik: '',
    nama_lengkap: '',
    jenis_kelamin: 'L',
    tempat_lahir: '',
    tanggal_lahir: '1990-01-01',
    agama: 'Islam',
    pekerjaan: '',
    hubungan_keluarga: 'Anggota Keluarga',
    no_wa: '',
  });
  const [saving, setSaving] = useState(false);

  const loadMembers = async () => {
    if (!user?.kk_id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ items: any[] }>('/kependudukan/warga');
      setMembers((res.items || []).filter((w) => w.kk_id === user.kk_id));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMembers();
  }, [user?.kk_id]);

  const openEditKk = () => {
    if (!kk) return;
    setError('');
    setSuccess('');
    setKkForm({
      kepala_keluarga: kk.kepala_keluarga || '',
      alamat: kk.alamat || '',
      status_hunian: kk.status_hunian || 'Tetap',
    });
    setEditingKk(true);
  };

  const handleSaveKk = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await apiFetch<{ message?: string }>('/auth/keluarga', {
        method: 'PUT',
        body: JSON.stringify(kkForm),
      });
      await refreshProfile();
      setEditingKk(false);
      setSuccess(res.message || 'Data Kartu Keluarga diperbarui.');
    } catch (err: any) {
      setError(err.message || 'Gagal memperbarui Kartu Keluarga.');
    } finally {
      setSaving(false);
    }
  };

  const openAddMember = () => {
    setError('');
    setSuccess('');
    setEditingMemberId(null);
    setMemberForm({
      nik: '',
      nama_lengkap: '',
      jenis_kelamin: 'L',
      tempat_lahir: 'Bekasi',
      tanggal_lahir: '1995-01-01',
      agama: 'Islam',
      pekerjaan: 'Karyawan Swasta',
      hubungan_keluarga: 'Anggota Keluarga',
      no_wa: '',
    });
    setMemberModalMode('add');
  };

  const openEditMember = (m: any) => {
    setError('');
    setSuccess('');
    setEditingMemberId(m.id);
    setMemberForm({
      nik: m.nik || '',
      nama_lengkap: m.nama_lengkap || '',
      jenis_kelamin: m.jenis_kelamin || 'L',
      tempat_lahir: m.tempat_lahir || '',
      tanggal_lahir: m.tanggal_lahir || '1990-01-01',
      agama: m.agama || 'Islam',
      pekerjaan: m.pekerjaan || '',
      hubungan_keluarga: m.hubungan_keluarga || 'Anggota Keluarga',
      no_wa: m.no_wa || '',
    });
    setMemberModalMode('edit');
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (memberModalMode === 'add') {
        const res = await apiFetch<{ message?: string }>('/auth/keluarga/anggota', {
          method: 'POST',
          body: JSON.stringify(memberForm),
        });
        setSuccess(res.message || 'Anggota keluarga ditambahkan.');
      } else if (memberModalMode === 'edit' && editingMemberId) {
        const res = await apiFetch<{ message?: string }>(`/auth/keluarga/anggota/${editingMemberId}`, {
          method: 'PUT',
          body: JSON.stringify(memberForm),
        });
        await refreshProfile();
        setSuccess(res.message || 'Data anggota keluarga diperbarui.');
      }
      setMemberModalMode(null);
      await loadMembers();
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan data anggota keluarga.');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-[#08174A] focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none';
  const labelCls = 'block text-xs font-semibold text-slate-600 mb-1.5';

  return (
    <div className="max-w-2xl mx-auto bg-white min-h-screen md:min-h-0 md:rounded-3xl md:border md:border-slate-200 md:shadow-xs">
      <SubPageHeader title="Data Kependudukan & Anggota KK" />

      <div className="p-4 sm:p-6 space-y-5">
        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs sm:text-sm text-rose-700 font-medium">
            {error}
          </div>
        )}
        {success && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-800 font-medium flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{success}</span>
          </div>
        )}

        {/* Ringkasan Kartu Keluarga */}
        <div className="rounded-2xl bg-[#08174A] text-white p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#A6D4FF]">
              <Home className="h-3.5 w-3.5" /> Kartu Keluarga Tertaut
            </span>
            <div className="flex items-center gap-2">
              {kk && <StatusBadge status={kk.status_hunian} />}
              {kk && (
                <button
                  type="button"
                  onClick={openEditKk}
                  className="inline-flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 px-2.5 py-1 text-[11px] font-bold text-white transition"
                >
                  <Pencil className="h-3 w-3" /> Ubah KK
                </button>
              )}
            </div>
          </div>
          {kk ? (
            <div className="space-y-1">
              <div className="text-base sm:text-lg font-extrabold">{kk.kepala_keluarga}</div>
              <div className="font-mono text-xs text-[#A6D4FF]">No. KK: {kk.no_kk}</div>
              <div className="text-xs text-slate-300 pt-1">
                {kk.alamat} • RT {kk.rt} / RW {kk.rw} • Status Ekonomi: {kk.status_ekonomi}
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-300 leading-relaxed">
              Akun Anda belum ditautkan ke data Kartu Keluarga. Silakan hubungi Ketua RT atau Sekretaris RT untuk
              menautkan akun Anda.
            </div>
          )}
        </div>

        {/* Daftar Anggota Keluarga */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" /> Anggota Keluarga ({members.length})
            </h2>
            {kk && (
              <button
                type="button"
                onClick={openAddMember}
                className="inline-flex items-center gap-1 rounded-full bg-[#EFF5FF] border border-[#A6D4FF] px-3 py-1 text-xs font-bold text-[#1931C4] hover:bg-[#A6D4FF]/50 transition"
              >
                <UserPlus className="h-3.5 w-3.5" /> Tambah Anggota
              </button>
            )}
          </div>

          {loading ? (
            <div className="py-8 text-center text-sm text-slate-500">Memuat data anggota keluarga...</div>
          ) : members.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFF] p-6 text-center text-xs sm:text-sm text-slate-500">
              Belum ada data anggota keluarga yang tertaut ke akun Anda.
            </div>
          ) : (
            <div className="space-y-3">
              {members.map((m) => (
                <div key={m.id} className="rounded-2xl border border-slate-200 bg-[#F8FAFF] p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-[#08174A]">{m.nama_lengkap}</div>
                      <div className="text-xs text-slate-500">
                        {m.hubungan_keluarga} • {m.pekerjaan}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusBadge status={m.status_hidup} />
                      <button
                        type="button"
                        onClick={() => openEditMember(m)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2 py-1 text-[11px] font-bold text-[#1931C4] hover:bg-slate-50"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-white border border-slate-200/80 p-2.5 text-xs">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-400">NIK</div>
                      <div className="font-mono text-slate-700 truncate">{m.nik}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-400">Gender &amp; Usia</div>
                      <div className="font-semibold text-slate-700">
                        {m.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan'} • {m.umur} th
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal Edit KK */}
      {editingKk && (
        <div
          className="fixed inset-0 z-50 bg-[#08174A]/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditingKk(false)}
        >
          <form
            onSubmit={handleSaveKk}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#08174A]">Ubah Data Kartu Keluarga</h3>
              <button
                type="button"
                onClick={() => setEditingKk(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className={labelCls}>Nomor KK</label>
              <div className="relative">
                <input
                  type="text"
                  disabled
                  readOnly
                  value={kk?.no_kk || ''}
                  className="w-full h-11 pl-3.5 pr-10 rounded-xl border border-slate-200 bg-slate-100 text-sm font-mono text-slate-500"
                />
                <Lock className="h-4 w-4 text-slate-400 absolute right-3.5 top-3.5" />
              </div>
            </div>

            <div>
              <label className={labelCls}>Nama Kepala Keluarga *</label>
              <input
                type="text"
                required
                value={kkForm.kepala_keluarga}
                onChange={(e) => setKkForm({ ...kkForm, kepala_keluarga: e.target.value })}
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Alamat Domisili / Blok Rumah *</label>
              <input
                type="text"
                required
                value={kkForm.alamat}
                onChange={(e) => setKkForm({ ...kkForm, alamat: e.target.value })}
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Status Hunian</label>
              <select
                value={kkForm.status_hunian}
                onChange={(e) => setKkForm({ ...kkForm, status_hunian: e.target.value })}
                className={inputCls}
              >
                <option value="Tetap">Tetap</option>
                <option value="Kontrak">Kontrak</option>
                <option value="Kost">Kost</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full h-12 rounded-xl bg-blue-800 hover:bg-[#08174A] text-white text-sm font-semibold transition disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Data KK'}
            </button>
          </form>
        </div>
      )}

      {/* Modal Tambah / Edit Anggota Keluarga */}
      {memberModalMode && (
        <div
          className="fixed inset-0 z-50 bg-[#08174A]/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setMemberModalMode(null)}
        >
          <form
            onSubmit={handleSaveMember}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#08174A]">
                {memberModalMode === 'add' ? 'Tambah Anggota Keluarga' : 'Edit Data Anggota Keluarga'}
              </h3>
              <button
                type="button"
                onClick={() => setMemberModalMode(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className={labelCls}>NIK (16 Digit) *</label>
              <div className="relative">
                <input
                  type="text"
                  required={memberModalMode === 'add'}
                  disabled={memberModalMode === 'edit'}
                  readOnly={memberModalMode === 'edit'}
                  value={memberForm.nik}
                  onChange={(e) => setMemberForm({ ...memberForm, nik: e.target.value })}
                  placeholder="3216xxxxxxxxxxxx"
                  className={
                    memberModalMode === 'edit'
                      ? 'w-full h-11 pl-3.5 pr-10 rounded-xl border border-slate-200 bg-slate-100 text-sm font-mono text-slate-500'
                      : `${inputCls} font-mono`
                  }
                />
                {memberModalMode === 'edit' && <Lock className="h-4 w-4 text-slate-400 absolute right-3.5 top-3.5" />}
              </div>
            </div>

            <div>
              <label className={labelCls}>Nama Lengkap *</label>
              <input
                type="text"
                required
                value={memberForm.nama_lengkap}
                onChange={(e) => setMemberForm({ ...memberForm, nama_lengkap: e.target.value })}
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Hubungan Keluarga</label>
                <input
                  type="text"
                  value={memberForm.hubungan_keluarga}
                  onChange={(e) => setMemberForm({ ...memberForm, hubungan_keluarga: e.target.value })}
                  placeholder="Istri / Anak / Famili Lain"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Jenis Kelamin</label>
                <select
                  value={memberForm.jenis_kelamin}
                  onChange={(e) => setMemberForm({ ...memberForm, jenis_kelamin: e.target.value })}
                  className={inputCls}
                >
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Tempat Lahir *</label>
                <input
                  type="text"
                  required
                  value={memberForm.tempat_lahir}
                  onChange={(e) => setMemberForm({ ...memberForm, tempat_lahir: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Tanggal Lahir *</label>
                <input
                  type="date"
                  required
                  value={memberForm.tanggal_lahir}
                  onChange={(e) => setMemberForm({ ...memberForm, tanggal_lahir: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Agama</label>
                <select
                  value={memberForm.agama}
                  onChange={(e) => setMemberForm({ ...memberForm, agama: e.target.value })}
                  className={inputCls}
                >
                  <option value="Islam">Islam</option>
                  <option value="Kristen">Kristen</option>
                  <option value="Katolik">Katolik</option>
                  <option value="Hindu">Hindu</option>
                  <option value="Buddha">Buddha</option>
                  <option value="Konghucu">Konghucu</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>No. WhatsApp</label>
                <input
                  type="text"
                  value={memberForm.no_wa}
                  onChange={(e) => setMemberForm({ ...memberForm, no_wa: e.target.value })}
                  placeholder="08xxxxxxxxxx"
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Pekerjaan</label>
              <input
                type="text"
                value={memberForm.pekerjaan}
                onChange={(e) => setMemberForm({ ...memberForm, pekerjaan: e.target.value })}
                className={inputCls}
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full h-12 rounded-xl bg-blue-800 hover:bg-[#08174A] text-white text-sm font-semibold transition disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : memberModalMode === 'add' ? 'Tambahkan Anggota' : 'Simpan Perubahan'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
