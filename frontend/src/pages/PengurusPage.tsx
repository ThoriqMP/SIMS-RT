import { useEffect, useState } from 'react';
import { Camera, MapPin, Pencil, PhoneCall, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { compressImageToTarget } from '../lib/imageCompress';
import { PublicLayout } from '../components/PublicLayout';

export function PengurusPage({ embedded = false }: { embedded?: boolean }) {
  const { user, refreshProfile } = useAuth();
  const isOfficer = user && ['KETUA_RT', 'SEKRETARIS'].includes(user.role);

  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [uploadingFor, setUploadingFor] = useState<'ketua' | 'sekretaris' | 'bendahara' | null>(null);

  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    ketua_nama: '',
    sekretaris_nama: '',
    bendahara_nama: '',
    periode_jabatan: '',
    alamat_sekretariat: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const loadData = async () => {
    try {
      const data = await apiFetch('/public/pengurus');
      setSettings(data.settings);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handlePhotoUpload = async (jabatan: 'ketua' | 'sekretaris' | 'bendahara', file: File | undefined) => {
    if (!file) return;
    setUploadingFor(jabatan);
    try {
      const compressed = await compressImageToTarget(file, { maxBytes: 100 * 1024, maxDimension: 720 });
      const form = new FormData();
      form.append('jabatan', jabatan);
      form.append('foto', compressed);
      const res = await apiFetch('/auth/settings/pengurus-foto', {
        method: 'POST',
        body: form,
      });
      setSettings(res.settings);
      await refreshProfile();
    } catch (err: any) {
      alert(err.message || 'Gagal mengunggah foto pengurus.');
    } finally {
      setUploadingFor(null);
    }
  };

  const openEditModal = () => {
    setEditForm({
      ketua_nama: settings?.ketua_nama || '',
      sekretaris_nama: settings?.sekretaris_nama || '',
      bendahara_nama: settings?.bendahara_nama || '',
      periode_jabatan: settings?.periode_jabatan || '',
      alamat_sekretariat: settings?.alamat_sekretariat || '',
    });
    setShowEditModal(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      const res = await apiFetch('/auth/settings', {
        method: 'PUT',
        body: JSON.stringify(editForm),
      });
      setSettings(res.settings);
      await refreshProfile();
      setShowEditModal(false);
    } catch (err: any) {
      alert(err.message || 'Gagal memperbarui data pengurus.');
    } finally {
      setSavingEdit(false);
    }
  };

  const content = (
    <div className={embedded ? 'space-y-4' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 lg:py-14 space-y-6 sm:space-y-10'}>
      {/* Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className={embedded ? 'space-y-0.5' : 'flex flex-col md:flex-row md:items-center gap-3 sm:gap-5'}>
          {embedded ? (
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">Struktur Pengurus RT</h1>
          ) : (
            <h1 className="inline-flex items-center gap-2 rounded-lg bg-[#A6D4FF] px-3 py-1 sm:px-3.5 sm:py-1.5 text-lg sm:text-2xl lg:text-3xl font-extrabold text-[#08174A] w-fit">
              <Users className="h-5 w-5 sm:h-6 sm:w-6" /> Struktur Pengurus
            </h1>
          )}
          <p className={embedded ? 'text-xs text-slate-600 leading-relaxed' : 'text-sm text-slate-600 max-w-2xl'}>
            Susunan pengurus {settings?.nama_rt || 'RT 003 WAHANA CIKARANG'} masa bakti{' '}
            <strong>{settings?.periode_jabatan || '2024–2027'}</strong> — Kel. {settings?.kelurahan || 'Sukadami'}, Kec.{' '}
            {settings?.kecamatan || 'Cikarang Selatan'}, {settings?.kota || 'Kabupaten Bekasi'}.
          </p>
        </div>

        {isOfficer && (
          <button
            type="button"
            onClick={openEditModal}
            className="h-10 px-4 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 transition w-full sm:w-fit"
          >
            <Pencil className="h-3.5 w-3.5" /> Ubah Data Pengurus
          </button>
        )}
      </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Memuat struktur pengurus RT...</div>
        ) : (
          <div className="rounded-3xl bg-[#08174A] text-white p-6 sm:p-10 lg:p-12 border-[1.5px] border-[#08174A] shadow-[0_6px_0_0_#1931C4]">
            <div className="max-w-3xl mx-auto flex flex-col items-center">
              {/* Root Node: Ketua RT */}
              <div className="w-full max-w-sm rounded-3xl bg-[#1931C4] border-2 border-[#A6D4FF] p-6 text-center shadow-lg">
                <div className="relative mx-auto w-24 h-24 rounded-full overflow-hidden border-4 border-[#A6D4FF] bg-white shadow-md">
                  <img
                    src={settings?.ketua_foto_url || '/pengurus/ketua.svg'}
                    alt={settings?.ketua_nama || 'Ketua RT'}
                    className="w-full h-full object-cover"
                  />
                </div>
                {isOfficer && (
                  <label className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#08174A]/80 hover:bg-[#08174A] px-3 py-1 text-[11px] font-bold text-[#A6D4FF] cursor-pointer">
                    <Camera className="h-3.5 w-3.5" />
                    <span>{uploadingFor === 'ketua' ? 'Mengunggah...' : 'Ubah Foto Ketua'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handlePhotoUpload('ketua', e.target.files?.[0])}
                    />
                  </label>
                )}
                <div className="mt-3 text-[11px] font-extrabold uppercase tracking-widest text-[#A6D4FF]">
                  Ketua RT {settings?.rt_nomor || '003'}
                </div>
                <h2 className="text-xl font-extrabold text-white mt-0.5">{settings?.ketua_nama || '-'}</h2>
                <p className="text-xs text-slate-200 mt-1.5">
                  Persetujuan E-Surat Digital (QR), Pengawasan Wilayah &amp; Koordinasi Darurat
                </p>
              </div>

              {/* Tree Connector SVG */}
              <svg viewBox="0 0 400 56" className="w-full max-w-xl h-14" preserveAspectRatio="none" aria-hidden="true">
                <line x1="200" y1="0" x2="200" y2="28" stroke="#6C8EFF" strokeWidth="3" />
                <line x1="95" y1="28" x2="305" y2="28" stroke="#6C8EFF" strokeWidth="3" />
                <line x1="95" y1="28" x2="95" y2="56" stroke="#6C8EFF" strokeWidth="3" />
                <line x1="305" y1="28" x2="305" y2="56" stroke="#6C8EFF" strokeWidth="3" />
                <circle cx="200" cy="28" r="5" fill="#A6D4FF" />
              </svg>

              {/* Child Nodes: Sekretaris & Bendahara */}
              <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="rounded-3xl bg-white/10 border border-[#6C8EFF]/60 p-6 text-center flex flex-col items-center">
                  <div className="w-20 h-20 rounded-full overflow-hidden border-[3px] border-[#A6D4FF] bg-white shadow-sm">
                    <img
                      src={settings?.sekretaris_foto_url || '/pengurus/sekretaris.svg'}
                      alt={settings?.sekretaris_nama || 'Sekretaris RT'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {isOfficer && (
                    <label className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1 text-[11px] font-bold text-[#A6D4FF] cursor-pointer">
                      <Camera className="h-3.5 w-3.5" />
                      <span>{uploadingFor === 'sekretaris' ? 'Mengunggah...' : 'Ubah Foto Sekretaris'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handlePhotoUpload('sekretaris', e.target.files?.[0])}
                      />
                    </label>
                  )}
                  <span className="mt-3 inline-block rounded-md bg-[#A6D4FF] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#08174A]">
                    Sekretaris RT
                  </span>
                  <h3 className="text-lg font-extrabold text-white mt-2">{settings?.sekretaris_nama || '-'}</h3>
                  <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                    Verifikasi &amp; Penomoran E-Surat, Pendataan KK/Warga, Mutasi LAMPID, serta Pengelolaan Inventaris
                  </p>
                </div>

                <div className="rounded-3xl bg-white/10 border border-[#6C8EFF]/60 p-6 text-center flex flex-col items-center">
                  <div className="w-20 h-20 rounded-full overflow-hidden border-[3px] border-[#A6D4FF] bg-white shadow-sm">
                    <img
                      src={settings?.bendahara_foto_url || '/pengurus/bendahara.svg'}
                      alt={settings?.bendahara_nama || 'Bendahara RT'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {isOfficer && (
                    <label className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1 text-[11px] font-bold text-[#A6D4FF] cursor-pointer">
                      <Camera className="h-3.5 w-3.5" />
                      <span>{uploadingFor === 'bendahara' ? 'Mengunggah...' : 'Ubah Foto Bendahara'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handlePhotoUpload('bendahara', e.target.files?.[0])}
                      />
                    </label>
                  )}
                  <span className="mt-3 inline-block rounded-md bg-[#A6D4FF] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#08174A]">
                    Bendahara RT
                  </span>
                  <h3 className="text-lg font-extrabold text-white mt-2">{settings?.bendahara_nama || '-'}</h3>
                  <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                    Penerbitan &amp; Verifikasi Iuran Bulanan, Pencatatan Kas Operasional, serta Publikasi LPJ Keuangan
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Sekretariat & Kontak Darurat */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rt-card-bento rounded-3xl bg-white p-6 space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-md bg-[#A6D4FF] px-2.5 py-0.5 text-xs font-extrabold text-[#08174A]">
              <MapPin className="h-3.5 w-3.5" /> Sekretariat RT
            </div>
            <h3 className="font-extrabold text-lg text-[#08174A]">{settings?.nama_rt || 'RT 003 WAHANA CIKARANG'}</h3>
            <p className="text-sm text-slate-600">
              {settings?.alamat_sekretariat || 'Perumahan Wahana Cikarang Blok B No. 12'}
              <br />
              Kel. {settings?.kelurahan || 'Sukadami'}, Kec. {settings?.kecamatan || 'Cikarang Selatan'},{' '}
              {settings?.kota || 'Kabupaten Bekasi'}
            </p>
          </div>

          <div className="rt-card-bento rounded-3xl bg-[#EFF5FF] p-6 space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
              <PhoneCall className="h-3.5 w-3.5" /> Kontak Darurat 24 Jam
            </div>
            <p className="text-sm text-[#08174A] font-semibold">
              Darurat Terpadu: 112 • Damkar: 113 • Ambulans: 118/119 • Polisi: 110
            </p>
            <p className="text-xs text-slate-600">
              Warga terdaftar juga dapat mengaktifkan Tombol Darurat (Panic Button) langsung dari dasbor SIM-RT.
            </p>
          </div>
        </div>

      {showEditModal && (
        <div
          className="fixed inset-0 z-50 bg-[#08174A]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowEditModal(false)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Ubah Data Pengurus RT</h3>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Ketua RT</label>
              <input
                type="text"
                required
                value={editForm.ketua_nama}
                onChange={(e) => setEditForm({ ...editForm, ketua_nama: e.target.value })}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Sekretaris RT</label>
              <input
                type="text"
                required
                value={editForm.sekretaris_nama}
                onChange={(e) => setEditForm({ ...editForm, sekretaris_nama: e.target.value })}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Bendahara RT</label>
              <input
                type="text"
                required
                value={editForm.bendahara_nama}
                onChange={(e) => setEditForm({ ...editForm, bendahara_nama: e.target.value })}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Periode Jabatan</label>
              <input
                type="text"
                required
                value={editForm.periode_jabatan}
                onChange={(e) => setEditForm({ ...editForm, periode_jabatan: e.target.value })}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Alamat Sekretariat</label>
              <input
                type="text"
                required
                value={editForm.alamat_sekretariat}
                onChange={(e) => setEditForm({ ...editForm, alamat_sekretariat: e.target.value })}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={savingEdit}
              className="w-full h-11 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold transition disabled:opacity-50"
            >
              {savingEdit ? 'Menyimpan...' : 'Simpan Data Pengurus'}
            </button>
          </form>
        </div>
      )}
    </div>
  );

  return embedded ? content : <PublicLayout settings={settings}>{content}</PublicLayout>;
}
