export function formatTimestamp(value?: string | null): string {
  if (!value) return '—';
  const normalized = value.includes('T') || value.endsWith('Z') ? value : value.replace(' ', 'T') + 'Z';
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export function formatDurationBetween(start?: string | null, end?: string | null): string {
  if (!start) return '—';
  const sNorm = start.includes('T') || start.endsWith('Z') ? start : start.replace(' ', 'T') + 'Z';
  const sTime = new Date(sNorm).getTime();
  if (Number.isNaN(sTime)) return '—';

  const eTime = end
    ? new Date(end.includes('T') || end.endsWith('Z') ? end : end.replace(' ', 'T') + 'Z').getTime()
    : Date.now();
  if (Number.isNaN(eTime)) return '—';

  const diffSec = Math.max(0, Math.floor((eTime - sTime) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  if (mins < 60) return `${mins}m ${secs}s`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}
