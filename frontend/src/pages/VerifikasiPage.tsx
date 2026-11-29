import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, FileCheck2, ShieldAlert, ArrowLeft } from 'lucide-react';
import { apiFetch } from '../lib/api';

export function VerifikasiPage() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    apiFetch(`/verifikasi/${token}`)
      .then((res) => setData(res))
      .catch((err) => setError(err.message || 'Dokumen tidak ditemukan.'))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <div className="min-h-screen bg-[#F4F7FF] flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-3xl border-[1.5px] border-[#08174A] shadow-[0_6px_0_0_#08174A] overflow-hidden">
        <div className="bg-[#08174A] px-6 py-5 text-white flex items-center gap-3">
          <FileCheck2 className="h-7 w-7 text-[#A6D4FF]" />
          <div>
            <h1 className="font-bold text-lg">Verifikasi Dokumen Digital SIM-RT</h1>
            <p className="text-xs text-[#A6D4FF]">Pemeriksaan keaslian tanda tangan QR Code resmi</p>
          </div>
        </div>

        <div className="p-6">
          {loading ? (
            <div className="py-10 text-center text-slate-500 text-sm">Memeriksa token dokumen...</div>
          ) : error || !data?.valid ? (
            <div className="text-center py-6 space-y-3">
              <div className="mx-auto h-14 w-14 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
                <ShieldAlert className="h-8 w-8" />
              </div>
              <h2 className="text-lg font-bold text-rose-700">Dokumen Tidak Valid / Belum Disahkan</h2>
              <p className="text-sm text-slate-600">
                {error || 'Token verifikasi tidak cocok dengan arsip resmi Sekretariat RT.'}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
                <CheckCircle2 className="h-8 w-8 text-emerald-600 shrink-0" />
                <div>
                  <div className="font-bold text-emerald-900">Dokumen Terverifikasi Asli &amp; Sah</div>
                  <div className="text-xs text-emerald-700">
                    Diterbitkan resmi oleh {data.settings?.nama_rt} — Kel. {data.settings?.kelurahan},{' '}
                    {data.settings?.kota}
                  </div>
                </div>
              </div>

              {data.type === 'SURAT' ? (
                <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 text-sm">
                  <div className="p-3.5 flex justify-between gap-4">
                    <span className="text-slate-500">Nomor Surat</span>
                    <span className="font-bold text-slate-900">{data.document.nomor_surat}</span>
                  </div>
                  <div className="p-3.5 flex justify-between gap-4">
                    <span className="text-slate-500">Jenis Surat</span>
                    <span className="font-semibold text-slate-900">{data.document.jenis_surat}</span>
                  </div>
                  <div className="p-3.5 flex justify-between gap-4">
                    <span className="text-slate-500">Pemohon</span>
                    <span className="font-semibold text-slate-900">{data.document.nama_pemohon}</span>
                  </div>
                  <div className="p-3.5 flex justify-between gap-4">
                    <span className="text-slate-500">NIK (Tersamar)</span>
                    <span className="font-mono text-slate-700">{data.document.nik_masked}</span>
                  </div>
                  <div className="p-3.5 flex justify-between gap-4">
                    <span className="text-slate-500">Keperluan</span>
                    <span className="text-slate-800 text-right">{data.document.keperluan}</span>
                  </div>
                  <div className="p-3.5 flex justify-between gap-4">
                    <span className="text-slate-500">Disahkan Pada</span>
                    <span className="text-slate-800">{data.document.approved_at || data.document.tanggal_surat}</span>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 text-sm">
                  <div className="p-3.5 flex justify-between gap-4">
                    <span className="text-slate-500">Judul Laporan</span>
                    <span className="font-bold text-slate-900 text-right">{data.document.judul}</span>
                  </div>
                  <div className="p-3.5 flex justify-between gap-4">
                    <span className="text-slate-500">Periode</span>
                    <span className="font-semibold text-slate-900">{data.document.periode_label}</span>
                  </div>
                  <div className="p-3.5 flex justify-between gap-4">
                    <span className="text-slate-500">Penandatangan</span>
                    <span className="font-semibold text-slate-900">{data.document.ditandatangani_oleh}</span>
                  </div>
                  <div className="p-3.5 flex justify-between gap-4">
                    <span className="text-slate-500">Jabatan</span>
                    <span className="text-slate-800">{data.document.jabatan_penandatangan}</span>
                  </div>
                  <div className="p-3.5 flex justify-between gap-4">
                    <span className="text-slate-500">Tanggal Pengesahan</span>
                    <span className="text-slate-800">{data.document.created_at}</span>
                  </div>
                </div>
              )}

              <div className="text-center text-xs text-slate-400 font-mono">Token: {token}</div>
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-slate-100 text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1931C4] hover:text-[#08174A]"
            >
              <ArrowLeft className="h-4 w-4" /> Kembali ke Portal Publik RT
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
