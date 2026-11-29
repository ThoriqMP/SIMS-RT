import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, MapPin, Megaphone, Trash2, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getCachedApi, roleLabel } from '../lib/api';
import { PublicLayout } from '../components/PublicLayout';
import { LoadingSection } from '../components/LoadingState';

export function PengumumanDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canPin = Boolean(user && ['KETUA_RT', 'SEKRETARIS'].includes(user.role));

  const cachedList = getCachedApi<{ items?: any[] }>('/public/pengumuman');
  const initialItem = cachedList?.items?.find((it) => String(it.id) === String(id)) || null;

  const [article, setArticle] = useState<any>(initialItem);
  const [loading, setLoading] = useState(!initialItem);

  useEffect(() => {
    apiFetch<{ items: any[] }>('/public/pengumuman')
      .then((res) => {
        const found = (res.items || []).find((it) => String(it.id) === String(id)) || null;
        setArticle(found);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleDelete = async () => {
    if (!article || !confirm('Hapus pengumuman/artikel ini?')) return;
    await apiFetch(`/public/pengumuman/${article.id}`, { method: 'DELETE' });
    navigate('/pengumuman');
  };

  const canDelete = Boolean(user && article && (canPin || article.created_by === user.id));

  return (
    <PublicLayout>
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/pengumuman"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#1931C4] hover:text-[#08174A]"
          >
            <ArrowLeft className="h-4 w-4" /> Kembali ke Pengumuman
          </Link>

          {canDelete && (
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" /> Hapus Artikel
            </button>
          )}
        </div>

        {loading ? (
          <LoadingSection label="Memuat isi artikel pengumuman..." />
        ) : !article ? (
          <div className="rounded-3xl border border-slate-200/80 bg-white p-8 text-center space-y-3 shadow-xs">
            <h1 className="text-lg font-extrabold text-[#08174A]">Artikel Tidak Ditemukan</h1>
            <p className="text-xs text-slate-600">
              Pengumuman yang Anda cari mungkin sudah dihapus atau tautan tidak valid.
            </p>
            <Link
              to="/pengumuman"
              className="inline-flex items-center justify-center rounded-xl bg-[#08174A] px-4 py-2 text-xs font-bold text-white"
            >
              Lihat Semua Pengumuman
            </Link>
          </div>
        ) : (
          <article className="rt-card-bento rounded-3xl bg-white p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#A6D4FF] px-2.5 py-0.5 text-xs font-extrabold text-[#08174A]">
                <Megaphone className="h-3 w-3" /> {article.kategori}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <UserCheck className="h-3.5 w-3.5 text-[#1931C4]" />
                Diwartakan oleh <strong>{article.diwartakan_oleh || 'Pengurus RT'}</strong>
                {article.author_role ? ` (${roleLabel(article.author_role)})` : ''}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#08174A] leading-snug">
              {article.judul}
            </h1>

            <div className="flex flex-wrap gap-4 text-xs text-slate-500 pb-4 border-b border-slate-200">
              <span className="font-bold text-[#1931C4] inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> {article.tanggal_kegiatan}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" /> {article.lokasi}
              </span>
            </div>

            <div className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
              {article.isi}
            </div>
          </article>
        )}
      </main>
    </PublicLayout>
  );
}
