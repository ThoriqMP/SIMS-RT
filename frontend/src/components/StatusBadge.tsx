interface Props {
  status: string;
}

const STYLES: Record<string, string> = {
  Lunas: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Disetujui: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Selesai: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Dikembalikan: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Baik: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Hidup: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Aktif: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Tetap: 'bg-[#A6D4FF]/50 text-[#08174A] border-[#6C8EFF]/50',
  Mampu: 'bg-slate-100 text-[#08174A] border-slate-200',
  Diverifikasi: 'bg-[#A6D4FF]/60 text-[#08174A] border-[#6C8EFF]/60',
  Diproses: 'bg-[#6C8EFF]/20 text-[#1931C4] border-[#6C8EFF]/40',
  Dipinjam: 'bg-[#1931C4]/10 text-[#1931C4] border-[#1931C4]/25',
  Menunggu: 'bg-amber-100 text-amber-800 border-amber-200',
  'Menunggu Verifikasi': 'bg-amber-100 text-amber-800 border-amber-200',
  'Belum Bayar': 'bg-amber-100 text-amber-800 border-amber-200',
  'Pra-Sejahtera': 'bg-amber-100 text-amber-800 border-amber-200',
  'Rusak Ringan': 'bg-amber-100 text-amber-800 border-amber-200',
  Kontrak: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  Kost: 'bg-purple-100 text-purple-800 border-purple-200',
  Ditolak: 'bg-rose-100 text-rose-800 border-rose-200',
  'Rusak Berat': 'bg-rose-100 text-rose-800 border-rose-200',
  Hilang: 'bg-rose-100 text-rose-800 border-rose-200',
  Meninggal: 'bg-slate-200 text-slate-800 border-slate-300',
  Pindah: 'bg-slate-200 text-slate-800 border-slate-300',
};

export function StatusBadge({ status }: Props) {
  const cls = STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {status}
    </span>
  );
}
