import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { ShieldAlert, CheckCircle2 } from 'lucide-react';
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
    setMessage('Human handoff requested.');
    load();
  };

  const handleRelease = async () => {
    if (!id) return;
    await releaseSafetyLatch(id, 'Authorized supervisor release');
    setMessage('Safety latch released.');
    load();
  };

  const predictions = (timeline?.predictions ?? []).map((p: any) => ({
    time: `${(p.window_start_ms / 1000).toFixed(1)}s`,
    arousal: Number(p.arousal),
    valence: Number(p.valence),
  }));

  const safetyState = detail?.safety?.current_state ?? detail?.session?.safety_status ?? 'NORMAL';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">
            Session {detail?.session?.session_code ?? id}
          </h1>
          <p className="text-xs text-slate-400">
            Status: {detail?.session?.status ?? 'unknown'} · Language: {detail?.session?.language ?? 'en-IN'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5" /> {safetyState}
          </span>
          <button
            onClick={handleHandoff}
            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-medium text-white"
          >
            Request Handoff
          </button>
          <button
            onClick={handleRelease}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white flex items-center gap-1"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Release Latch
          </button>
        </div>
      </div>

      {message && <p className="text-xs text-emerald-400">{message}</p>}

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <h2 className="font-medium text-slate-100 mb-3">Arousal & Valence Timeline</h2>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={predictions}>
              <XAxis dataKey="time" stroke="#94a3b8" />
              <YAxis domain={[-1, 1]} stroke="#94a3b8" />
              <Tooltip />
              <Line type="monotone" dataKey="arousal" stroke="#10b981" strokeWidth={2} />
              <Line type="monotone" dataKey="valence" stroke="#38bdf8" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-2">
        <h2 className="font-medium text-slate-100">Safety Events & Audit Trail</h2>
        {(timeline?.safety_events ?? []).length === 0 ? (
          <p className="text-xs text-slate-400">No safety transitions recorded.</p>
        ) : (
          (timeline?.safety_events ?? []).map((ev: any) => (
            <div key={ev.id} className="text-xs border-b border-slate-800 pb-2 flex justify-between">
              <span>
                <strong>{ev.event_type}</strong>: {ev.previous_state} → {ev.new_state}
              </span>
              <span className="text-slate-400">{ev.reason}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
