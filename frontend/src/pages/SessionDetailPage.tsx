import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  CartesianGrid,
} from 'recharts';
import {
  ShieldAlert,
  CheckCircle2,
  ArrowLeft,
  Lock,
  Info,
  X,
  AlertTriangle,
} from 'lucide-react';
import { useReverbSession } from '../hooks/useReverbSession';
import {
  fetchSessionDetail,
  fetchSessionTimeline,
  releaseSafetyLatch,
  requestHandoff,
  updateRecommendedActionStatus,
} from '../services/api';
import { formatDurationBetween, formatTimestamp } from '../utils/time';

interface WidgetInfo {
  title: string;
  formula: string;
  factors: string[];
  threshold: string;
}

const WIDGET_INFO: Record<string, WidgetInfo> = {
  peakArousal: {
    title: 'Peak Arousal (Vocal Activation)',
    formula: 'arousal = clip(3.5 * RMS_energy + 0.4 * ZCR, 0.05, 0.98) across 1000 ms windows (500 ms hop).',
    factors: [
      'RMS Energy (signal loudness & vocal intensity)',
      'Zero-Crossing Rate (ZCR — vocal pitch/tension proxy)',
      'Full-model pipeline combines WavLM-Base+ (768-d) + openSMILE eGeMAPSv02 (88-d) via AffectGRU',
    ],
    threshold: 'Arousal >= 0.60 flags VULNERABLE; Arousal >= 0.75 with Valence <= -0.35 triggers the HUMAN_REVIEW distress latch.',
  },
  minValence: {
    title: 'Minimum Valence (Emotional Positivity)',
    formula: 'valence = clip(0.25 - 0.70 * arousal, -0.95, 0.85) in Sprint 1 baseline; Tanh head in AffectGRU.',
    factors: [
      'Continuous scale from -1.00 (negative/distressed) to +1.00 (calm/positive)',
      'Evaluated per 1-second sliding window (500 ms hop) independent of lexical words',
    ],
    threshold: 'Valence <= -0.35 paired with Arousal >= 0.75 engages the fail-closed distress latch.',
  },
  avgConfidence: {
    title: 'Average Model Confidence',
    formula: 'mean(max(softmax(class_logits))) across all analyzed 1-second audio windows.',
    factors: [
      'Posterior probability of the predicted affect class (calm, stressed, angry, distressed)',
      'Guards against false-positive latching on low-confidence noise',
    ],
    threshold: 'Predicted "distressed" class with confidence >= 0.70 immediately engages HUMAN_REVIEW.',
  },
  windowsAnalyzed: {
    title: 'Sliding Windows Analyzed',
    formula: 'count = floor((total_samples - 16000) / 8000) + 1 at 16 kHz mono PCM16.',
    factors: [
      '1000 ms (16,000 samples) rolling window',
      '500 ms (8,000 samples) hop for overlapping temporal continuity',
      '8 kHz telephony audio is polyphase-resampled to 16 kHz before windowing',
    ],
    threshold: 'Missing or out-of-order WebSocket sequence chunks fail closed into HUMAN_REVIEW.',
  },
  dominantAffect: {
    title: 'Dominant Affect & Class Probabilities',
    formula: 'mode(predicted_state) across all session windows.',
    factors: [
      'Validated MVP classes: calm, stressed, angry, distressed',
      'Experimental classes (resignation, evasiveness, cooperation) remain explicitly marked unavailable until annotated',
    ],
    threshold: 'Stressed or Angry states elevate safety to VULNERABLE and restrict CONTINUE.',
  },
  signalPipeline: {
    title: 'Acoustic Signal & Safety Pipeline',
    formula: '16 kHz Mono PCM16 -> Preprocessing -> Feature/Baseline Inference -> Fail-Closed Safety Kernel.',
    factors: [
      'Content-invariant acoustic sensing (no speech-to-text lexical bias)',
      'Row-locked PostgreSQL safety_states + append-only safety_events',
    ],
    threshold: 'Once latched, CONTINUE is prohibited until an authorized Admin/Supervisor releases the latch.',
  },
  timelineChart: {
    title: 'Arousal & Valence Trajectory Graph',
    formula: 'Time-series plot of per-window Arousal (0..1) and Valence (-1..1) indexed by window_start_ms.',
    factors: [
      'Green curve: Arousal (0.0 to 1.0)',
      'Blue curve: Valence (-1.0 to +1.0)',
      'Dashed red line (0.75): Distress Arousal Latch Threshold',
    ],
    threshold: 'Any window crossing the 0.75 threshold with negative valence permanently latches the session until human review.',
  },
};

export function SessionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<any>(null);
  const [timeline, setTimeline] = useState<any>(null);
  const [infoKey, setInfoKey] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'handoff' | 'release' | null>(null);
  const [modalReason, setModalReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(() => {
    if (!id) return;
    fetchSessionDetail(id).then(setDetail).catch(() => {});
    fetchSessionTimeline(id).then(setTimeline).catch(() => {});
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useReverbSession(id, load);

  const openConfirm = (type: 'handoff' | 'release') => {
    setModalReason(
      type === 'handoff'
        ? 'Supervisor requested human review for borrower protection'
        : 'Authorized supervisor verified borrower wellbeing'
    );
    setConfirmAction(type);
  };

  const executeConfirmedAction = async () => {
    if (!id || !confirmAction) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      if (confirmAction === 'handoff') {
        await requestHandoff(id, modalReason);
        setFeedback({ type: 'ok', text: 'Human handoff created and recorded in audit trail.' });
      } else {
        await releaseSafetyLatch(id, modalReason);
        setFeedback({ type: 'ok', text: 'Safety latch released with authorized audit record.' });
      }
      setConfirmAction(null);
      load();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Operation failed' });
      setConfirmAction(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleActionStatus = async (actionId: string, status: 'acknowledged' | 'completed') => {
    if (!id) return;
    try {
      await updateRecommendedActionStatus(id, actionId, status);
      setFeedback({ type: 'ok', text: `Recommended action marked as ${status}.` });
      load();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed to update action' });
    }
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
    ? `${((rawPreds.reduce((acc, p) => acc + Number(p.confidence), 0) / rawPreds.length) * 100).toFixed(0)}%`
    : '—';

  const stateCounts: Record<string, number> = {};
  rawPreds.forEach((p) => {
    stateCounts[p.predicted_state] = (stateCounts[p.predicted_state] || 0) + 1;
  });
  const dominantAffect = Object.keys(stateCounts).sort((a, b) => stateCounts[b] - stateCounts[a])[0] ?? '—';

  const safetyState = detail?.safety?.current_state ?? detail?.session?.safety_status ?? 'NORMAL';
  const latched = Boolean(detail?.safety?.distress_latched);
  const activeInfo = infoKey ? WIDGET_INFO[infoKey] : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link to="/" className="text-xs text-slate-400 hover:text-slate-200 inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Operations Overview
          </Link>
          <h1 className="text-xl font-semibold text-slate-100">
            Session Forensics · <span className="font-mono text-emerald-400">{detail?.session?.session_code ?? id}</span>
          </h1>
          <p className="text-xs text-slate-400">
            Input: {detail?.session?.input_type ?? '—'} · Pipeline: {detail?.session?.status ?? '—'} · Language:{' '}
            {detail?.session?.language ?? 'en-IN'} · Created: {formatTimestamp(detail?.session?.created_at)}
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
            onClick={() => openConfirm('handoff')}
            className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white"
          >
            Request Handoff
          </button>
          <button
            onClick={() => openConfirm('release')}
            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Release Latch
          </button>
        </div>
      </div>

      {latched && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 flex items-center gap-3">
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
      )}

      {feedback && (
        <div
          className={`text-xs px-3.5 py-2.5 rounded-lg border ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 6 Voice & Safety Factor Widgets with Info Icons */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { key: 'peakArousal', label: 'Peak Arousal', value: peakArousal },
          { key: 'minValence', label: 'Min Valence', value: minValence },
          { key: 'avgConfidence', label: 'Avg Confidence', value: avgConf },
          { key: 'windowsAnalyzed', label: 'Windows (1s/0.5s)', value: rawPreds.length },
          { key: 'dominantAffect', label: 'Dominant Affect', value: dominantAffect },
          { key: 'signalPipeline', label: 'Signal Spec', value: '16kHz PCM' },
        ].map((m) => (
          <div key={m.key} className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 relative">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[11px] text-slate-400">{m.label}</p>
              <button
                type="button"
                aria-label={`Info about ${m.label}`}
                onClick={() => setInfoKey(m.key)}
                className="text-slate-500 hover:text-sky-400 transition-colors"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xl font-bold font-mono mt-1.5 text-slate-100 capitalize">{m.value}</p>
          </div>
        ))}
      </div>

      {/* Affect Chart */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-sm text-slate-100">Arousal &amp; Valence Timeline</h2>
          <button
            type="button"
            onClick={() => setInfoKey('timelineChart')}
            className="text-xs text-slate-400 hover:text-sky-400 inline-flex items-center gap-1"
          >
            <Info className="w-3.5 h-3.5" /> How this graph is calculated
          </button>
        </div>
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

      {/* Plain-English Visual Breakdown: Emotion Distribution + Window Risk Strip */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
          <div>
            <h2 className="font-semibold text-sm text-slate-100">Emotion Breakdown (Windows per State)</h2>
            <p className="text-[11px] text-slate-400">
              How many 1-second windows fell into each vocal affect category
            </p>
          </div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[
                  { name: 'Calm', count: stateCounts.calm ?? 0, color: '#10b981' },
                  { name: 'Stressed', count: stateCounts.stressed ?? 0, color: '#f59e0b' },
                  { name: 'Angry', count: stateCounts.angry ?? 0, color: '#f97316' },
                  { name: 'Distressed', count: stateCounts.distressed ?? 0, color: '#f43f5e' },
                ]}
                layout="vertical"
                margin={{ left: 12, right: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                <XAxis type="number" allowDecimals={false} stroke="#64748b" fontSize={11} />
                <YAxis type="category" dataKey="name" stroke="#cbd5e1" fontSize={12} width={78} />
                <Tooltip
                  cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: '12px', color: '#f8fafc' }}
                  itemStyle={{ color: '#38bdf8' }}
                />
                <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                  {['#10b981', '#f59e0b', '#f97316', '#f43f5e'].map((c, idx) => (
                    <Cell key={idx} fill={c} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="font-semibold text-sm text-slate-100">Call Risk Strip (Window-by-Window)</h2>
            <p className="text-[11px] text-slate-400">
              Each block represents a 500 ms step — hover any block to inspect exact values
            </p>
          </div>

          {rawPreds.length === 0 ? (
            <p className="text-xs text-slate-400">No prediction windows recorded yet.</p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {rawPreds.map((p, idx) => {
                  const st = String(p.predicted_state || 'calm').toLowerCase();
                  const bg =
                    st === 'distressed'
                      ? 'bg-rose-500 border-rose-400'
                      : st === 'angry'
                        ? 'bg-orange-500 border-orange-400'
                        : st === 'stressed'
                          ? 'bg-amber-400 border-amber-300'
                          : 'bg-emerald-500 border-emerald-400';
                  return (
                    <div
                      key={p.id ?? idx}
                      title={`${(p.window_start_ms / 1000).toFixed(1)}s: ${st.toUpperCase()} | Arousal ${Number(p.arousal).toFixed(2)} | Valence ${Number(p.valence).toFixed(2)} | Conf ${Math.round(Number(p.confidence) * 100)}%`}
                      className={`h-8 w-6 rounded border ${bg} opacity-90 hover:opacity-100 transition-transform hover:scale-110 cursor-help`}
                    />
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-emerald-500" /> Calm</span>
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-amber-400" /> Stressed</span>
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-orange-500" /> Angry</span>
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-rose-500" /> Distressed</span>
              </div>

              <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-3 text-xs text-slate-300 leading-relaxed">
                <strong>Summary:</strong> Across <strong>{rawPreds.length}</strong> analyzed windows, dominant tone was{' '}
                <strong className="capitalize text-amber-300">{dominantAffect}</strong> with peak arousal{' '}
                <strong className="font-mono text-emerald-400">{peakArousal}</strong> and safety status{' '}
                <strong className="text-amber-300">{safetyState}</strong>.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Safety Events & Interactive Recommended Actions */}
      <div className="grid md:grid-cols-2 gap-6 items-start">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
          <h2 className="font-semibold text-sm text-slate-100">Append-Only Safety Events</h2>
          {(timeline?.safety_events ?? []).length === 0 ? (
            <p className="text-xs text-slate-400">No safety transitions recorded.</p>
          ) : (
            (timeline?.safety_events ?? []).map((ev: any) => (
              <div key={ev.id} className="text-xs border-b border-slate-800 pb-2.5 space-y-1">
                <div className="flex justify-between font-medium text-slate-200">
                  <span>{ev.event_type}</span>
                  <span className="font-mono text-amber-300">
                    {ev.previous_state} → {ev.new_state}
                  </span>
                </div>
                <p className="text-slate-400">{ev.reason}</p>
                <p className="text-[11px] text-slate-500">Timestamp: {formatTimestamp(ev.created_at)}</p>
              </div>
            ))
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
          <div>
            <h2 className="font-semibold text-sm text-slate-100">Recommended Actions</h2>
            <p className="text-[11px] text-slate-400">
              Acknowledge or complete each protective directive generated by the safety kernel
            </p>
          </div>
          {(timeline?.recommended_actions ?? []).length === 0 ? (
            <p className="text-xs text-slate-400">No action directives generated yet.</p>
          ) : (
            <div className="space-y-3">
              {(timeline?.recommended_actions ?? []).map((act: any) => (
                <div key={act.id} className="text-xs border-b border-slate-800 pb-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-emerald-400">{act.action}</span>
                      <p className="text-slate-400">{act.reason}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] ${
                          act.status === 'completed'
                            ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                            : act.status === 'acknowledged'
                              ? 'bg-sky-500/10 text-sky-300 border-sky-500/30'
                              : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                        }`}
                      >
                        {act.status}
                      </span>
                      {act.status === 'pending' && (
                        <button
                          onClick={() => handleActionStatus(act.id, 'acknowledged')}
                          className="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px]"
                        >
                          Acknowledge
                        </button>
                      )}
                      {act.status !== 'completed' && (
                        <button
                          onClick={() => handleActionStatus(act.id, 'completed')}
                          className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px]"
                        >
                          Complete
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                    <span>Created: {formatTimestamp(act.created_at)}</span>
                    <span>
                      Duration:{' '}
                      <strong className="text-slate-300">
                        {formatDurationBetween(act.created_at, act.status === 'pending' ? null : act.updated_at)}
                      </strong>
                    </span>
                    {act.status !== 'pending' && <span>Updated: {formatTimestamp(act.updated_at)}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Widget Calculation Info Modal */}
      {activeInfo && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-sky-400">
                <Info className="w-5 h-5" />
                <h3 className="font-semibold text-base text-slate-100">{activeInfo.title}</h3>
              </div>
              <button onClick={() => setInfoKey(null)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-3 text-xs font-mono text-emerald-300">
              {activeInfo.formula}
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-300">Factors Applied:</p>
              <ul className="list-disc pl-5 space-y-1 text-xs text-slate-400">
                {activeInfo.factors.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-200">
              <strong>Safety Threshold Rule:</strong> {activeInfo.threshold}
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setInfoKey(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom State-Change Confirmation Modal */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-base text-slate-100">
                  {confirmAction === 'handoff' ? 'Confirm Human Handoff' : 'Confirm Safety Latch Release'}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {confirmAction === 'handoff'
                    ? `This will escalate session ${detail?.session?.session_code ?? id} into the human review queue (${safetyState} → HUMAN_REVIEW).`
                    : `This will clear the distress latch (${safetyState} → NORMAL) and re-enable CONTINUE. Only Admin/Supervisor roles are authorized.`}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Audit Reason / Notes</label>
              <textarea
                rows={3}
                value={modalReason}
                onChange={(e) => setModalReason(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 p-2.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting || !modalReason.trim()}
                onClick={executeConfirmedAction}
                className={`px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50 ${
                  confirmAction === 'handoff'
                    ? 'bg-sky-600 hover:bg-sky-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                {submitting
                  ? 'Applying...'
                  : confirmAction === 'handoff'
                    ? 'Confirm Handoff'
                    : 'Confirm Latch Release'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
