import React, { useEffect, useState } from 'react';
import { Check, Clock, Plus, Search, ShieldAlert, UserCog, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, roleLabel } from '../lib/api';
import { ApprovalStatus, UserRole } from '../types';

interface ManagedUser {
  id: number;
  warga_id: number | null;
  kk_id: number | null;
  nik: string | null;
  no_wa: string | null;
  nama: string;
  role: UserRole;
  is_active: number;
  approval_status: ApprovalStatus;
  review_note: string;
  created_at: string;
  warga_nama?: string | null;
  no_kk?: string | null;
  kepala_keluarga?: string | null;
}

interface WargaOption {
  id: number;
  kk_id: number;
  nik: string;
  nama_lengkap: string;
  kepala_keluarga?: string;
}

const ROLES: UserRole[] = ['WARGA', 'SEKRETARIS', 'BENDAHARA', 'KETUA_RT', 'RW'];

export function ManajemenPenggunaPage() {
  const { user } = useAuth();
  const canManage = user && ['KETUA_RT', 'SEKRETARIS'].includes(user.role);

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [wargaOptions, setWargaOptions] = useState<WargaOption[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'INACTIVE'>('ALL');
  const [roleFilter, setRoleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [reviewTarget, setReviewTarget] = useState<ManagedUser | null>(null);
  const [reviewAction, setReviewAction] = useState<'approve' | 'reject'>('approve');
  const [reviewRole, setReviewRole] = useState<UserRole>('WARGA');
  const [reviewWargaId, setReviewWargaId] = useState('');
  const [reviewNote, setReviewNote] = useState('');

  const [editTarget, setEditTarget] = useState<ManagedUser | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formState, setFormState] = useState({
    nama: '',
    nik: '',
    no_wa: '',
    role: 'WARGA' as UserRole,
    is_active: true,
    warga_id: '',
    password: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    if (!canManage) return;
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      if (roleFilter) qs.set('role', roleFilter);
      if (search.trim()) qs.set('search', search.trim());

      const [uRes, wRes] = await Promise.all([
        apiFetch<{ items: ManagedUser[]; pendingCount: number }>(`/auth/users?${qs.toString()}`),
        apiFetch<{ items: WargaOption[] }>('/kependudukan/warga'),
      ]);
      setUsers(uRes.items || []);
      setPendingCount(uRes.pendingCount || 0);
      setWargaOptions(wRes.items || []);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat daftar pengguna.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter, roleFilter]);

  if (!canManage) {
    return (
      <div className="rounded-2xl bg-white border border-rose-200 p-8 text-center max-w-xl mx-auto">
        <ShieldAlert className="h-10 w-10 text-rose-500 mx-auto mb-3" />
        <h2 className="text-lg font-extrabold text-[#08174A]">Akses Terbatas Pengurus Inti</h2>
        <p className="text-sm text-slate-600 mt-1">
          Halaman Manajemen Pengguna &amp; Persetujuan Akun hanya dapat diakses oleh Ketua RT dan Sekretaris RT.
        </p>
      </div>
    );
  }

  const openReviewModal = (target: ManagedUser, action: 'approve' | 'reject') => {
    setReviewTarget(target);
    setReviewAction(action);
    setReviewRole(target.role || 'WARGA');
    setReviewWargaId(target.warga_id ? String(target.warga_id) : '');
    setReviewNote('');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setSubmitting(true);
    setError('');
    try {
      await apiFetch(`/auth/users/${reviewTarget.id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({
          action: reviewAction,
          role: reviewRole,
          warga_id: reviewWargaId ? Number(reviewWargaId) : null,
          review_note: reviewNote,
        }),
      });
      setReviewTarget(null);
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (target: ManagedUser) => {
    setEditTarget(target);
    setFormState({
      nama: target.nama,
      nik: target.nik || '',
      no_wa: target.no_wa || '',
      role: target.role,
      is_active: Boolean(target.is_active),
      warga_id: target.warga_id ? String(target.warga_id) : '',
      password: '',
    });
  };

  const openCreateModal = () => {
    setShowCreateModal(true);
    setFormState({
      nama: '',
      nik: '',
      no_wa: '',
      role: 'WARGA',
      is_active: true,
      warga_id: '',
      password: '',
    });
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      if (editTarget) {
        await apiFetch(`/auth/users/${editTarget.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            nama: formState.nama,
            nik: formState.nik,
            no_wa: formState.no_wa,
            role: formState.role,
            is_active: formState.is_active,
            warga_id: formState.warga_id ? Number(formState.warga_id) : null,
            reset_password: formState.password || undefined,
          }),
        });
        setEditTarget(null);
      } else {
        await apiFetch('/auth/users', {
          method: 'POST',
          body: JSON.stringify({
            nama: formState.nama,
            nik: formState.nik,
            no_wa: formState.no_wa,
            role: formState.role,
            warga_id: formState.warga_id ? Number(formState.warga_id) : null,
            password: formState.password,
          }),
        });
        setShowCreateModal(false);
      }
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadge = (u: ManagedUser) => {
    if (u.approval_status === 'PENDING') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
          <Clock className="h-3 w-3" /> Menunggu Review
        </span>
      );
    }
    if (u.approval_status === 'REJECTED') {
      return (
        <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
          Ditolak
        </span>
      );
    }
    if (!u.is_active) {
      return (
        <span className="inline-flex items-center rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-bold text-slate-700">
          Nonaktif
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
        Aktif
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#08174A]">Manajemen Pengguna</h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Tinjau pendaftaran akun warga baru, atur hak akses (role), tautkan ke data KK/Warga, dan kelola status aktif akun.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1931C4] px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#08174A] transition"
        >
          <Plus className="h-4 w-4" /> Tambah Akun
        </button>
      </div>

      {/* Filter Tabs & Search */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs space-y-4">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'ALL', label: 'Semua Akun' },
            { key: 'PENDING', label: `Menunggu Review (${pendingCount})` },
            { key: 'APPROVED', label: 'Disetujui' },
            { key: 'REJECTED', label: 'Ditolak' },
            { key: 'INACTIVE', label: 'Nonaktif' },
          ].map((t) => (
            <button
              key={t.key}
              onClick={() => setStatusFilter(t.key as any)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                statusFilter === t.key
                  ? 'bg-[#08174A] text-white'
                  : t.key === 'PENDING' && pendingCount > 0
                    ? 'bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100'
                    : 'bg-[#F4F7FF] text-slate-600 hover:bg-[#EFF5FF]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadData();
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, NIK, atau No. WhatsApp..."
              className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm focus:border-[#1931C4] focus:outline-none"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1931C4] focus:outline-none"
          >
            <option value="">Semua Role</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {roleLabel(r)}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-xl bg-[#08174A] px-4 py-2 text-sm font-bold text-white hover:bg-[#1931C4]"
          >
            Cari
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat data pengguna...</div>
        ) : users.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Tidak ada akun pengguna yang sesuai filter.</div>
        ) : (
          <>
            {/* Mobile Bento Cards */}
            <div className="md:hidden p-3.5 space-y-3">
              {users.map((u) => (
                <div
                  key={u.id}
                  className={`rounded-2xl border p-3.5 space-y-3 ${
                    u.approval_status === 'PENDING'
                      ? 'border-amber-300 bg-amber-50/40'
                      : 'border-slate-200 bg-[#F8FAFF]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-[#08174A]">{u.nama}</div>
                      <div className="mt-1 inline-flex rounded-lg bg-white border border-[#A6D4FF] px-2 py-0.5 text-[11px] font-bold text-[#1931C4]">
                        {roleLabel(u.role)}
                      </div>
                    </div>
                    {statusBadge(u)}
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-white border border-slate-200/80 p-2.5 text-xs">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-400">WhatsApp</div>
                      <div className="text-slate-700 truncate">{u.no_wa || '-'}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-400">NIK</div>
                      <div className="font-mono text-slate-700 truncate">{u.nik || '-'}</div>
                    </div>
                    <div className="col-span-2">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Tautan Warga / KK</div>
                      <div className="text-slate-700">
                        {u.warga_nama ? `${u.warga_nama} (KK: ${u.no_kk || '-'})` : 'Belum tertaut'}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {u.approval_status === 'PENDING' && (
                      <>
                        <button
                          onClick={() => openReviewModal(u, 'approve')}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                        >
                          <Check className="h-3.5 w-3.5" /> Setujui
                        </button>
                        <button
                          onClick={() => openReviewModal(u, 'reject')}
                          className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
                        >
                          <X className="h-3.5 w-3.5" /> Tolak
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => openEditModal(u)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#08174A]"
                    >
                      <UserCog className="h-3.5 w-3.5" /> Kelola
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F7FF] text-xs font-bold uppercase text-[#08174A] border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-4 py-3">NIK / WhatsApp</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Tautan Warga / KK</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className={u.approval_status === 'PENDING' ? 'bg-amber-50/40' : 'hover:bg-slate-50'}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#08174A]">{u.nama}</div>
                      <div className="text-xs text-slate-400">Daftar: {u.created_at}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-mono text-slate-700">{u.nik || '-'}</div>
                      <div className="text-slate-500">{u.no_wa || '-'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-lg bg-[#EFF5FF] border border-[#A6D4FF] px-2.5 py-0.5 text-xs font-bold text-[#1931C4]">
                        {roleLabel(u.role)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {u.warga_nama ? (
                        <div>
                          <div className="font-semibold text-slate-800">{u.warga_nama}</div>
                          <div className="text-slate-500">KK: {u.no_kk || '-'}</div>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Belum tertaut</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {statusBadge(u)}
                      {u.review_note && <div className="text-[11px] text-slate-500 mt-1">{u.review_note}</div>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {u.approval_status === 'PENDING' && (
                          <>
                            <button
                              onClick={() => openReviewModal(u, 'approve')}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                            >
                              <Check className="h-3.5 w-3.5" /> Setujui
                            </button>
                            <button
                              onClick={() => openReviewModal(u, 'reject')}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                            >
                              <X className="h-3.5 w-3.5" /> Tolak
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => openEditModal(u)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#08174A] hover:bg-slate-100"
                        >
                          <UserCog className="h-3.5 w-3.5" /> Kelola
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </>
        )}
      </div>

      {/* Review Modal */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl">
            <h3 className="text-lg font-extrabold text-[#08174A]">
              {reviewAction === 'approve' ? 'Setujui Pendaftaran Akun' : 'Tolak Pendaftaran Akun'}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Pemohon: <strong>{reviewTarget.nama}</strong> ({reviewTarget.no_wa || reviewTarget.nik})
            </p>
            <form onSubmit={handleReviewSubmit} className="space-y-4 mt-4">
              {reviewAction === 'approve' && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Tetapkan Role</label>
                    <select
                      value={reviewRole}
                      onChange={(e) => setReviewRole(e.target.value as UserRole)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {roleLabel(r)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Tautkan ke Data Warga (Opsional)
                    </label>
                    <select
                      value={reviewWargaId}
                      onChange={(e) => setReviewWargaId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Otomatis berdasarkan NIK / Belum ditautkan</option>
                      {wargaOptions.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.nama_lengkap} — {w.nik}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Catatan Review {reviewAction === 'reject' ? '(Alasan penolakan)' : '(Opsional)'}
                </label>
                <textarea
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder={
                    reviewAction === 'reject'
                      ? 'Misal: Bukan warga terdaftar RT 003'
                      : 'Misal: Terverifikasi sesuai KK Blok B'
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`rounded-xl px-4 py-2 text-sm font-bold text-white ${
                    reviewAction === 'approve' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {submitting ? 'Memproses...' : reviewAction === 'approve' ? 'Setujui & Aktifkan' : 'Tolak Pendaftaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit User Modal */}
      {(editTarget || showCreateModal) && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-extrabold text-[#08174A]">
              {editTarget ? `Kelola Akun: ${editTarget.nama}` : 'Tambah Akun Pengguna Baru'}
            </h3>
            <form onSubmit={handleSaveUser} className="space-y-3.5 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={formState.nama}
                  onChange={(e) => setFormState({ ...formState, nama: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">NIK</label>
                  <input
                    type="text"
                    value={formState.nik}
                    onChange={(e) => setFormState({ ...formState, nik: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">No. WhatsApp</label>
                  <input
                    type="text"
                    value={formState.no_wa}
                    onChange={(e) => setFormState({ ...formState, no_wa: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Role</label>
                  <select
                    value={formState.role}
                    onChange={(e) => setFormState({ ...formState, role: e.target.value as UserRole })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {roleLabel(r)}
                      </option>
                    ))}
                  </select>
                </div>
                {editTarget && (
                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formState.is_active}
                        onChange={(e) => setFormState({ ...formState, is_active: e.target.checked })}
                        className="rounded border-slate-300 text-[#1931C4]"
                      />
                      Akun Aktif
                    </label>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tautkan ke Data Warga</label>
                <select
                  value={formState.warga_id}
                  onChange={(e) => setFormState({ ...formState, warga_id: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Tidak ditautkan / Otomatis by NIK</option>
                  {wargaOptions.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.nama_lengkap} — {w.nik}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {editTarget ? 'Reset Kata Sandi (Opsional)' : 'Kata Sandi * (Minimal 6 karakter)'}
                </label>
                <input
                  type="password"
                  required={!editTarget}
                  minLength={editTarget && !formState.password ? undefined : 6}
                  value={formState.password}
                  onChange={(e) => setFormState({ ...formState, password: e.target.value })}
                  placeholder={editTarget ? 'Kosongkan jika tidak direset' : 'Minimal 6 karakter'}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditTarget(null);
                    setShowCreateModal(false);
                  }}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-[#1931C4] px-4 py-2 text-sm font-bold text-white hover:bg-[#08174A]"
                >
                  {submitting ? 'Menyimpan...' : editTarget ? 'Simpan Perubahan' : 'Buat Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
