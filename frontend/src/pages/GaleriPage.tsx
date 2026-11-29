import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Camera, MapPin, Trash2, UserCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getCachedApi, roleLabel } from '../lib/api';
import { PublicLayout } from '../components/PublicLayout';
import { LoadingSection } from '../components/LoadingState';

const KATEGORI_LIST = ['Semua', 'Kerja Bakti', 'Kesehatan & Sosial', 'Perayaan Warga', 'Musyawarah'];

export function GaleriPage({ embedded = false }: { embedded?: boolean }) {
  const { user } = useAuth();
  const canPost = user && ['WARGA', 'KETUA_RT', 'SEKRETARIS', 'BENDAHARA'].includes(user.role);
  const isOfficer = user && ['KETUA_RT', 'SEKRETARIS'].includes(user.role);

  const [filter, setFilter] = useState('Semua');
  const initialPath = filter !== 'Semua' ? `/galeri?kategori=${encodeURIComponent(filter)}` : '/galeri';
  const cachedGaleri = getCachedApi<{ items?: any[] }>(initialPath);

  const [items, setItems] = useState<any[]>(cachedGaleri?.items || []);
  const [loading, setLoading] = useState(!cachedGaleri);
  const [lightboxItem, setLightboxItem] = useState<any>(null);

  const loadData = async () => {
    const qs = filter !== 'Semua' ? `?kategori=${encodeURIComponent(filter)}` : '';
    const path = `/galeri${qs}`;
    if (!getCachedApi(path)) setLoading(true);
    try {
      const res = await apiFetch(path);
      setItems(res.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filter]);

  const handleDelete = async (id: number) => {
    if (!confirm('Hapus foto kegiatan ini dari galeri warga?')) return;
    await apiFetch(`/galeri/${id}`, { method: 'DELETE' });
    loadData();
  };

  const content = (
    <div className={embedded ? 'space-y-4' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 lg:py-14 space-y-6 sm:space-y-8'}>
      {/* Editorial Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-5">
        <div className={embedded ? 'space-y-0.5' : 'flex flex-col md:flex-row md:items-center gap-3 sm:gap-5'}>
          {embedded ? (
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              Galeri &amp; Artikel Kegiatan
            </h1>
          ) : (
            <h1 className="inline-block rounded-lg bg-[#A6D4FF] px-3 py-1 sm:px-3.5 sm:py-1.5 text-lg sm:text-2xl lg:text-3xl font-extrabold text-[#08174A] w-fit">
              Galeri &amp; Artikel Kegiatan
            </h1>
          )}
          <p className={embedded ? 'text-xs text-slate-600 leading-relaxed' : 'text-sm text-slate-600 max-w-xl'}>
            Dokumentasi kegiatan warga RT 003 Wahana Cikarang yang dapat dibaca publik, dan hanya dapat diwartakan
            oleh akun terdaftar warga RT 003.
          </p>
        </div>

        {canPost ? (
          <Link
            to="/dasbor/galeri/tambah"
            className={
              embedded
                ? 'h-10 px-4 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition w-full sm:w-fit'
                : 'inline-flex items-center gap-2 rounded-xl bg-[#08174A] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1931C4] transition w-fit'
            }
          >
            <Camera className="h-4 w-4" /> + Wartakan Kegiatan
          </Link>
        ) : !user ? (
          <Link
            to="/login"
            className="inline-flex items-center gap-2 rounded-xl border-[1.5px] border-[#08174A] px-4 py-2 text-xs font-bold text-[#08174A] hover:bg-[#F4F7FF] w-fit"
          >
            Masuk Akun RT 003 untuk Mewartakan
          </Link>
        ) : null}
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2">
        {KATEGORI_LIST.map((kat) => (
          <button
            key={kat}
            onClick={() => setFilter(kat)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${filter === kat
                ? 'bg-[#08174A] text-white'
                : 'bg-[#F4F7FF] text-[#08174A] border border-slate-200 hover:bg-[#A6D4FF]/50'
              }`}
          >
            {kat}
          </button>
        ))}
      </div>

      {loading ? (
          <LoadingSection label="Memuat galeri kegiatan..." />
      ) : items.length === 0 ? (
        <div className="rounded-3xl border-[1.5px] border-[#08174A] bg-[#F4F7FF] p-12 text-center text-sm text-slate-600">
          Belum ada dokumentasi kegiatan untuk kategori ini.
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-6">
          {items.map((g, idx) => {
            const canDelete = user && (isOfficer || g.created_by === user.id);
            const isFeatured = idx === 0 && filter === 'Semua' && items.length >= 4;
            return (
              <article
                key={g.id}
                onClick={() => setLightboxItem(g)}
                className={`rt-card-bento group rounded-3xl overflow-hidden bg-white cursor-pointer flex flex-col justify-between transition hover:-translate-y-0.5 ${isFeatured ? 'lg:col-span-2' : ''
                  }`}
              >
                <div className={`relative bg-[#EFF5FF] overflow-hidden ${isFeatured ? 'h-64' : 'h-52'}`}>
                  <img
                    src={g.foto_url}
                    alt={g.judul}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <span className="absolute top-3 left-3 rounded-lg bg-[#08174A]/90 px-2.5 py-1 text-[11px] font-bold text-[#A6D4FF]">
                    {g.kategori}
                  </span>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(g.id);
                      }}
                      className="absolute top-3 right-3 rounded-lg bg-white/95 p-1.5 text-slate-600 hover:text-rose-600 shadow-xs"
                      title="Hapus dokumentasi"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="p-6 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <h2 className="font-extrabold text-lg text-[#08174A] leading-snug group-hover:text-[#1931C4]">
                      {g.judul}
                    </h2>
                    <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">{g.deskripsi}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-1 text-xs text-slate-500">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#1931C4] inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" /> {g.tanggal_kegiatan}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-600 font-semibold">
                        <UserCheck className="h-3.5 w-3.5 text-[#1931C4]" /> {g.diwartakan_oleh}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 truncate">
                      <MapPin className="h-3.5 w-3.5 shrink-0" /> {g.lokasi}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Lightbox / Article Reader */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#08174A]/80 p-4 backdrop-blur-xs"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-3xl border-[1.5px] border-[#08174A] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-[#EFF5FF]">
              <img
                src={lightboxItem.foto_url}
                alt={lightboxItem.judul}
                className="w-full max-h-[55vh] object-contain mx-auto"
              />
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                className="absolute top-3 right-3 rounded-xl bg-[#08174A] text-white p-2 hover:bg-[#1931C4]"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6 sm:p-8 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-md bg-[#A6D4FF] px-2.5 py-0.5 text-xs font-extrabold text-[#08174A]">
                  {lightboxItem.kategori}
                </span>
                <span className="text-xs text-slate-500">
                  Diwartakan oleh <strong>{lightboxItem.diwartakan_oleh}</strong>
                  {lightboxItem.author_role ? ` (${roleLabel(lightboxItem.author_role)})` : ''}
                </span>
              </div>
              <h3 className="text-2xl font-extrabold text-[#08174A]">{lightboxItem.judul}</h3>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">
                {lightboxItem.deskripsi}
              </p>
              <div className="pt-2 text-xs text-slate-500 flex flex-wrap gap-4">
                <span className="font-bold text-[#1931C4] inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> {lightboxItem.tanggal_kegiatan}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {lightboxItem.lokasi}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return embedded ? content : <PublicLayout>{content}</PublicLayout>;
}
