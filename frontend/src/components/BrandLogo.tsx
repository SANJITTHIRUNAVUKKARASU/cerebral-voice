export function BrandLogo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const dim = size === 'lg' ? 'w-16 h-16' : size === 'sm' ? 'w-9 h-9' : 'w-14 h-14';
  return (
    <svg
      viewBox="0 0 100 110"
      className={`${dim} drop-shadow-[0_0_12px_rgba(56,189,248,0.28)]`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Cerebral-Voice Shield Logo"
    >
      <defs>
        <linearGradient id="shieldMetal" x1="15" y1="8" x2="85" y2="102" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e2e8f0" />
          <stop offset="45%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id="shieldInner" x1="50" y1="14" x2="50" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#090d16" />
        </linearGradient>
      </defs>
      {/* Outer metallic shield */}
      <path
        d="M50 4 L88 18 V52 C88 76 70 95 50 105 C30 95 12 76 12 52 V18 L50 4 Z"
        fill="url(#shieldMetal)"
        stroke="#cbd5e1"
        strokeWidth="2"
      />
      {/* Inner dark shield */}
      <path
        d="M50 10 L82 22 V52 C82 72 67 89 50 98 C33 89 18 72 18 52 V22 L50 10 Z"
        fill="url(#shieldInner)"
        stroke="#64748b"
        strokeWidth="1.2"
      />
      {/* Acoustic wing + waveform emblem */}
      <path
        d="M23 46 C31 37 40 38 46 45 L50 36 L54 45 C60 38 69 37 77 46 C71 48 67 51 64 56 C60 51 55 51 50 58 C45 51 40 51 36 56 C33 51 29 48 23 46 Z"
        fill="#cbd5e1"
      />
      {/* Center vertical waveform bars */}
      <rect x="49" y="34" width="2" height="28" rx="1" fill="#38bdf8" />
      <rect x="44" y="40" width="2" height="16" rx="1" fill="#e2e8f0" />
      <rect x="54" y="40" width="2" height="16" rx="1" fill="#e2e8f0" />
      <rect x="39" y="44" width="2" height="8" rx="1" fill="#94a3b8" />
      <rect x="59" y="44" width="2" height="8" rx="1" fill="#94a3b8" />
    </svg>
  );
}
