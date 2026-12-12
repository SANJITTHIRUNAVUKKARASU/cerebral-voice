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
import { AlertTriangle, ShieldAlert, ArrowRight, Users, RefreshCw } from 'lucide-react';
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
  NORMAL: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/40',
  VULNERABLE: 'bg-amber-500/15 text-amber-300 border-amber-500/50',
  HUMAN_REVIEW: 'bg-rose-500/20 text-rose-300 border-rose-500/50',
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-2xl font-bold tracking-wider uppercase text-slate-100">
              OPERATIONS OVERVIEW
            </h1>
            <span className="h-1 w-14 rounded-full bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.8)]" />
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time voice affect sensing &amp; fail-closed borrower-protection telemetry
          </p>
        </div>
        <button
          onClick={load}
          className="px-3.5 py-2 rounded-md bg-[#0b1220] hover:bg-slate-800 border border-slate-700/80 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5 text-sky-400" /> Refresh Telemetry
        </button>
      </div>

      {/* 4 Cyber-HUD KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Sessions */}
        <div className="hud-chamfer border border-sky-500/45 bg-gradient-to-br from-sky-950/40 via-[#09101c] to-[#060911] p-4 flex items-center justify-between shadow-[0_0_24px_rgba(14,165,233,0.1)]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-300/90">Total Sessions</p>
            <p className="font-display text-3xl font-bold mt-1 text-sky-300">{overview.total_sessions}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Consented audio runs</p>
          </div>
          <svg viewBox="0 0 64 40" className="w-16 h-10 text-sky-400 shrink-0 drop-shadow-[0_0_8px_rgba(56,189,248,0.6)]" fill="none">
            <path
              d="M2 22 H14 L20 10 L26 32 L32 6 L38 30 L44 16 L48 22 H62"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Flagged Sessions */}
        <div className="hud-chamfer border border-amber-500/45 bg-gradient-to-br from-amber-950/35 via-[#0e1018] to-[#060911] p-4 flex items-center justify-between shadow-[0_0_24px_rgba(245,158,11,0.1)]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/90">Flagged Sessions</p>
            <p className="font-display text-3xl font-bold mt-1 text-amber-300">{overview.flagged_sessions}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">VULNERABLE + HUMAN_REVIEW</p>
          </div>
          <div className="p-2.5 rounded-full border border-amber-500/45 bg-amber-500/10 text-amber-400 drop-shadow-[0_0_8px_rgba(245,158,11,0.45)]">
            <AlertTriangle className="w-6 h-6" />
          </div>
        </div>

        {/* Human Reviews */}
        <div className="hud-chamfer border border-rose-500/45 bg-gradient-to-br from-rose-950/35 via-[#120b14] to-[#060911] p-4 flex items-center justify-between shadow-[0_0_24px_rgba(244,63,94,0.1)]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-300/90">Human Reviews</p>
            <p className="font-display text-3xl font-bold mt-1 text-rose-400">{overview.human_reviews}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Distress latch active</p>
          </div>
          <div className="p-2.5 rounded-full border border-rose-500/45 bg-rose-500/10 text-rose-400 drop-shadow-[0_0_8px_rgba(244,63,94,0.45)]">
            <ShieldAlert className="w-6 h-6" />
          </div>
        </div>

        {/* Active Pipelines */}
        <div className="hud-chamfer border border-cyan-500/45 bg-gradient-to-br from-cyan-950/35 via-[#09111a] to-[#060911] p-4 flex items-center justify-between shadow-[0_0_24px_rgba(6,182,212,0.1)]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300/90">Active Pipelines</p>
            <p className="font-display text-3xl font-bold mt-1 text-cyan-300">{overview.active_sessions}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Queued / Processing</p>
          </div>
          <svg viewBox="0 0 48 48" className="w-12 h-12 text-cyan-400 shrink-0 drop-shadow-[0_0_8px_rgba(34,211,238,0.5)]" fill="none">
            <circle cx="24" cy="24" r="19" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
            <circle cx="24" cy="24" r="12" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.5" />
            <circle cx="24" cy="24" r="4" fill="currentColor" />
            <path d="M24 24 L38 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </div>
      </div>

      {/* Audio Ingestion Workbench */}
      <div className="grid lg:grid-cols-2 gap-6">
        <AudioUploadCard onUploaded={load} />
        <LiveMicRecorder onUpdated={load} />
      </div>

      {/* Affect & Distress Threshold Trajectory */}
      <div className="rounded-xl border border-slate-800/90 hud-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-semibold text-base text-slate-100">
              Affect &amp; Distress Threshold Trajectory
            </h2>
            <p className="text-xs text-slate-400">
              Illustrative Arousal (0–1) &amp; Valence (-1–1) · Dashed line marks 0.75 distress latch threshold
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-sky-400">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400" /> Arousal
            </span>
            <span className="flex items-center gap-1.5 text-cyan-300">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-300" /> Valence
            </span>
          </div>
        </div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={SAMPLE_TIMELINE}>
              <defs>
                <linearGradient id="arousalHudGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
              <YAxis domain={[-1, 1]} stroke="#64748b" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#070b13',
                  borderColor: '#38bdf8',
                  fontSize: '12px',
                  borderRadius: '8px',
                }}
              />
              <ReferenceLine
                y={0.75}
                stroke="#f43f5e"
                strokeDasharray="4 4"
                label={{ value: 'Distress Latch (0.75)', fill: '#fda4af', fontSize: 11, position: 'insideTopLeft' }}
              />
              <Area type="monotone" dataKey="arousal" stroke="#38bdf8" fill="url(#arousalHudGrad)" strokeWidth={2.2} />
              <Area type="monotone" dataKey="valence" stroke="#67e8f9" fill="none" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Sessions Table */}
      <div className="rounded-xl border border-slate-800/90 hud-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-base text-slate-100">Audio Analysis Sessions</h2>
          <div className="flex items-center gap-1.5 text-xs">
            {(['ALL', 'NORMAL', 'VULNERABLE', 'HUMAN_REVIEW'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-2.5 py-1 rounded border font-mono text-[11px] transition-colors ${
                  filter === tab
                    ? tab === 'HUMAN_REVIEW'
                      ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                      : tab === 'VULNERABLE'
                        ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                        : 'bg-sky-500/20 border-sky-400/60 text-sky-300'
                    : 'bg-[#070b13] border-slate-800 text-slate-400 hover:text-slate-200'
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
              <thead className="bg-[#060a12] text-slate-400 uppercase tracking-wider text-[11px]">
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
              <tbody className="divide-y divide-slate-800/70">
                {filteredSessions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-800/25 transition-colors">
                    <td className="px-5 py-3 font-mono font-semibold text-slate-100">{s.session_code}</td>
                    <td className="px-5 py-3 capitalize text-slate-300">{s.input_type}</td>
                    <td className="px-5 py-3 font-mono text-slate-400">{s.language}</td>
                    <td className="px-5 py-3 font-mono text-slate-300">[{s.status}]</td>
                    <td className="px-5 py-3">
                      <span
                        className={`px-2 py-0.5 rounded border font-mono text-[11px] font-semibold ${
                          SAFETY_BADGE[s.safety_status] ?? SAFETY_BADGE.NORMAL
                        }`}
                      >
                        {s.safety_status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-400 whitespace-nowrap font-mono text-[11px]">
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
      <div className="rounded-xl border border-slate-800/90 hud-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-400" />
            <h2 className="font-semibold text-sm text-slate-100">
              Authorized Team &amp; Role Directory ({userDir?.total ?? 0} Users)
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(['admin', 'supervisor', 'analyst', 'operator'] as const).map((role) => (
              <span
                key={role}
                className="px-2.5 py-1 rounded bg-[#070b13] border border-slate-800 text-slate-300 capitalize font-mono text-[11px]"
              >
                {role}: <strong className="text-sky-400">{userDir?.by_role?.[role] ?? 0}</strong>
              </span>
            ))}
          </div>
        </div>

        {userDir?.users && userDir.users.length > 0 && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {userDir.users.map((u) => (
              <div key={u.id} className="rounded-lg bg-[#070b13] border border-slate-800 p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-100">{u.name}</span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/20 capitalize text-[10px] font-mono">
                    {u.role}
                  </span>
                </div>
                <p className="text-slate-400 truncate font-mono text-[11px]">{u.email}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
