interface Props {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: 'h-9 w-9',
  md: 'h-10 w-10',
  lg: 'h-12 w-12',
};

export function BrandLogo({ size = 'md', className = '' }: Props) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={`${SIZE_MAP[size]} shrink-0 ${className}`}
      role="img"
      aria-label="Logo SIM-RT"
    >
      <defs>
        <linearGradient id="brand-bg" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1931C4" />
          <stop offset="100%" stopColor="#08174A" />
        </linearGradient>
        <linearGradient id="brand-roof" x1="16" y1="16" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#A6D4FF" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#brand-bg)" />
      <rect x="3" y="3" width="58" height="58" rx="15" stroke="#6C8EFF" strokeOpacity="0.45" strokeWidth="2" />

      <path
        d="M15 29.5L32 15.5L49 29.5V44.5C49 47.2614 46.7614 49.5 44 49.5H20C17.2386 49.5 15 47.2614 15 44.5V29.5Z"
        fill="url(#brand-roof)"
      />
      <path
        d="M11.5 30.5L32 13.5L52.5 30.5"
        stroke="#A6D4FF"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <rect x="24" y="28" width="16" height="16" rx="4.5" fill="#08174A" />
      <rect x="27" y="31" width="4" height="4" rx="1" fill="#A6D4FF" />
      <rect x="33" y="31" width="4" height="4" rx="1" fill="#6C8EFF" />
      <path
        d="M27.5 39.2L30.4 41.6L36.5 36.2"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <path d="M51 11L52.4 14.6L56 16L52.4 17.4L51 21L49.6 17.4L46 16L49.6 14.6L51 11Z" fill="#A6D4FF" />
    </svg>
  );
}
