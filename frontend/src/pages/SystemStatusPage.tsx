import { useEffect, useState } from 'react';
import {
  RefreshCw,
  Play,
  Copy,
  Check,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { PageHeader } from '../components/ui';
import { fetchSystemStatus, processQueuedSessions } from '../services/api';
import { formatTimestamp } from '../utils/time';

export function SystemStatusPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const t0 = performance.now();
    try {
      const res = await fetchSystemStatus();
      setData(res);
      setLatencyMs(Math.round(performance.now() - t0));
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to fetch system status');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleProcessQueue = async () => {
    setProcessing(true);
    setFeedback('');
    try {
      const res = await processQueuedSessions();
      setFeedback(`Processed ${res.processed_count} queued audio session(s) synchronously.`);
      await load();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Queue processing failed');
    } finally {
      setProcessing(false);
    }
  };

  const copyCmd = async (key: string, cmd: string) => {
    await navigator.clipboard.writeText(cmd);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 2000);
  };

  const services: any[] = data?.services ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="System & Service Health Status"
        badge={latencyMs !== null ? `${latencyMs} ms probe` : 'INFRASTRUCTURE'}
        subtitle={`Live container and worker diagnostics · Last checked: ${formatTimestamp(data?.checked_at)}`}
        actions={
          <>
            {data?.queued_sessions > 0 && (
              <button
                disabled={processing}
                onClick={handleProcessQueue}
                className="sr-btn-ivory px-3.5 py-2 disabled:opacity-50 text-[12.5px] inline-flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                {processing ? 'Processing...' : `Process ${data.queued_sessions} Queued Session(s)`}
              </button>
            )}
            <button
              disabled={loading}
              onClick={load}
              className="sr-btn-espresso px-4 py-2 disabled:opacity-60 text-[12.5px] inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh All
            </button>
          </>
        }
      />

      {feedback && (
        <div className="text-[12.5px] px-4 py-2.5 rounded-xl sr-surface-ivory text-[#36261B] font-medium">
          {feedback}
        </div>
      )}

      {loading && !data ? (
        <div className="grid md:grid-cols-2 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="sr-surface-beige p-5 space-y-3 animate-pulse">
              <div className="flex items-center justify-between">
                <div className="h-4 w-40 bg-[#604735]/20 rounded" />
                <div className="h-5 w-20 bg-[#604735]/20 rounded-full" />
              </div>
              <div className="h-3 w-56 bg-[#604735]/15 rounded" />
              <div className="h-9 w-full bg-[#604735]/25 rounded-lg" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {services.map((svc) => {
            const isOk = svc.status === 'running';
            const isDegraded = svc.status === 'degraded';
            const isExp = Boolean(expanded[svc.key]);
            return (
              <div key={svc.key} className="sr-surface-beige enterprise-card-hover relative overflow-hidden p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-heading font-semibold text-[15px] text-[#36261B]">{svc.name}</h2>
                    <p className="text-[12px] text-[#4A3527] mt-0.5 font-mono">{svc.detail}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={load}
                      title={`Refresh ${svc.name}`}
                      className="p-1.5 rounded-lg sr-btn-espresso"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                    <span
                      className={`font-accent px-2.5 py-1 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1.5 font-mono ${
                        isOk
                          ? 'bg-[#604735] text-[#FFFDF8] border-[#FFFDF8]/25'
                          : isDegraded
                            ? 'bg-[#FFFDF8] text-[#604735] border-[#604735]/40'
                            : 'bg-[#36261B] text-[#FFFDF8] border-[#FFFDF8]/40'
                      }`}
                    >
                      {isOk ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : isDegraded ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      {svc.status.toUpperCase()}
                    </span>
                  </div>
                </div>

                {svc.actionable && (
                  <button
                    disabled={processing}
                    onClick={handleProcessQueue}
                    className="sr-btn-ivory px-3 py-1.5 text-[12px] inline-flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5" /> Run Queued Audio Jobs Now
                  </button>
                )}

                <div className="flex items-center justify-between gap-2 sr-inset-espresso px-3.5 py-2.5">
                  <code className="text-[11.5px] font-mono text-[#FFFDF8] truncate">{svc.command}</code>
                  <button
                    type="button"
                    onClick={() => copyCmd(svc.key, svc.command)}
                    className="text-[#DECBB2] hover:text-[#FFFDF8] shrink-0 inline-flex items-center gap-1 text-[11px] font-medium"
                  >
                    {copiedKey === svc.key ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#FFFDF8]" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy
                      </>
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setExpanded((e) => ({ ...e, [svc.key]: !isExp }))}
                  className="text-[11.5px] font-semibold text-[#4A3527] hover:text-[#36261B] inline-flex items-center gap-1"
                >
                  {isExp ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  {isExp ? 'Hide Diagnostics' : 'Service Diagnostics'}
                </button>

                {isExp && (
                  <div className="sr-inset-beige p-3 text-[11.5px] font-mono text-[#4A3527] space-y-1">
                    <div>Service Key: <strong className="text-[#36261B]">{svc.key}</strong></div>
                    <div>Checked At: <strong className="text-[#36261B]">{formatTimestamp(data?.checked_at)}</strong></div>
                    <div>Probe RTT: <strong className="text-[#36261B]">{latencyMs ?? '—'} ms</strong></div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
