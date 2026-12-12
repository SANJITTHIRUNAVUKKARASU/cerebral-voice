import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { Activity, AlertTriangle, ShieldAlert, Radio, ArrowRight, Users } from 'lucide-react';
import { AudioUploadCard } from '../components/AudioUploadCard';
import { LiveMicRecorder } from '../components/LiveMicRecorder';
import { fetchDashboardOverview, fetchSessions, fetchUsers } from '../services/api';
import { formatTimestamp } from '../utils/time';
import type { DashboardOverview, SafetyState, Session, UserDirectory } from '../types/api';

const SAMPLE_TIMELINE = [
  { time: '0.0s', arousal: 0.22, valence: 0.18 },
  { time: '2.0s', arousal: 0.34, valence: 0.08 },
  { time: '4.0s', arousal: 0.52, valence: -0.12 },
  { time: '6.0s', arousal: 0.71, valence: -0.35 },
  { time: '8.0s', arousal: 0.82, valence: -0.48 },
  { time: '10.0s', arousal: 0.76, valence: -0.41 },
];

const SAFETY_BADGE: Record<SafetyState, string> = {
  NORMAL: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
  VULNERABLE: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  HUMAN_REVIEW: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
};

export function DashboardPage() {
  const [overview, setOverview] = useState<DashboardOverview>({
    total_sessions: 0,
    flagged_sessions: 0,
    human_reviews: 0,
    active_sessions: 0,
  });
  const [sessions, setSessions] = useState<Session[]>([]);
  const [userDir, setUserDir] = useState<UserDirectory | null>(null);
  const [filter, setFilter] = useState<'ALL' | SafetyState>('ALL');

  const load = () => {
    fetchDashboardOverview().then(setOverview).catch(() => {});
    fetchSessions().then(setSessions).catch(() => {});
    fetchUsers().then(setUserDir).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const filteredSessions =
    filter === 'ALL' ? sessions : sessions.filter((s) => s.safety_status === filter);

  const kpis = [
    {
      label: 'Total Sessions',
      value: overview.total_sessions,
      sub: 'Consented audio runs',
      icon: Activity,
      accent: 'text-emerald-400',
    },
    {
      label: 'Flagged Sessions',
      value: overview.flagged_sessions,
      sub: 'VULNERABLE + HUMAN_REVIEW',
      icon: AlertTriangle,
      accent: 'text-amber-400',
    },
    {
      label: 'Human Reviews',
      value: overview.human_reviews,
      sub: 'Distress latch active',
      icon: ShieldAlert,
      accent: 'text-rose-400',
    },
    {
      label: 'Active Pipelines',
      value: overview.active_sessions,
      sub: 'Queued / Processing',
      icon: Radio,
      accent: 'text-sky-400',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">Operations Overview</h1>
          <p className="text-xs text-slate-400">
            Real-time voice affect sensing & fail-closed borrower-protection telemetry
          </p>
        </div>
        <button
          onClick={load}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200"
        >
          Refresh Telemetry
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map(({ label, value, sub, icon: Icon, accent }) => (
          <div
            key={label}
            className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 flex items-start justify-between"
          >
            <div>
              <p className="text-xs font-medium text-slate-400">{label}</p>
              <p className="text-2xl font-bold mt-1 text-slate-100">{value}</p>
              <p className="text-[11px] text-slate-500 mt-1">{sub}</p>
            </div>
            <div className={`p-2 rounded-lg bg-slate-950 border border-slate-800 ${accent}`}>
              <Icon className="w-4 h-4" />
            </div>
          </div>
        ))}
      </div>

      {/* Audio Ingestion Workbench */}
      <div className="grid lg:grid-cols-2 gap-6">
        <AudioUploadCard onUploaded={load} />
        <LiveMicRecorder onUpdated={load} />
      </div>

      {/* Affect & Safety Timeline */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-semibold text-sm text-slate-100">
              Affect & Distress Threshold Trajectory
            </h2>
            <p className="text-xs text-slate-400">
              Illustrative Arousal (0–1) & Valence (-1–1) · Dashed line marks 0.75 distress latch threshold
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-emerald-400">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Arousal
            </span>
            <span className="flex items-center gap-1.5 text-sky-400">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400" /> Valence
            </span>
          </div>
        </div>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={SAMPLE_TIMELINE}>
              <defs>
                <linearGradient id="arousalGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="time" stroke="#64748b" fontSize={12} />
              <YAxis domain={[-1, 1]} stroke="#64748b" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  fontSize: '12px',
                  borderRadius: '8px',
                }}
              />
              <ReferenceLine y={0.75} stroke="#f43f5e" strokeDasharray="4 4" label={{ value: 'Distress Latch (0.75)', fill: '#fda4af', fontSize: 11 }} />
              <Area type="monotone" dataKey="arousal" stroke="#10b981" fill="url(#arousalGrad)" strokeWidth={2} />
              <Area type="monotone" dataKey="valence" stroke="#38bdf8" fill="none" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Sessions Table */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-sm text-slate-100">Audio Analysis Sessions</h2>
          <div className="flex items-center gap-1.5 text-xs">
            {(['ALL', 'NORMAL', 'VULNERABLE', 'HUMAN_REVIEW'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-2.5 py-1 rounded-md border transition-colors ${
                  filter === tab
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No sessions matching filter. Upload a WAV recording or start a live microphone stream above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/70 text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3">Session</th>
                  <th className="px-5 py-3">Input</th>
                  <th className="px-5 py-3">Language</th>
                  <th className="px-5 py-3">Pipeline</th>
                  <th className="px-5 py-3">Safety State</th>
                  <th className="px-5 py-3">Created At</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredSessions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-5 py-3 font-mono font-medium text-emerald-400">
                      {s.session_code}
                    </td>
                    <td className="px-5 py-3 capitalize text-slate-300">{s.input_type}</td>
                    <td className="px-5 py-3 font-mono text-slate-400">{s.language}</td>
                    <td className="px-5 py-3">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                        {s.status}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 rounded border font-semibold ${SAFETY_BADGE[s.safety_status] ?? SAFETY_BADGE.NORMAL}`}>
                        {s.safety_status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-400 whitespace-nowrap">
                      {formatTimestamp(s.created_at)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        to={`/sessions/${s.id}`}
                        className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 font-medium"
                      >
                        Inspect <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Authorized Team & Role Directory */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-400" />
            <h2 className="font-semibold text-sm text-slate-100">
              Authorized Team & Role Directory ({userDir?.total ?? 0} Users)
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(['admin', 'supervisor', 'analyst', 'operator'] as const).map((role) => (
              <span
                key={role}
                className="px-2.5 py-1 rounded-md bg-slate-950 border border-slate-800 text-slate-300 capitalize"
              >
                {role}: <strong className="text-emerald-400">{userDir?.by_role?.[role] ?? 0}</strong>
              </span>
            ))}
          </div>
        </div>

        {userDir?.users && userDir.users.length > 0 && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {userDir.users.map((u) => (
              <div key={u.id} className="rounded-lg bg-slate-950/70 border border-slate-800 p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-100">{u.name}</span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 capitalize text-[10px]">
                    {u.role}
                  </span>
                </div>
                <p className="text-slate-400 truncate">{u.email}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
