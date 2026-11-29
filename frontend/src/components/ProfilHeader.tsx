import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export function getInitials(name: string | undefined): string {
  if (!name) return 'RT';
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() || '').join('') || 'RT';
}

export function SubPageHeader({ title, backTo = '/profil' }: { title: string; backTo?: string }) {
  return (
    <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-100 px-3 sm:px-6 flex items-center gap-3">
      <Link
        to={backTo}
        className="h-9 w-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#08174A] transition shrink-0"
        aria-label="Kembali"
      >
        <ArrowLeft className="h-5 w-5" />
      </Link>
      <h1 className="text-base sm:text-lg font-bold text-[#08174A] truncate">{title}</h1>
    </header>
  );
}
