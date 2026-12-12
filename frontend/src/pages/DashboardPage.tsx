import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { AudioUploadCard } from '../components/AudioUploadCard';
import { LiveMicRecorder } from '../components/LiveMicRecorder';
import { fetchDashboardOverview, fetchSessions } from '../services/api';
import type { DashboardOverview, Session } from '../types/api';

const SAMPLE_TIMELINE = [
  { time: '0s', arousal: 0.2 },
  { time: '2s', arousal: 0.3 },
  { time: '4s', arousal: 0.5 },
  { time: '6s', arousal: 0.7 },
  { time: '8s', arousal: 0.8 },
];

export function DashboardPage() {
  const [overview, setOverview] = useState<DashboardOverview>({
    total_sessions: 0,
    flagged_sessions: 0,
    human_reviews: 0,
    active_sessions: 0,
  });
  const [sessions, setSessions] = useState<Session[]>([]);

  const load = () => {
    fetchDashboardOverview().then(setOverview).catch(() => {});
    fetchSessions().then(setSessions).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Sessions', value: overview.total_sessions },
          { label: 'Flagged Sessions', value: overview.flagged_sessions },
          { label: 'Human Reviews', value: overview.human_reviews },
          { label: 'Active Sessions', value: overview.active_sessions },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <p className="text-xs text-slate-400">{card.label}</p>
            <p className="text-2xl font-semibold mt-1">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <AudioUploadCard onUploaded={load} />
        <LiveMicRecorder />
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <h2 className="font-medium text-slate-100 mb-3">Affect Timeline Preview (Arousal)</h2>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={SAMPLE_TIMELINE}>
              <XAxis dataKey="time" stroke="#94a3b8" />
              <YAxis domain={[0, 1]} stroke="#94a3b8" />
              <Tooltip />
              <Line type="monotone" dataKey="arousal" stroke="#10b981" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <h2 className="font-medium text-slate-100 mb-3">Recent Sessions</h2>
        {sessions.length === 0 ? (
          <p className="text-sm text-slate-400">No sessions yet. Upload a WAV file or start live capture.</p>
        ) : (
          <div className="space-y-2 text-sm">
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between border-b border-slate-800 pb-2">
                <Link to={`/sessions/${s.id}`} className="font-mono text-emerald-400 hover:underline">
                  {s.session_code}
                </Link>
                <span className="text-slate-400">{s.input_type}</span>
                <span>{s.status}</span>
                <span className="font-semibold text-amber-300">{s.safety_status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
