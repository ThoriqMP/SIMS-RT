import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Lock, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, roleLabel } from '../lib/api';
import { compressImageToTarget, formatFileSize } from '../lib/imageCompress';
import { SubPageHeader, getInitials } from '../components/ProfilHeader';

export function ProfilEditPage() {
  const { user, warga, kk, refreshProfile } = useAuth();

  const [nama, setNama] = useState('');
  const [noWa, setNoWa] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState('L');
  const [tempatLahir, setTempatLahir] = useState('');
  const [tanggalLahir, setTanggalLahir] = useState('');
  const [agama, setAgama] = useState('Islam');
  const [pekerjaan, setPekerjaan] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingFotoFile, setPendingFotoFile] = useState<File | null>(null);
  const [previewFotoUrl, setPreviewFotoUrl] = useState('');
  const [fotoSizeInfo, setFotoSizeInfo] = useState('');
  const [uploadingFoto, setUploadingFoto] = useState(false);

  const isOfficer = Boolean(user && ['KETUA_RT', 'SEKRETARIS', 'BENDAHARA'].includes(user.role));

  useEffect(() => {
    if (user) {
      setNama(user.nama || '');
      setNoWa(user.no_wa || '');
    }
    if (warga) {
      setJenisKelamin(warga.jenis_kelamin || 'L');
      setTempatLahir(warga.tempat_lahir || '');
      setTanggalLahir(warga.tanggal_lahir || '');
      setAgama(warga.agama || 'Islam');
      setPekerjaan(warga.pekerjaan || '');
    }
  }, [user, warga]);

  useEffect(() => {
    return () => {
      if (previewFotoUrl) URL.revokeObjectURL(previewFotoUrl);
    };
  }, [previewFotoUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setSuccess('');
    try {
      const compressed = await compressImageToTarget(file, {
        maxBytes: 100 * 1024,
        maxDimension: 720,
      });
      if (previewFotoUrl) URL.revokeObjectURL(previewFotoUrl);
      setPendingFotoFile(compressed);
      setPreviewFotoUrl(URL.createObjectURL(compressed));
      setFotoSizeInfo(
        file.size > compressed.size
          ? `Dikompresi otomatis: ${formatFileSize(file.size)} → ${formatFileSize(compressed.size)}`
          : `Ukuran file: ${formatFileSize(compressed.size)}`
      );
    } catch {
      setError('Gagal memproses gambar. Pastikan file berupa foto yang valid.');
    }
  };

  const closeFotoPreview = () => {
    if (previewFotoUrl) URL.revokeObjectURL(previewFotoUrl);
    setPendingFotoFile(null);
    setPreviewFotoUrl('');
    setFotoSizeInfo('');
  };

  const handleUploadFoto = async () => {
    if (!pendingFotoFile) return;
    setUploadingFoto(true);
    setError('');
    try {
      const form = new FormData();
      form.append('foto', pendingFotoFile);
      const res = await apiFetch<{ message?: string }>('/auth/profile/foto', {
        method: 'POST',
        body: form,
      });
      await refreshProfile();
      closeFotoPreview();
      setSuccess(res.message || 'Foto profil berhasil diperbarui.');
    } catch (err: any) {
      setError(err.message || 'Gagal mengunggah foto profil.');
    } finally {
      setUploadingFoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const payload: Record<string, string | undefined> = {
        nama,
        no_wa: noWa,
      };
      if (warga) {
        payload.jenis_kelamin = jenisKelamin;
        payload.tempat_lahir = tempatLahir;
        payload.tanggal_lahir = tanggalLahir;
        payload.agama = agama;
        payload.pekerjaan = pekerjaan;
      }
      const res = await apiFetch<{ message?: string }>('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      await refreshProfile();
      setSuccess(res.message || 'Data diri berhasil diperbarui.');
    } catch (err: any) {
      setError(err.message || 'Gagal memperbarui data diri.');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-[#08174A] focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none';
  const labelCls = 'block text-xs font-semibold text-slate-600 mb-1.5';

  return (
    <div className="max-w-2xl mx-auto bg-white min-h-screen md:min-h-0 md:rounded-3xl md:border md:border-slate-200 md:shadow-xs flex flex-col">
      <SubPageHeader title="Ubah Data Diri & Kontak" />

      <form onSubmit={handleSubmit} className="flex-1 flex flex-col">
        <div className="flex-1 p-4 sm:p-6 space-y-6">
          {/* Avatar Uploader Section */}
          <div className="flex flex-col items-center text-center pt-1">
            <div className="h-20 w-20 rounded-full bg-[#08174A] text-[#A6D4FF] border-4 border-[#EFF5FF] shadow-sm flex items-center justify-center text-xl font-extrabold overflow-hidden">
              {user?.foto_url ? (
                <img src={user.foto_url} alt={user.nama} className="h-full w-full object-cover" />
              ) : (
                <span>{getInitials(user?.nama)}</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#EFF5FF] border border-[#A6D4FF] px-4 py-1.5 text-xs font-bold text-[#1931C4] hover:bg-[#A6D4FF]/50 transition"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Ubah Foto Profil</span>
            </button>
          </div>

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

          {/* Account & Identity Fields */}
          <div className="space-y-4">
            <div>
              <label className={labelCls}>Nama Lengkap *</label>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Nomor WhatsApp *</label>
              <input
                type="text"
                required={!user?.nik}
                value={noWa}
                placeholder="08xxxxxxxxxx"
                onChange={(e) => setNoWa(e.target.value)}
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>NIK (16 Digit)</label>
              <div className="relative">
                <input
                  type="text"
                  disabled
                  readOnly
                  value={user?.nik || '-'}
                  className="w-full h-11 pl-3.5 pr-10 rounded-xl border border-slate-200 bg-slate-100 text-sm font-mono text-slate-500 cursor-not-allowed"
                />
                <Lock className="h-4 w-4 text-slate-400 absolute right-3.5 top-3.5" />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500 leading-relaxed">
                NIK terikat dengan data KK. Hubungi Admin RT jika ada kesalahan data.
              </p>
            </div>

            <div>
              <label className={labelCls}>Alamat Domisili / Blok Rumah</label>
              <div className="relative">
                <input
                  type="text"
                  disabled
                  readOnly
                  value={kk?.alamat || 'Belum tertaut ke data KK'}
                  className="w-full h-11 pl-3.5 pr-10 rounded-xl border border-slate-200 bg-slate-100 text-sm text-slate-500 cursor-not-allowed"
                />
                <Lock className="h-4 w-4 text-slate-400 absolute right-3.5 top-3.5" />
              </div>
            </div>
          </div>

          {/* Linked Warga Biodata */}
          {warga && (
            <div className="pt-2 border-t border-slate-100 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Biodata Kependudukan Pribadi
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Jenis Kelamin</label>
                  <select
                    value={jenisKelamin}
                    onChange={(e) => setJenisKelamin(e.target.value)}
                    className={inputCls}
                  >
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>

                <div>
                  <label className={labelCls}>Agama</label>
                  <select value={agama} onChange={(e) => setAgama(e.target.value)} className={inputCls}>
                    <option value="Islam">Islam</option>
                    <option value="Kristen">Kristen</option>
                    <option value="Katolik">Katolik</option>
                    <option value="Hindu">Hindu</option>
                    <option value="Buddha">Buddha</option>
                    <option value="Konghucu">Konghucu</option>
                  </select>
                </div>

                <div>
                  <label className={labelCls}>Tempat Lahir</label>
                  <input
                    type="text"
                    value={tempatLahir}
                    onChange={(e) => setTempatLahir(e.target.value)}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className={labelCls}>Tanggal Lahir</label>
                  <input
                    type="date"
                    value={tanggalLahir}
                    onChange={(e) => setTanggalLahir(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Pekerjaan</label>
                <input
                  type="text"
                  value={pekerjaan}
                  onChange={(e) => setPekerjaan(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          )}
        </div>

        {/* Sticky Bottom Action Bar */}
        <div className="sticky bottom-0 bg-white border-t border-slate-100 p-4 md:rounded-b-3xl">
          <button
            type="submit"
            disabled={saving}
            className="w-full h-12 rounded-xl bg-blue-800 hover:bg-[#08174A] text-white text-sm font-semibold transition disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>
      </form>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Live Multi-Context Photo Preview Modal */}
      {previewFotoUrl && (
        <div
          className="fixed inset-0 z-50 bg-[#08174A]/55 backdrop-blur-md flex items-center justify-center p-4"
          onClick={closeFotoPreview}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="px-5 py-4 bg-[#08174A] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold">Pratinjau Foto Profil di Website</h3>
                <p className="text-[11px] text-[#A6D4FF]">
                  {fotoSizeInfo || 'Lihat tampilan foto Anda sebelum disimpan ke sistem'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeFotoPreview}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              <div className="rounded-2xl bg-[#F8FAFF] border border-slate-200 p-3.5 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  1. Tampilan di Header &amp; Pill Akun
                </div>
                <div className="bg-white rounded-xl border border-slate-200 px-3 py-2 flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#08174A]">SIM-RT</span>
                  <span className="inline-flex items-center gap-2 rounded-full bg-[#A6D4FF]/50 border border-[#6C8EFF]/50 px-2.5 py-1 text-xs font-semibold text-[#08174A]">
                    <img
                      src={previewFotoUrl}
                      alt="Preview Header"
                      className="h-5 w-5 rounded-full object-cover border border-white"
                    />
                    <span className="truncate max-w-[160px]">
                      {user?.nama} ({roleLabel(user?.role || '')})
                    </span>
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-[#F8FAFF] border border-slate-200 p-3.5 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  2. Tampilan di Halaman Profil &amp; Sidebar
                </div>
                <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                  <div className="h-10 bg-[#1931C4]" />
                  <div className="px-4 pb-3 -mt-6 flex items-center gap-3">
                    <img
                      src={previewFotoUrl}
                      alt="Preview Profil"
                      className="h-14 w-14 rounded-full object-cover border-4 border-white shadow-sm shrink-0"
                    />
                    <div className="pt-5 min-w-0">
                      <div className="text-sm font-extrabold text-[#08174A] truncate">{user?.nama}</div>
                      <div className="text-[11px] text-slate-500">{roleLabel(user?.role || '')}</div>
                    </div>
                  </div>
                </div>
              </div>

              {isOfficer && (
                <div className="rounded-2xl bg-[#F8FAFF] border border-slate-200 p-3.5 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    3. Tampilan di Halaman Publik Pengurus RT
                  </div>
                  <div className="rounded-2xl bg-[#08174A] p-4 flex items-center gap-3.5 text-white">
                    <img
                      src={previewFotoUrl}
                      alt="Preview Pengurus"
                      className="h-16 w-16 rounded-full object-cover border-[3px] border-[#A6D4FF] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#A6D4FF]">
                        {roleLabel(user?.role || '')}
                      </div>
                      <div className="text-sm font-extrabold truncate">{user?.nama}</div>
                      <div className="text-[11px] text-slate-300">Otomatis tersinkron ke halaman Pengurus RT</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#08174A] hover:bg-slate-100"
              >
                Pilih Foto Lain
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeFotoPreview}
                  className="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={uploadingFoto}
                  onClick={handleUploadFoto}
                  className="rounded-full bg-[#1931C4] px-5 py-2 text-xs font-bold text-white hover:bg-[#08174A] disabled:opacity-50"
                >
                  {uploadingFoto ? 'Mengunggah...' : 'Simpan Foto Profil'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
