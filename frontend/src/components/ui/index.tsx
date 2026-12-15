import { useEffect, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function AnimatedCounter({
  value,
  decimals = 0,
  suffix = '',
  durationMs = 550,
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  durationMs?: number;
}) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const startVal = 0;
    const endVal = Number.isFinite(value) ? value : 0;
    if (endVal === 0) {
      setDisplay(0);
      return;
    }
    const startTime = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(startVal + (endVal - startVal) * eased);
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, durationMs]);

  return (
    <span>
      {decimals > 0 ? display.toFixed(decimals) : Math.round(display)}
      {suffix}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  badge,
  actions,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 animate-fade-slide">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-editorial text-[30px] sm:text-[34px] leading-tight font-medium text-[#2F2A24]">
            {title}
          </h1>
          {badge && (
            <span className="font-mono px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#71836B] text-[#F7F6F1]">
              {badge}
            </span>
          )}
        </div>
        {subtitle && <p className="text-[13.5px] text-[#352F27] mt-1 max-w-2xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
}

export function KpiCard({
  title,
  value,
  subtitle,
  icon,
  tone = 'sage',
  onClick,
  active = false,
  sparkline,
}: {
  title: string;
  value: number | string;
  subtitle: string;
  icon: ReactNode;
  tone?: string;
  onClick?: () => void;
  active?: boolean;
  sparkline?: number[];
}) {
  const isNumeric = typeof value === 'number';
  const pts = sparkline && sparkline.length > 1 ? sparkline : null;

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      data-tone={tone}
      className={`editorial-panel enterprise-card-hover p-4 flex flex-col justify-between gap-3 ${
        onClick ? 'cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#71836B]/50' : ''
      } ${active ? 'ring-2 ring-[#71836B] border-[#71836B]' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-[#675E52]">
            {title}
          </p>
          <p className="font-heading text-[28px] leading-tight font-semibold mt-1 text-[#2F2A24]">
            {isNumeric ? <AnimatedCounter value={value} /> : value}
          </p>
          <p className="text-[11.5px] text-[#675E52] mt-0.5 truncate">{subtitle}</p>
        </div>

        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
            active ? 'bg-[#71836B] text-[#F7F6F1]' : 'bg-[#EFEDE5] text-[#71836B] border border-[#DCD8CD]'
          }`}
        >
          {icon}
        </div>
      </div>

      {pts && (
        <div className="pt-2 border-t border-[#4A4238]/10 flex items-center justify-between gap-2">
          <svg viewBox="0 0 100 20" className="w-full h-4 overflow-visible" aria-hidden="true">
            <polyline
              fill="none"
              stroke="#71836B"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={pts
                .map((v, i) => {
                  const maxV = Math.max(...pts, 1);
                  const x = (i / (pts.length - 1)) * 100;
                  const y = 18 - (v / maxV) * 14;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ')}
            />
          </svg>
          {onClick && (
            <span className="font-heading text-[11px] font-semibold text-[#71836B] shrink-0">Explore →</span>
          )}
        </div>
      )}
    </div>
  );
}

export function SafetyBadge({ state }: { state?: string | null }) {
  const s = (state || 'NORMAL').toUpperCase();
  const styles =
    s === 'HUMAN_REVIEW'
      ? 'bg-[#4A4238] text-[#F7F6F1] border-[#4A4238]'
      : s === 'VULNERABLE'
        ? 'bg-[#A99E8E]/30 text-[#2F2A24] border-[#4A4238]/30'
        : 'bg-[#71836B]/15 text-[#586853] border-[#71836B]/35';

  const dot =
    s === 'HUMAN_REVIEW' ? 'bg-[#F7F6F1] animate-pulse' : s === 'VULNERABLE' ? 'bg-[#4A4238]' : 'bg-[#71836B]';

  return (
    <span className={`font-heading inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${styles}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      {s}
    </span>
  );
}

export function PipelineBadge({ status }: { status?: string | null }) {
  const s = (status || 'created').toLowerCase();
  const styles =
    s === 'completed'
      ? 'bg-[#71836B] text-[#F7F6F1] border-[#71836B]'
      : s === 'failed'
        ? 'bg-[#4A4238] text-[#F7F6F1] border-[#4A4238]'
        : s === 'processing' || s === 'queued'
          ? 'bg-[#F7F6F1] text-[#71836B] border-[#71836B]/40'
          : 'bg-[#EFEDE5] text-[#4A4238] border-[#DCD8CD]';

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border font-mono ${styles}`}>
      {s}
    </span>
  );
}

export function EnterpriseModal({
  open,
  onClose,
  title,
  icon,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-[#2F2A24]/45 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="editorial-panel max-w-lg w-full p-6 space-y-4 animate-fade-slide">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-heading text-[16px] font-semibold text-[#2F2A24] flex items-center gap-2">
            {icon}
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-[#675E52] hover:text-[#2F2A24] p-1 rounded-lg hover:bg-[#EFEDE5] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
