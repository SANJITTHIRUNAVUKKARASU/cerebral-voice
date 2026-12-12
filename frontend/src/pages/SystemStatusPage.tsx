import { useEffect, useState } from 'react';
import { Server, RefreshCw, Play, Copy, Check, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { fetchSystemStatus, processQueuedSessions } from '../services/api';
import { formatTimestamp } from '../utils/time';

export function SystemStatusPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetchSystemStatus();
      setData(res);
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
            <Server className="w-5 h-5 text-emerald-400" />
            System &amp; Service Health Status
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Live container &amp; worker diagnostics · Last checked: {formatTimestamp(data?.checked_at)}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {data?.queued_sessions > 0 && (
            <button
              disabled={processing}
              onClick={handleProcessQueue}
              className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" />
              {processing ? 'Processing...' : `Process ${data.queued_sessions} Queued Session(s) Now`}
            </button>
          )}
          <button
            disabled={loading}
            onClick={load}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh Status
          </button>
        </div>
      </div>

      {feedback && (
        <div className="text-xs px-3.5 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
          {feedback}
        </div>
      )}

      {loading && !data ? (
        <div className="grid md:grid-cols-2 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3 animate-pulse"
            >
              <div className="flex items-center justify-between">
                <div className="h-4 w-40 bg-slate-800 rounded" />
                <div className="h-5 w-20 bg-slate-800 rounded-full" />
              </div>
              <div className="h-3 w-56 bg-slate-800/80 rounded" />
              <div className="h-8 w-full bg-slate-950 rounded-lg border border-slate-800" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
        {services.map((svc) => {
          const isOk = svc.status === 'running';
          const isDegraded = svc.status === 'degraded';
          return (
            <div
              key={svc.key}
              className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-sm text-slate-100">{svc.name}</h2>
                  <p className="text-xs text-slate-400 mt-0.5">{svc.detail}</p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1 shrink-0 ${
                    isOk
                      ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                      : isDegraded
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                        : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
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

              {svc.actionable && (
                <button
                  disabled={processing}
                  onClick={handleProcessQueue}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" /> Run Queued Audio Jobs Now
                </button>
              )}

              <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-950 border border-slate-800 px-3 py-2">
                <code className="text-[11px] font-mono text-emerald-300 truncate">{svc.command}</code>
                <button
                  type="button"
                  onClick={() => copyCmd(svc.key, svc.command)}
                  className="text-slate-400 hover:text-white shrink-0 inline-flex items-center gap-1 text-[11px]"
                >
                  {copiedKey === svc.key ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
        </div>
      )}
    </div>
  );
}
