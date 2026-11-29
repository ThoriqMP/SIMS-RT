import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Megaphone, Plus, Trash2, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getCachedApi } from '../lib/api';
import { PublicLayout } from '../components/PublicLayout';
import { LoadingSection } from '../components/LoadingState';

const KATEGORI_LIST = ['Semua', 'Agenda Warga', 'Kesehatan', 'Musyawarah', 'Keamanan', 'Bansos'];

export function PengumumanPage() {
  const { user } = useAuth();
  const canPost = user && ['WARGA', 'KETUA_RT', 'SEKRETARIS', 'BENDAHARA'].includes(user.role);
  const canPin = user && ['KETUA_RT', 'SEKRETARIS'].includes(user.role);

  const [filter, setFilter] = useState('Semua');
  const initialPath = filter !== 'Semua' ? `/public/pengumuman?kategori=${encodeURIComponent(filter)}` : '/public/pengumuman';
  const cachedPengumuman = getCachedApi<{ items?: any[] }>(initialPath);

  const [items, setItems] = useState<any[]>(cachedPengumuman?.items || []);
  const [loading, setLoading] = useState(!cachedPengumuman);

  const loadData = async () => {
    const qs = filter !== 'Semua' ? `?kategori=${encodeURIComponent(filter)}` : '';
    const path = `/public/pengumuman${qs}`;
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
    if (!confirm('Hapus pengumuman/artikel ini?')) return;
    await apiFetch(`/public/pengumuman/${id}`, { method: 'DELETE' });
    loadData();
  };

  return (
    <PublicLayout>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 lg:py-14 space-y-6 sm:space-y-8">
        {/* Editorial Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5">
          <div className="flex flex-col md:flex-row md:items-center gap-3 sm:gap-5">
            <h1 className="inline-block rounded-lg bg-[#A6D4FF] px-3 py-1 sm:px-3.5 sm:py-1.5 text-lg sm:text-2xl lg:text-3xl font-extrabold text-[#08174A] w-fit">
              Pengumuman &amp; Warta
            </h1>
            <p className="text-sm text-slate-600 max-w-xl">
              Informasi agenda warga, berita lingkungan, dan warta resmi RT 003 Wahana Cikarang. Terbuka dibaca
              publik, diwartakan oleh akun terdaftar warga RT 003.
            </p>
          </div>

          {canPost ? (
            <Link
              to="/pengumuman/tambah"
              className="inline-flex items-center gap-2 rounded-xl bg-[#08174A] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1931C4] transition w-fit"
            >
              <Plus className="h-4 w-4" /> Wartakan Pengumuman
            </Link>
          ) : !user ? (
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#08174A] shadow-2xs hover:bg-[#F4F7FF] w-fit"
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
              type="button"
              onClick={() => setFilter(kat)}
              className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition ${filter === kat
                  ? 'bg-[#08174A] text-white'
                  : 'bg-[#F4F7FF] text-[#08174A] border border-slate-200 hover:bg-[#A6D4FF]/50'
                }`}
            >
              {kat}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingSection label="Memuat artikel & pengumuman..." />
        ) : items.length === 0 ? (
          <div className="rounded-3xl border border-slate-200/80 bg-[#F4F7FF] p-12 text-center text-sm text-slate-600">
            Belum ada pengumuman untuk kategori ini.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-6">
            {items.map((item) => {
              const canDelete = user && (canPin || item.created_by === user.id);
              return (
                <Link
                  key={item.id}
                  to={`/pengumuman/${item.id}`}
                  className={`rt-card-bento group rounded-3xl p-6 flex flex-col justify-between gap-4 transition hover:-translate-y-0.5 ${item.is_pinned ? 'bg-[#EFF5FF]' : 'bg-white'
                    }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#A6D4FF] px-2.5 py-0.5 text-xs font-extrabold text-[#08174A]">
                        <Megaphone className="h-3 w-3" /> {item.kategori}
                      </span>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleDelete(item.id);
                          }}
                          className="text-slate-400 hover:text-rose-600 p-1"
                          title="Hapus pengumuman"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    <h2 className="font-extrabold text-lg text-[#08174A] leading-snug group-hover:text-[#1931C4]">
                      {item.judul}
                    </h2>
                    <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed">{item.isi}</p>
                  </div>

                  <div className="pt-4 border-t border-slate-200 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-bold text-[#1931C4]">
                        <Calendar className="h-3.5 w-3.5" /> {item.tanggal_kegiatan}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-600 font-semibold">
                        <UserCheck className="h-3.5 w-3.5 text-[#1931C4]" /> {item.diwartakan_oleh || 'Pengurus RT'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <MapPin className="h-3.5 w-3.5 shrink-0" /> {item.lokasi}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </PublicLayout>
  );
}
