import { useEffect, useState } from 'react';
import { Home, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import { SubPageHeader } from '../components/ProfilHeader';

export function ProfilKeluargaPage() {
  const { user, kk } = useAuth();
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.kk_id) {
      setLoading(false);
      return;
    }
    apiFetch<{ items: any[] }>('/kependudukan/warga')
      .then((res) => {
        const ownMembers = (res.items || []).filter((w) => w.kk_id === user.kk_id);
        setMembers(ownMembers);
      })
      .finally(() => setLoading(false));
  }, [user?.kk_id]);

  return (
    <div className="max-w-2xl mx-auto bg-white min-h-screen md:min-h-0 md:rounded-3xl md:border md:border-slate-200 md:shadow-xs">
      <SubPageHeader title="Data Kependudukan & Anggota KK" />

      <div className="p-4 sm:p-6 space-y-5">
        {/* Ringkasan Kartu Keluarga */}
        <div className="rounded-2xl bg-[#08174A] text-white p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#A6D4FF]">
              <Home className="h-3.5 w-3.5" /> Kartu Keluarga Tertaut
            </span>
            {kk && <StatusBadge status={kk.status_hunian} />}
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
                    <StatusBadge status={m.status_hidup} />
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
    </div>
  );
}
