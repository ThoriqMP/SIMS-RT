import { BrandLogo } from './BrandLogo';

interface LoadingScreenProps {
  label?: string;
  sublabel?: string;
}

export function LoadingScreen({
  label = 'Memuat sesi SIM-RT...',
  sublabel = 'Menyiapkan data lingkungan RT 003',
}: LoadingScreenProps) {
  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFF] px-6 text-center"
      role="status"
      aria-live="polite"
    >
      <div className="relative flex items-center justify-center mb-6">
        <div className="absolute h-24 w-24 rounded-full bg-[#6C8EFF]/20 animate-ping" />
        <div className="absolute h-20 w-20 rounded-full border-2 border-[#A6D4FF]/60 border-t-[#1931C4] animate-rt-orbit" />
        <div className="relative animate-rt-float">
          <BrandLogo size="lg" />
        </div>
      </div>

      <p className="text-sm font-bold text-[#08174A] tracking-tight">{label}</p>
      <p className="text-xs text-slate-500 mt-1">{sublabel}</p>

      <div className="mt-5 w-48 h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
        <div className="h-full w-20 rounded-full bg-gradient-to-r from-[#6C8EFF] via-[#1931C4] to-[#6C8EFF] animate-rt-shimmer" />
      </div>
    </div>
  );
}

interface LoadingSectionProps {
  label?: string;
  compact?: boolean;
}

export function LoadingSection({
  label = 'Memuat data...',
  compact = false,
}: LoadingSectionProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? 'py-8' : 'py-14'
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="relative h-11 w-11 flex items-center justify-center mb-3">
        <div className="absolute inset-0 rounded-full border-[2.5px] border-slate-200" />
        <div className="absolute inset-0 rounded-full border-[2.5px] border-transparent border-t-[#1931C4] border-r-[#6C8EFF] animate-rt-orbit" />
        <div className="h-2.5 w-2.5 rounded-full bg-[#1931C4] animate-pulse" />
      </div>

      <p className="text-xs font-semibold text-slate-700">{label}</p>

      <div className="mt-2.5 flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 rounded-full bg-[#1931C4] animate-bounce [animation-delay:-0.3s]" />
        <span className="h-1.5 w-1.5 rounded-full bg-[#6C8EFF] animate-bounce [animation-delay:-0.15s]" />
        <span className="h-1.5 w-1.5 rounded-full bg-[#A6D4FF] animate-bounce" />
      </div>
    </div>
  );
}
