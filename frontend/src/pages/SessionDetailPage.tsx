import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  CartesianGrid,
} from 'recharts';
import { ShieldAlert, CheckCircle2, ArrowLeft, Lock } from 'lucide-react';
import { useReverbSession } from '../hooks/useReverbSession';
import {
  fetchSessionDetail,
  fetchSessionTimeline,
  releaseSafetyLatch,
  requestHandoff,
} from '../services/api';

export function SessionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<any>(null);
  const [timeline, setTimeline] = useState<any>(null);
  const [releaseReason, setReleaseReason] = useState('Supervisor verified borrower wellbeing');
  const [message, setMessage] = useState('');

  const load = useCallback(() => {
    if (!id) return;
    fetchSessionDetail(id).then(setDetail).catch(() => {});
    fetchSessionTimeline(id).then(setTimeline).catch(() => {});
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useReverbSession(id, load);

  const handleHandoff = async () => {
    if (!id) return;
    await requestHandoff(id, 'Supervisor requested human review');
    setMessage('Human handoff queued and audited.');
    load();
  };

  const handleRelease = async () => {
    if (!id) return;
    await releaseSafetyLatch(id, releaseReason);
    setMessage('Safety latch released with audit record.');
    load();
  };

  const rawPreds: any[] = timeline?.predictions ?? [];
  const chartData = rawPreds.map((p) => ({
    time: `${(p.window_start_ms / 1000).toFixed(1)}s`,
    arousal: Number(p.arousal),
    valence: Number(p.valence),
    confidence: Number(p.confidence),
  }));

  const peakArousal = rawPreds.length ? Math.max(...rawPreds.map((p) => Number(p.arousal))).toFixed(2) : '—';
  const minValence = rawPreds.length ? Math.min(...rawPreds.map((p) => Number(p.valence))).toFixed(2) : '—';
  const avgConf = rawPreds.length
    ? (rawPreds.reduce((acc, p) => acc + Number(p.confidence), 0) / rawPreds.length).toFixed(2)
    : '—';

  const safetyState = detail?.safety?.current_state ?? detail?.session?.safety_status ?? 'NORMAL';
  const latched = Boolean(detail?.safety?.distress_latched);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link to="/" className="text-xs text-slate-400 hover:text-slate-200 inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Operations Overview
          </Link>
          <h1 className="text-xl font-semibold text-slate-100">
            Session Forensics · <span className="font-mono text-emerald-400">{detail?.session?.session_code ?? id}</span>
          </h1>
          <p className="text-xs text-slate-400">
            Input: {detail?.session?.input_type ?? '—'} · Pipeline: {detail?.session?.status ?? '—'} · Language: {detail?.session?.language ?? 'en-IN'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 ${
              latched
                ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
            }`}
          >
            <ShieldAlert className="w-4 h-4" /> {safetyState} {latched ? '(LATCHED)' : ''}
          </span>
          <button
            onClick={handleHandoff}
            className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white"
          >
            Request Handoff
          </button>
          <button
            onClick={handleRelease}
            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Release Latch
          </button>
        </div>
      </div>

      {latched && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Lock className="w-5 h-5 text-rose-400 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-rose-200">
                Protective Action Active — Adverse Collection Blocked (`CONTINUE` Prohibited)
              </p>
              <p className="text-xs text-rose-300/80">
                {detail?.safety?.latch_reason || 'Distress threshold exceeded; requires authorized supervisor release.'}
              </p>
            </div>
          </div>
          <input
            type="text"
            value={releaseReason}
            onChange={(e) => setReleaseReason(e.target.value)}
            placeholder="Release audit reason..."
            className="rounded-lg bg-slate-950 border border-rose-500/30 px-3 py-1.5 text-xs text-slate-200 w-72"
          />
        </div>
      )}

      {message && (
        <p className="text-xs px-3 py-2 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
          {message}
        </p>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Peak Arousal', value: peakArousal },
          { label: 'Min Valence', value: minValence },
          { label: 'Avg Confidence', value: avgConf },
          { label: 'Windows Analyzed', value: rawPreds.length },
        ].map((m) => (
          <div key={m.label} className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <p className="text-xs text-slate-400">{m.label}</p>
            <p className="text-2xl font-bold font-mono mt-1 text-slate-100">{m.value}</p>
          </div>
        ))}
      </div>

      {/* Affect Chart */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <h2 className="font-semibold text-sm text-slate-100 mb-3">Arousal & Valence Timeline</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="time" stroke="#64748b" fontSize={12} />
              <YAxis domain={[-1, 1]} stroke="#64748b" fontSize={12} />
              <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: '12px' }} />
              <ReferenceLine y={0.75} stroke="#f43f5e" strokeDasharray="4 4" />
              <Area type="monotone" dataKey="arousal" stroke="#10b981" fill="#10b98122" strokeWidth={2} />
              <Area type="monotone" dataKey="valence" stroke="#38bdf8" fill="none" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Safety Events & Recommended Actions */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
          <h2 className="font-semibold text-sm text-slate-100">Append-Only Safety Events</h2>
          {(timeline?.safety_events ?? []).length === 0 ? (
            <p className="text-xs text-slate-400">No safety transitions recorded.</p>
          ) : (
            (timeline?.safety_events ?? []).map((ev: any) => (
              <div key={ev.id} className="text-xs border-b border-slate-800 pb-2.5 space-y-0.5">
                <div className="flex justify-between font-medium text-slate-200">
                  <span>{ev.event_type}</span>
                  <span className="font-mono text-amber-300">
                    {ev.previous_state} → {ev.new_state}
                  </span>
                </div>
                <p className="text-slate-400">{ev.reason}</p>
              </div>
            ))
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
          <h2 className="font-semibold text-sm text-slate-100">Recommended Actions</h2>
          {(timeline?.recommended_actions ?? []).length === 0 ? (
            <p className="text-xs text-slate-400">No action directives generated yet.</p>
          ) : (
            (timeline?.recommended_actions ?? []).map((act: any) => (
              <div key={act.id} className="text-xs border-b border-slate-800 pb-2.5 flex items-center justify-between">
                <div>
                  <span className="font-mono font-semibold text-emerald-400">{act.action}</span>
                  <p className="text-slate-400">{act.reason}</p>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                  {act.status}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
