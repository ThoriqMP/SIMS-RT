import React, { useEffect, useState } from 'react';
import { Ban, Check, Clock, Copy, Link2, Plus, Search, ShieldAlert, UserCog, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getCachedApi, roleLabel } from '../lib/api';
import { ApprovalStatus, UserRole } from '../types';
import { LoadingSection } from '../components/LoadingState';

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

  const cachedUsers = getCachedApi<{ items: ManagedUser[]; pendingCount: number }>('/auth/users?');
  const cachedWarga = getCachedApi<{ items: WargaOption[] }>('/kependudukan/warga');

  const [users, setUsers] = useState<ManagedUser[]>(cachedUsers?.items || []);
  const [wargaOptions, setWargaOptions] = useState<WargaOption[]>(cachedWarga?.items || []);
  const [pendingCount, setPendingCount] = useState(cachedUsers?.pendingCount || 0);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'INACTIVE'>('ALL');
  const [roleFilter, setRoleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(!(cachedUsers && cachedWarga));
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

  // Global Invite Link state
  const [invites, setInvites] = useState<any[]>([]);
  const [inviteHours, setInviteHours] = useState<1 | 6 | 24 | 72>(24);
  const [inviteLabel, setInviteLabel] = useState('');
  const [inviteMaxUses, setInviteMaxUses] = useState('');
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [generatedInviteUrl, setGeneratedInviteUrl] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);

  const loadData = async () => {
    if (!canManage) return;
    const qs = new URLSearchParams();
    if (statusFilter !== 'ALL') qs.set('status', statusFilter);
    if (roleFilter) qs.set('role', roleFilter);
    if (search.trim()) qs.set('search', search.trim());

    const usersPath = `/auth/users?${qs.toString()}`;
    if (!getCachedApi(usersPath) || !getCachedApi('/kependudukan/warga')) {
      setLoading(true);
    }
    setError('');
    try {
      const [uRes, wRes, invRes] = await Promise.all([
        apiFetch<{ items: ManagedUser[]; pendingCount: number }>(usersPath),
        apiFetch<{ items: WargaOption[] }>('/kependudukan/warga'),
        apiFetch<{ items: any[] }>('/auth/invites'),
      ]);
      setUsers(uRes.items || []);
      setPendingCount(uRes.pendingCount || 0);
      setWargaOptions(wRes.items || []);
      setInvites(invRes.items || []);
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

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setCreatingInvite(true);
    setCopiedInvite(false);
    try {
      const res = await apiFetch<{ url: string }>('/auth/invites', {
        method: 'POST',
        body: JSON.stringify({
          duration_hours: inviteHours,
          label: inviteLabel.trim() || null,
          max_uses: inviteMaxUses.trim() ? Number(inviteMaxUses) : null,
        }),
      });
      setGeneratedInviteUrl(res.url);
      setInviteLabel('');
      setInviteMaxUses('');
      loadData();
    } catch (err: any) {
      setError(err.message || 'Gagal membuat tautan undangan.');
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleRevokeInvite = async (id: number) => {
    if (!confirm('Cabut tautan undangan ini? Warga tidak akan bisa mendaftar lagi menggunakan tautan tersebut.')) return;
    try {
      await apiFetch(`/auth/invites/${id}/revoke`, { method: 'POST' });
      loadData();
    } catch (err: any) {
      setError(err.message || 'Gagal mencabut tautan undangan.');
    }
  };

  const handleCopyInvite = async () => {
    if (!generatedInviteUrl) return;
    try {
      await navigator.clipboard.writeText(generatedInviteUrl);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      // ignore clipboard fallback
    }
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

      {/* Global Multi-Use JWT Invite Generator */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#08174A] flex items-center gap-2">
              <Link2 className="h-4 w-4 text-[#1931C4]" />
              Tautan Undangan Warga (Global Signed JWT)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Buat satu tautan pendaftaran resmi yang dapat digunakan banyak warga baru selama masa berlaku aktif.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateInvite} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Masa Berlaku</label>
            <select
              value={inviteHours}
              onChange={(e) => setInviteHours(Number(e.target.value) as 1 | 6 | 24 | 72)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold bg-white"
            >
              <option value={1}>1 Jam</option>
              <option value={6}>6 Jam</option>
              <option value={24}>24 Jam</option>
              <option value={72}>72 Jam</option>
            </select>
          </div>
          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan (Opsional)</label>
            <input
              type="text"
              value={inviteLabel}
              onChange={(e) => setInviteLabel(e.target.value)}
              placeholder="Contoh: Undangan Warga Blok A-D"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Maks. Kuota</label>
            <input
              type="number"
              min={1}
              max={10000}
              value={inviteMaxUses}
              onChange={(e) => setInviteMaxUses(e.target.value)}
              placeholder="Tak terbatas"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={creatingInvite}
              className="w-full rounded-xl bg-blue-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-900 transition disabled:opacity-50 cursor-pointer"
            >
              {creatingInvite ? 'Membuat...' : 'Buat Tautan Undangan'}
            </button>
          </div>
        </form>

        {generatedInviteUrl && (
          <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 flex flex-col sm:flex-row sm:items-center gap-2.5 justify-between">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold text-blue-900">Tautan Undangan Siap Dibagikan:</p>
              <p className="text-xs text-blue-800 truncate font-mono mt-0.5">{generatedInviteUrl}</p>
            </div>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-900 shrink-0 cursor-pointer"
            >
              {copiedInvite ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedInvite ? 'Tersalin' : 'Salin Tautan'}
            </button>
          </div>
        )}

        {invites.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            {invites.slice(0, 4).map((inv) => {
              const isExpired = new Date(inv.expires_at).getTime() <= Date.now();
              const isFull = inv.max_uses !== null && inv.used_count >= inv.max_uses;
              const isRevoked = Boolean(inv.revoked_at);
              const isActive = !isExpired && !isFull && !isRevoked;

              return (
                <div
                  key={inv.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {inv.label || `Undangan #${inv.id}`}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                      Terpakai: {inv.used_count}
                      {inv.max_uses !== null ? ` / ${inv.max_uses}` : ' (tanpa batas)'} • Exp:{' '}
                      {new Date(inv.expires_at).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : isRevoked
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {isRevoked ? 'Dicabut' : isExpired ? 'Kedaluwarsa' : isFull ? 'Penuh' : 'Aktif'}
                    </span>
                    {isActive && inv.short_code && (
                      <button
                        type="button"
                        onClick={() => {
                          const shortUrl = `${window.location.origin}/register-invite?code=${inv.short_code}`;
                          navigator.clipboard?.writeText(shortUrl);
                          setGeneratedInviteUrl(shortUrl);
                          setCopiedInvite(true);
                          setTimeout(() => setCopiedInvite(false), 2000);
                        }}
                        title="Salin Tautan"
                        className="rounded-lg border border-blue-200 bg-white p-1.5 text-blue-700 hover:bg-blue-50 cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {isActive && (
                      <button
                        type="button"
                        onClick={() => handleRevokeInvite(inv.id)}
                        title="Cabut Tautan"
                        className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Ban className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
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
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${statusFilter === t.key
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
          <LoadingSection label="Memuat data pengguna..." compact />
        ) : users.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Tidak ada akun pengguna yang sesuai filter.</div>
        ) : (
          <>
            {/* Mobile 2-Column Bento Cards */}
            <div className="md:hidden p-3 grid grid-cols-2 gap-2.5">
              {users.map((u) => (
                <div
                  key={u.id}
                  className={`rounded-xl border p-3 flex flex-col justify-between gap-2 min-w-0 ${u.approval_status === 'PENDING'
                      ? 'border-amber-300 bg-amber-50/40'
                      : 'border-slate-200/80 bg-[#F8FAFF]'
                    }`}
                >
                  <div className="space-y-1.5 min-w-0">
                    {statusBadge(u)}
                    <div className="font-bold text-xs sm:text-sm text-[#08174A] line-clamp-1">{u.nama}</div>
                    <div className="inline-flex rounded-md bg-white border border-[#A6D4FF] px-1.5 py-0.5 text-[10px] font-bold text-[#1931C4]">
                      {roleLabel(u.role)}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate tabular-nums">{u.no_wa || u.nik || '-'}</div>
                  </div>

                  <div className="space-y-1.5 pt-1.5 border-t border-slate-200/70">
                    {u.approval_status === 'PENDING' && (
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          onClick={() => openReviewModal(u, 'approve')}
                          className="h-7 rounded-lg bg-emerald-600 text-[11px] font-bold text-white flex items-center justify-center"
                        >
                          Setujui
                        </button>
                        <button
                          onClick={() => openReviewModal(u, 'reject')}
                          className="h-7 rounded-lg bg-rose-600 text-[11px] font-bold text-white flex items-center justify-center"
                        >
                          Tolak
                        </button>
                      </div>
                    )}
                    <button
                      onClick={() => openEditModal(u)}
                      className="w-full h-7 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-[#08174A]"
                    >
                      <UserCog className="h-3 w-3" /> Kelola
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
                  className={`rounded-xl px-4 py-2 text-sm font-bold text-white ${reviewAction === 'approve' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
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
