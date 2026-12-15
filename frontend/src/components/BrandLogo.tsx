export function BrandLogo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const dim = size === 'lg' ? 'w-11 h-11' : size === 'sm' ? 'w-8 h-8' : 'w-9 h-9';
  return (
    <svg
      viewBox="0 0 100 110"
      className={`${dim} shrink-0`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Cerebral-Voice Shield Logo"
    >
      <defs>
        <linearGradient id="cvShieldEdge" x1="15" y1="8" x2="85" y2="102" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F7F6F1" />
          <stop offset="100%" stopColor="#A99E8E" />
        </linearGradient>
        <linearGradient id="cvShieldCore" x1="50" y1="14" x2="50" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#586853" />
          <stop offset="100%" stopColor="#71836B" />
        </linearGradient>
      </defs>
      <path
        d="M50 4 L88 18 V52 C88 76 70 95 50 105 C30 95 12 76 12 52 V18 L50 4 Z"
        fill="url(#cvShieldEdge)"
      />
      <path
        d="M50 10 L82 22 V52 C82 72 67 89 50 98 C33 89 18 72 18 52 V22 L50 10 Z"
        fill="url(#cvShieldCore)"
      />
      <rect x="48.5" y="32" width="3" height="34" rx="1.5" fill="#F7F6F1" />
      <rect x="41.5" y="39" width="3" height="20" rx="1.5" fill="#A99E8E" />
      <rect x="55.5" y="39" width="3" height="20" rx="1.5" fill="#A99E8E" />
      <rect x="34.5" y="45" width="3" height="8" rx="1.5" fill="#F7F6F1" />
      <rect x="62.5" y="45" width="3" height="8" rx="1.5" fill="#F7F6F1" />
    </svg>
  );
}
