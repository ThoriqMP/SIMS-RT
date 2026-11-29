import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, MapPin, Trash2, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getCachedApi, roleLabel } from '../lib/api';
import { PublicLayout } from '../components/PublicLayout';
import { LoadingSection } from '../components/LoadingState';

export function GaleriDetailPage({ embedded = false }: { embedded?: boolean }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isOfficer = Boolean(user && ['KETUA_RT', 'SEKRETARIS'].includes(user.role));

  const cachedList = getCachedApi<{ items?: any[] }>('/galeri');
  const initialItem = cachedList?.items?.find((it) => String(it.id) === String(id)) || null;

  const [item, setItem] = useState<any>(initialItem);
  const [loading, setLoading] = useState(!initialItem);

  const backTo = embedded ? '/dasbor/galeri' : '/galeri';

  useEffect(() => {
    apiFetch<{ items: any[] }>('/galeri')
      .then((res) => {
        const found = (res.items || []).find((g) => String(g.id) === String(id)) || null;
        setItem(found);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleDelete = async () => {
    if (!item || !confirm('Hapus foto kegiatan ini dari galeri warga?')) return;
    await apiFetch(`/galeri/${item.id}`, { method: 'DELETE' });
    navigate(backTo);
  };

  const canDelete = Boolean(user && item && (isOfficer || item.created_by === user.id));

  const body = (
    <div className={embedded ? 'max-w-3xl mx-auto space-y-5' : 'max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6'}>
      <div className="flex items-center justify-between gap-3">
        <Link
          to={backTo}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#1931C4] hover:text-[#08174A]"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke Galeri Warga
        </Link>

        {canDelete && (
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" /> Hapus Foto
          </button>
        )}
      </div>

      {loading ? (
        <LoadingSection label="Memuat dokumentasi kegiatan..." />
      ) : !item ? (
        <div className="rounded-3xl border border-slate-200/80 bg-white p-8 text-center space-y-3 shadow-xs">
          <h1 className="text-lg font-extrabold text-[#08174A]">Dokumentasi Tidak Ditemukan</h1>
          <p className="text-xs text-slate-600">
            Foto atau artikel kegiatan yang Anda cari tidak tersedia atau telah dihapus.
          </p>
          <Link
            to={backTo}
            className="inline-flex items-center justify-center rounded-xl bg-[#08174A] px-4 py-2 text-xs font-bold text-white"
          >
            Kembali ke Galeri
          </Link>
        </div>
      ) : (
        <article className="rt-card-bento rounded-3xl bg-white overflow-hidden">
          <div className="bg-[#EFF5FF]">
            <img
              src={item.foto_url}
              alt={item.judul}
              className="w-full max-h-[60vh] object-contain mx-auto"
            />
          </div>

          <div className="p-6 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-block rounded-md bg-[#A6D4FF] px-2.5 py-0.5 text-xs font-extrabold text-[#08174A]">
                {item.kategori}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <UserCheck className="h-3.5 w-3.5 text-[#1931C4]" />
                Diwartakan oleh <strong>{item.diwartakan_oleh || 'Pengurus RT'}</strong>
                {item.author_role ? ` (${roleLabel(item.author_role)})` : ''}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#08174A] leading-snug">
              {item.judul}
            </h1>

            <div className="flex flex-wrap gap-4 text-xs text-slate-500 pb-4 border-b border-slate-200">
              <span className="font-bold text-[#1931C4] inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> {item.tanggal_kegiatan}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" /> {item.lokasi}
              </span>
            </div>

            <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
              {item.deskripsi}
            </p>
          </div>
        </article>
      )}
    </div>
  );

  return embedded ? body : <PublicLayout>{body}</PublicLayout>;
}
