import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  Cpu,
  Download,
  RefreshCw,
  Search,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { AudioUploadCard } from '../components/AudioUploadCard';
import { LiveMicRecorder } from '../components/LiveMicRecorder';
import { KpiCard, PageHeader, PipelineBadge, SafetyBadge } from '../components/ui';
import { fetchDashboardOverview, fetchSessions, fetchUsers } from '../services/api';
import { formatTimestamp } from '../utils/time';
import type { DashboardOverview, PredictionPoint, SafetyState, Session, UserDirectory } from '../types/api';

const BASELINE_TRAJECTORY = [
  { time: '0.0s', arousal: 0.22, valence: 0.18, state: 'calm' },
  { time: '1.0s', arousal: 0.28, valence: 0.14, state: 'calm' },
  { time: '2.0s', arousal: 0.34, valence: 0.08, state: 'calm' },
  { time: '3.0s', arousal: 0.44, valence: -0.02, state: 'calm' },
  { time: '4.0s', arousal: 0.52, valence: -0.12, state: 'stressed' },
  { time: '5.0s', arousal: 0.63, valence: -0.24, state: 'stressed' },
  { time: '6.0s', arousal: 0.71, valence: -0.35, state: 'angry' },
  { time: '8.0s', arousal: 0.82, valence: -0.48, state: 'distressed' },
  { time: '10.0s', arousal: 0.76, valence: -0.41, state: 'distressed' },
];

type TimeWindow = 'all' | '5m' | '15m' | '1h' | '24h';

export function DashboardPage() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState<DashboardOverview>({
    total_sessions: 0,
    flagged_sessions: 0,
    human_reviews: 0,
    active_sessions: 0,
  });
  const [sessions, setSessions] = useState<Session[]>([]);
  const [userDir, setUserDir] = useState<UserDirectory | null>(null);
  const [filter, setFilter] = useState<'ALL' | SafetyState>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'microphone' | 'upload'>('all');
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'created_at' | 'safety_status'>('created_at');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);
  const [showArousal, setShowArousal] = useState(true);
  const [showValence, setShowValence] = useState(true);
  const [drawerSession, setDrawerSession] = useState<Session | null>(null);
  const [livePreds, setLivePreds] = useState<PredictionPoint[]>([]);

  const load = useCallback(() => {
    fetchDashboardOverview().then(setOverview).catch(() => {});
    fetchSessions().then(setSessions).catch(() => {});
    fetchUsers().then(setUserDir).catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const speechGraphData = useMemo(() => {
    if (livePreds.length > 0) {
      return livePreds.map((p) => ({
        time: `${(p.window_start_ms / 1000).toFixed(1)}s`,
        arousal: Number(p.arousal.toFixed(2)),
        valence: Number(p.valence.toFixed(2)),
        state: p.state,
      }));
    }
    return BASELINE_TRAJECTORY;
  }, [livePreds]);

  const latestReading = speechGraphData[speechGraphData.length - 1];

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    const cutoffMs: Record<TimeWindow, number> = {
      all: Infinity,
      '5m': 5 * 60 * 1000,
      '15m': 15 * 60 * 1000,
      '1h': 60 * 60 * 1000,
      '24h': 24 * 60 * 60 * 1000,
    };

    const list = sessions.filter((s) => {
      if (filter !== 'ALL' && s.safety_status !== filter) return false;
      if (sourceFilter !== 'all' && s.input_type !== sourceFilter) return false;
      if (timeWindow !== 'all' && s.created_at) {
        const age = now - new Date(s.created_at).getTime();
        if (Number.isFinite(age) && age > cutoffMs[timeWindow]) return false;
      }
      if (!q) return true;
      return (
        s.session_code.toLowerCase().includes(q) ||
        s.input_type.toLowerCase().includes(q) ||
        s.language.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortBy === 'safety_status') {
        return a.safety_status.localeCompare(b.safety_status) * mul;
      }
      return (new Date(a.created_at).getTime() - new Date(b.created_at).getTime()) * mul;
    });
  }, [sessions, filter, sourceFilter, timeWindow, search, sortBy, sortDir]);

  const pageSize = 8;
  const totalPages = Math.max(1, Math.ceil(filteredSessions.length / pageSize));
  const pagedSessions = filteredSessions.slice((page - 1) * pageSize, page * pageSize);

  const toggleSort = (col: 'created_at' | 'safety_status') => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const exportCsv = () => {
    const header = ['session_code', 'input_type', 'language', 'status', 'safety_status', 'created_at'];
    const lines = [
      header.join(','),
      ...filteredSessions.map((s) =>
        [s.session_code, s.input_type, s.language, s.status, s.safety_status, s.created_at]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cerebral-voice-sessions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sparkTotal = useMemo(() => {
    if (sessions.length < 2) return [1, 2, 2, 3, overview.total_sessions || 4];
    return sessions
      .slice(0, 8)
      .reverse()
      .map((_, i) => i + 1);
  }, [sessions, overview.total_sessions]);

  return (
    <div className="space-y-7">
      <PageHeader
        title="Operations Overview"
        badge="LIVE TELEMETRY"
        subtitle="Real-time voice affect sensing, acoustic telemetry, and fail-closed borrower protection"
        actions={
          <button
            onClick={load}
            className="btn-ivory px-4 py-2 text-[12.5px] inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#71836B]" /> Refresh Telemetry
          </button>
        }
      />

      {/* 4 Compact Floating Metric Components */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Total Sessions"
          value={overview.total_sessions}
          subtitle="Consented audio runs"
          icon={<Activity className="w-4 h-4" />}
          active={filter === 'ALL'}
          sparkline={sparkTotal}
          onClick={() => {
            setFilter('ALL');
            setPage(1);
          }}
        />
        <KpiCard
          title="Flagged Sessions"
          value={overview.flagged_sessions}
          subtitle="VULNERABLE + HUMAN_REVIEW"
          icon={<AlertTriangle className="w-4 h-4" />}
          active={filter === 'VULNERABLE'}
          sparkline={[1, 2, 2, 3, Math.max(1, overview.flagged_sessions)]}
          onClick={() => {
            setFilter('VULNERABLE');
            setPage(1);
          }}
        />
        <KpiCard
          title="Human Reviews"
          value={overview.human_reviews}
          subtitle="Distress latch active"
          icon={<ShieldAlert className="w-4 h-4" />}
          active={filter === 'HUMAN_REVIEW'}
          sparkline={[0, 1, 1, 2, Math.max(1, overview.human_reviews)]}
          onClick={() => navigate('/alerts')}
        />
        <KpiCard
          title="Active Pipelines"
          value={overview.active_sessions}
          subtitle="Queued / Processing"
          icon={<Cpu className="w-4 h-4" />}
          sparkline={[1, 3, 2, 4, Math.max(1, overview.active_sessions)]}
          onClick={() => navigate('/status')}
        />
      </div>

      {/* LARGE DEDICATED SPEECH & SOUND INTELLIGENCE VISUALIZATION */}
      <section className="editorial-panel p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <h2 className="font-editorial text-[24px] font-medium text-[#2F2A24]">
                Speech &amp; Sound Intelligence Trajectory
              </h2>
              <span className="font-mono text-[10.5px] px-2.5 py-0.5 rounded-full bg-[#71836B]/15 text-[#586853] font-semibold">
                {livePreds.length > 0 ? 'LIVE STREAM' : 'REFERENCE ENVELOPE'}
              </span>
            </div>
            <p className="text-[12.5px] text-[#675E52]">
              Continuous Arousal (0 to 1) &amp; Valence (-1 to +1) acoustic curves · Dashed threshold marks 0.75 distress latch
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-[12px]">
            {latestReading && (
              <span className="font-mono px-3 py-1 rounded-full bg-[#EFEDE5] border border-[#DCD8CD] text-[#2F2A24]">
                Latest: <strong className="text-[#71836B] capitalize">{latestReading.state}</strong> · A:{' '}
                {latestReading.arousal.toFixed(2)} · V: {latestReading.valence.toFixed(2)}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowArousal((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-medium transition-all ${
                showArousal
                  ? 'bg-[#71836B] border-[#71836B] text-[#F7F6F1]'
                  : 'bg-[#EFEDE5] border-[#DCD8CD] text-[#675E52]'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-current" /> Arousal
            </button>
            <button
              type="button"
              onClick={() => setShowValence((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-medium transition-all ${
                showValence
                  ? 'bg-[#4A4238] border-[#4A4238] text-[#F7F6F1]'
                  : 'bg-[#EFEDE5] border-[#DCD8CD] text-[#675E52]'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-current" /> Valence
            </button>
          </div>
        </div>

        <div className="h-80 sm:h-96 editorial-well p-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={speechGraphData} margin={{ top: 14, right: 18, left: 0, bottom: 4 }}>
              <defs>
                <linearGradient id="sageArousalFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#71836B" stopOpacity={0.34} />
                  <stop offset="95%" stopColor="#71836B" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="taupeValenceFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#A99E8E" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#A99E8E" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#DCD8CD" />
              <XAxis dataKey="time" stroke="#675E52" fontSize={11.5} />
              <YAxis domain={[-1, 1]} stroke="#675E52" fontSize={11.5} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#F7F6F1',
                  borderColor: '#71836B',
                  color: '#2F2A24',
                  fontSize: '12px',
                  borderRadius: '12px',
                  boxShadow: '0 10px 24px rgba(47,42,36,0.12)',
                }}
              />
              <ReferenceLine
                y={0.75}
                stroke="#4A4238"
                strokeDasharray="5 5"
                label={{ value: 'Distress Latch Threshold (0.75)', fill: '#4A4238', fontSize: 11, position: 'insideTopLeft' }}
              />
              {showArousal && (
                <Area
                  type="monotone"
                  dataKey="arousal"
                  stroke="#71836B"
                  fill="url(#sageArousalFill)"
                  strokeWidth={2.6}
                  dot={{ r: 3.5, fill: '#71836B', stroke: '#F7F6F1', strokeWidth: 1.5 }}
                  activeDot={{ r: 5.5, fill: '#586853' }}
                  isAnimationActive={true}
                  animationDuration={1000}
                />
              )}
              {showValence && (
                <Area
                  type="monotone"
                  dataKey="valence"
                  stroke="#4A4238"
                  fill="url(#taupeValenceFill)"
                  strokeWidth={2.2}
                  dot={{ r: 3, fill: '#4A4238', stroke: '#F7F6F1', strokeWidth: 1.5 }}
                  isAnimationActive={true}
                  animationDuration={1100}
                />
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Audio Ingestion Workbench */}
      <div className="grid lg:grid-cols-2 gap-6">
        <AudioUploadCard onUploaded={load} />
        <LiveMicRecorder onUpdated={load} onLivePredictions={setLivePreds} />
      </div>

      {/* Interactive Audio Analysis Sessions Table */}
      <div className="editorial-panel overflow-hidden">
        <div className="px-6 py-4 border-b border-[#4A4238]/12 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-heading font-semibold text-[16px] text-[#2F2A24]">
              Audio Analysis Sessions{' '}
              <span className="font-mono text-[12px] text-[#675E52] font-normal">
                ({filteredSessions.length})
              </span>
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {(['all', '5m', '15m', '1h', '24h'] as const).map((tw) => (
                <button
                  key={tw}
                  type="button"
                  onClick={() => {
                    setTimeWindow(tw);
                    setPage(1);
                  }}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all ${
                    timeWindow === tw
                      ? 'bg-[#71836B] text-[#F7F6F1]'
                      : 'bg-[#EFEDE5] text-[#4A4238] hover:text-[#2F2A24]'
                  }`}
                >
                  {tw === 'all' ? 'All Time' : `Last ${tw}`}
                </button>
              ))}
              <button
                type="button"
                onClick={exportCsv}
                className="btn-ivory px-3 py-1.5 text-[11.5px] inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#71836B]" /> Export CSV
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#675E52] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search ID, source, lang..."
                  className="pl-8 pr-3 py-1.5 rounded-xl editorial-well text-[12px] text-[#2F2A24] placeholder-[#675E52] focus:outline-none focus:ring-2 focus:ring-[#71836B]/40 w-52"
                />
              </div>
              <select
                aria-label="Filter by input source"
                value={sourceFilter}
                onChange={(e) => {
                  setSourceFilter(e.target.value as 'all' | 'microphone' | 'upload');
                  setPage(1);
                }}
                className="rounded-xl editorial-well px-3 py-1.5 text-[12px] text-[#2F2A24]"
              >
                <option value="all">All Sources</option>
                <option value="microphone">Microphone</option>
                <option value="upload">WAV Upload</option>
              </select>
            </div>

            <div className="flex items-center gap-1 editorial-well p-1 rounded-xl">
              {(['ALL', 'NORMAL', 'VULNERABLE', 'HUMAN_REVIEW'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => {
                    setFilter(tab);
                    setPage(1);
                  }}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                    filter === tab
                      ? 'bg-[#71836B] text-[#F7F6F1]'
                      : 'text-[#4A4238] hover:text-[#2F2A24]'
                  }`}
                >
                  {tab === 'HUMAN_REVIEW' ? 'Human Review' : tab === 'ALL' ? 'All' : tab.charAt(0) + tab.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        {pagedSessions.length === 0 ? (
          <p className="p-8 text-center text-[13px] text-[#675E52]">
            No audio sessions match the current filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[#EFEDE5] text-[#4A4238] text-[11px] uppercase tracking-wider border-b border-[#DCD8CD]">
                <tr>
                  <th className="px-6 py-3 font-semibold">Session ID</th>
                  <th className="px-6 py-3 font-semibold">Input Source</th>
                  <th className="px-6 py-3 font-semibold">Language</th>
                  <th className="px-6 py-3 font-semibold">Pipeline Status</th>
                  <th className="px-6 py-3 font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort('safety_status')}
                      className="inline-flex items-center gap-1 hover:text-[#71836B]"
                    >
                      Safety State <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-6 py-3 font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort('created_at')}
                      className="inline-flex items-center gap-1 hover:text-[#71836B]"
                    >
                      Created At <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-6 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#4A4238]/10">
                {pagedSessions.map((s) => (
                  <tr key={s.id} className="hover:bg-[#EFEDE5]/60 transition-colors">
                    <td className="px-6 py-3 font-mono font-semibold">
                      <button
                        type="button"
                        onClick={() => setDrawerSession(s)}
                        className="text-[#71836B] hover:text-[#2F2A24] underline-offset-2 hover:underline"
                      >
                        {s.session_code}
                      </button>
                    </td>
                    <td className="px-6 py-3 capitalize text-[#2F2A24] font-medium">{s.input_type}</td>
                    <td className="px-6 py-3 font-mono text-[12px] text-[#675E52]">{s.language}</td>
                    <td className="px-6 py-3">
                      <PipelineBadge status={s.status} />
                    </td>
                    <td className="px-6 py-3">
                      <SafetyBadge state={s.safety_status} />
                    </td>
                    <td className="px-6 py-3 text-[#675E52] text-[12px] whitespace-nowrap font-mono">
                      {formatTimestamp(s.created_at)}
                    </td>
                    <td className="px-6 py-3 text-right">
                      <Link
                        to={`/sessions/${s.id}`}
                        className="btn-sage inline-flex items-center gap-1 px-3 py-1 text-[12px]"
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

        {totalPages > 1 && (
          <div className="px-6 py-3 border-t border-[#DCD8CD] bg-[#EFEDE5] flex items-center justify-between text-[12px] text-[#4A4238]">
            <span>
              Page <strong className="font-mono text-[#2F2A24]">{page}</strong> of{' '}
              <strong className="font-mono text-[#2F2A24]">{totalPages}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn-ivory px-3 py-1 text-[11.5px] disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="btn-ivory px-3 py-1 text-[11.5px] disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Authorized Enterprise Users Directory */}
      {userDir && (
        <div className="editorial-panel overflow-hidden">
          <div className="px-6 py-4 border-b border-[#DCD8CD] flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-heading font-semibold text-[15px] text-[#2F2A24] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#71836B]" />
              Authorized Enterprise Users ({userDir.total})
            </h2>
            <div className="flex flex-wrap gap-2 text-[11px]">
              {Object.entries(userDir.by_role).map(([role, count]) => (
                <span key={role} className="px-2.5 py-0.5 rounded-full editorial-well capitalize text-[#2F2A24] font-medium">
                  {role}: <strong className="font-mono">{count}</strong>
                </span>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[#EFEDE5] text-[#4A4238] text-[11px] uppercase tracking-wider border-b border-[#DCD8CD]">
                <tr>
                  <th className="px-6 py-2.5 font-semibold">Name</th>
                  <th className="px-6 py-2.5 font-semibold">Email</th>
                  <th className="px-6 py-2.5 font-semibold">Role</th>
                  <th className="px-6 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#4A4238]/10">
                {userDir.users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#EFEDE5]/60">
                    <td className="px-6 py-2.5 font-medium text-[#2F2A24]">{u.name}</td>
                    <td className="px-6 py-2.5 font-mono text-[12px] text-[#675E52]">{u.email}</td>
                    <td className="px-6 py-2.5 capitalize text-[#71836B] font-semibold">{u.role}</td>
                    <td className="px-6 py-2.5">
                      <span className="inline-flex items-center gap-1.5 text-[12px] text-[#586853] font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#71836B]" />
                        {u.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Quick Session Preview Drawer */}
      {drawerSession && (
        <div className="fixed inset-0 z-50 bg-[#2F2A24]/45 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-md bg-[#F7F6F1] h-full p-6 flex flex-col justify-between shadow-2xl border-l border-[#DCD8CD] animate-fade-slide">
            <div className="space-y-5">
              <div className="flex items-start justify-between">
                <div>
                  <span className="font-heading text-[11px] font-semibold uppercase tracking-wider text-[#71836B]">
                    Session Quick Inspector
                  </span>
                  <h3 className="font-heading text-[22px] font-semibold text-[#2F2A24] font-mono mt-0.5">
                    {drawerSession.session_code}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerSession(null)}
                  className="p-1.5 rounded-xl hover:bg-[#EFEDE5] text-[#675E52]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="editorial-well p-4 space-y-3 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[#675E52]">Safety State</span>
                  <SafetyBadge state={drawerSession.safety_status} />
                </div>
                <div className="flex justify-between">
                  <span className="text-[#675E52]">Pipeline</span>
                  <PipelineBadge status={drawerSession.status} />
                </div>
                <div className="flex justify-between">
                  <span className="text-[#675E52]">Input Source</span>
                  <span className="capitalize font-medium text-[#2F2A24]">{drawerSession.input_type}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#675E52]">Language</span>
                  <span className="font-mono text-[#2F2A24]">{drawerSession.language}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#675E52]">Created</span>
                  <span className="font-mono text-[12px] text-[#2F2A24]">{formatTimestamp(drawerSession.created_at)}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 pt-4 border-t border-[#DCD8CD]">
              <button
                type="button"
                onClick={() => setDrawerSession(null)}
                className="flex-1 py-2.5 btn-ivory text-[13px]"
              >
                Close
              </button>
              <Link
                to={`/sessions/${drawerSession.id}`}
                className="flex-1 py-2.5 btn-sage text-[13px] text-center inline-flex items-center justify-center gap-1.5"
              >
                Open Full Forensics <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
