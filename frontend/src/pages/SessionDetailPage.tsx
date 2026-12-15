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
  CheckCircle2,
  ArrowLeft,
  Lock,
  Info,
  AlertTriangle,
  Download,
} from 'lucide-react';
import { EnterpriseModal, SafetyBadge } from '../components/ui';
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
    formula: '38-dim Acoustic+F0+Log-Mel MLP (cva-cremad-ravdess-0.3-mlp) across 1000 ms windows (500 ms hop).',
    factors: [
      'Active-speech log-RMS dynamics (6 features) & crest factor',
      'Vectorized FFT autocorrelation pitch F0 & harmonicity (4 features)',
      'Spectral centroid, spread, rolloff, flatness, flux & 16-band Log-Mel contours',
    ],
    threshold: 'Arousal >= 0.60 flags VULNERABLE; Arousal >= 0.75 with Valence <= -0.35 triggers the HUMAN_REVIEW distress latch.',
  },
  minValence: {
    title: 'Minimum Valence (Emotional Positivity)',
    formula: 'Multi-task MLP Valence head clipped to [-0.95, 0.85] across 1000 ms windows.',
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
      'Experimental classes (resignation, evasiveness, cooperation) remain unavailable until annotated',
    ],
    threshold: 'Stressed or Angry states elevate safety to VULNERABLE and restrict CONTINUE.',
  },
  signalPipeline: {
    title: 'Acoustic Signal & Safety Pipeline',
    formula: '16 kHz Mono PCM16 -> Preprocessing -> 38-Dim MLP Inference -> Fail-Closed Safety Kernel.',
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
      'Electric Blue curve: Arousal (0.0 to 1.0)',
      'Turquoise curve: Valence (-1.0 to +1.0)',
      'Dashed coral line (0.75): Distress Arousal Latch Threshold',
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
  const [showArousal, setShowArousal] = useState(true);
  const [showValence, setShowValence] = useState(true);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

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
  const selectedWindow = selectedIdx !== null ? rawPreds[selectedIdx] : null;

  const downloadReport = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      session: detail?.session ?? null,
      safety: detail?.safety ?? null,
      audio_asset: detail?.audio_asset ?? null,
      predictions: rawPreds,
      safety_events: timeline?.safety_events ?? [],
      recommended_actions: timeline?.recommended_actions ?? [],
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${detail?.session?.session_code ?? id}-forensics-report.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 animate-fade-slide">
        <div className="space-y-1">
          <Link to="/dashboard" className="text-[12.5px] text-[#352F27] hover:text-[#F7F6F1] inline-flex items-center gap-1 font-semibold">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Operations Overview
          </Link>
          <h1 className="font-editorial text-[28px] leading-tight font-medium text-[#2F2A24]">
            Session Forensics ·{' '}
            <span className="font-mono text-[#F7F6F1]">{detail?.session?.session_code ?? id}</span>
          </h1>
          <p className="text-[12.5px] text-[#352F27] font-mono">
            Input: {detail?.session?.input_type ?? '—'} · Pipeline: {detail?.session?.status ?? '—'} · Language:{' '}
            {detail?.session?.language ?? 'en-IN'} · Created: {formatTimestamp(detail?.session?.created_at)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SafetyBadge state={safetyState} />
          <button
            type="button"
            onClick={downloadReport}
            className="sr-btn-ivory px-3.5 py-2 text-[12.5px] inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export Report
          </button>
          <button
            onClick={() => openConfirm('handoff')}
            className="sr-btn-espresso px-3.5 py-2 text-[12.5px]"
          >
            Request Handoff
          </button>
          <button
            onClick={() => openConfirm('release')}
            className="sr-btn-espresso px-3.5 py-2 text-[12.5px] inline-flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Release Latch
          </button>
        </div>
      </div>

      {latched && (
        <div className="sr-surface-espresso p-4 flex items-center gap-3 border-[#FFFDF8]/45">
          <Lock className="w-5 h-5 text-[#FFFDF8] shrink-0" />
          <div>
            <p className="text-[13.5px] font-semibold text-[#FFFDF8]">
              Protective Action Active — Adverse Continuation Blocked (CONTINUE Prohibited)
            </p>
            <p className="text-[12.5px] text-[#DECBB2]">
              {detail?.safety?.latch_reason || 'Distress threshold exceeded; requires authorized supervisor release.'}
            </p>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`text-[12.5px] px-4 py-2.5 rounded-xl border font-medium ${
            feedback.type === 'ok'
              ? 'sr-surface-ivory text-[#36261B] border-[#604735]/35'
              : 'sr-surface-espresso text-[#FFFDF8] border-[#FFFDF8]/45'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 6 Voice & Safety Factor Widgets */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { key: 'peakArousal', label: 'Peak Arousal', value: peakArousal },
          { key: 'minValence', label: 'Min Valence', value: minValence },
          { key: 'avgConfidence', label: 'Avg Confidence', value: avgConf },
          { key: 'windowsAnalyzed', label: 'Windows (1s/0.5s)', value: rawPreds.length },
          { key: 'dominantAffect', label: 'Dominant Affect', value: dominantAffect },
          { key: 'signalPipeline', label: 'Signal Spec', value: '16kHz PCM' },
        ].map((m) => (
          <div key={m.key} className="editorial-panel enterprise-card-hover p-4">
            <div className="flex items-center justify-between gap-1">
              <p className="font-heading text-[11px] font-semibold text-[#675E52]">{m.label}</p>
              <button
                type="button"
                aria-label={`Info about ${m.label}`}
                onClick={() => setInfoKey(m.key)}
                className="text-[#675E52] hover:text-[#71836B] transition-colors"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="font-heading text-[22px] font-semibold font-mono mt-1.5 text-[#2F2A24] capitalize">{m.value}</p>
          </div>
        ))}
      </div>

      {/* Arousal & Valence Timeline */}
      <div className="editorial-panel p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-heading font-semibold text-[16px] text-[#2F2A24]">Arousal &amp; Valence Timeline</h2>
            <p className="text-[12px] text-[#675E52]">Click series toggles or inspect window thresholds</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowArousal((v) => !v)}
              className={`px-3 py-1 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1.5 border ${
                showArousal ? 'bg-[#71836B] border-[#71836B] text-[#F7F6F1]' : 'bg-[#EFEDE5] border-[#DCD8CD] text-[#675E52]'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-current" /> Arousal
            </button>
            <button
              type="button"
              onClick={() => setShowValence((v) => !v)}
              className={`px-3 py-1 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1.5 border ${
                showValence ? 'bg-[#4A4238] border-[#4A4238] text-[#F7F6F1]' : 'bg-[#EFEDE5] border-[#DCD8CD] text-[#675E52]'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-current" /> Valence
            </button>
            <button
              type="button"
              onClick={() => setInfoKey('timelineChart')}
              className="text-[12px] text-[#675E52] hover:text-[#71836B] inline-flex items-center gap-1 font-medium ml-1"
            >
              <Info className="w-3.5 h-3.5" /> Formula
            </button>
          </div>
        </div>
        <div className="h-72 editorial-well p-3">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="sessionArousalGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#71836B" stopOpacity={0.34} />
                  <stop offset="95%" stopColor="#71836B" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="sessionValenceGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#A99E8E" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#A99E8E" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#DCD8CD" />
              <XAxis dataKey="time" stroke="#675E52" fontSize={11} />
              <YAxis domain={[-1, 1]} stroke="#675E52" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#F7F6F1',
                  borderColor: '#71836B',
                  color: '#2F2A24',
                  fontSize: '12px',
                  borderRadius: '10px',
                }}
              />
              <ReferenceLine y={0.75} stroke="#4A4238" strokeDasharray="4 4" />
              {showArousal && (
                <Area type="monotone" dataKey="arousal" stroke="#71836B" fill="url(#sessionArousalGrad)" strokeWidth={2.4} />
              )}
              {showValence && (
                <Area type="monotone" dataKey="valence" stroke="#4A4238" fill="url(#sessionValenceGrad)" strokeWidth={2.1} />
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Emotion Breakdown + Interactive Call Risk Strip */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="editorial-panel p-5 space-y-3">
          <div>
            <h2 className="font-heading font-semibold text-[16px] text-[#2F2A24]">Emotion Breakdown (Windows per State)</h2>
            <p className="text-[12px] text-[#675E52]">How many 1-second windows fell into each vocal affect category</p>
          </div>
          <div className="h-48 editorial-well p-2.5">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[
                  { name: 'Calm', count: stateCounts.calm ?? 0 },
                  { name: 'Stressed', count: stateCounts.stressed ?? 0 },
                  { name: 'Angry', count: stateCounts.angry ?? 0 },
                  { name: 'Distressed', count: stateCounts.distressed ?? 0 },
                ]}
                layout="vertical"
                margin={{ left: 12, right: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#DCD8CD" horizontal={false} />
                <XAxis type="number" allowDecimals={false} stroke="#675E52" fontSize={11} />
                <YAxis type="category" dataKey="name" stroke="#2F2A24" fontSize={12} width={78} />
                <Tooltip
                  cursor={{ fill: 'rgba(113, 131, 107, 0.1)' }}
                  contentStyle={{
                    backgroundColor: '#F7F6F1',
                    borderColor: '#71836B',
                    fontSize: '12px',
                    color: '#2F2A24',
                    borderRadius: '10px',
                  }}
                />
                <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                  {['#71836B', '#A99E8E', '#675E52', '#4A4238'].map((c, idx) => (
                    <Cell key={idx} fill={c} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="editorial-panel p-5 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="font-heading font-semibold text-[16px] text-[#2F2A24]">Call Risk Strip (Interactive)</h2>
            <p className="text-[12px] text-[#675E52]">
              Click any 500 ms window block to inspect its exact acoustic scores below
            </p>
          </div>

          {rawPreds.length === 0 ? (
            <p className="text-[12.5px] text-[#675E52]">No prediction windows recorded yet.</p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {rawPreds.map((p, idx) => {
                  const st = String(p.predicted_state || 'calm').toLowerCase();
                  const bg =
                    st === 'distressed'
                      ? 'bg-[#4A4238] border-[#2F2A24]'
                      : st === 'angry'
                        ? 'bg-[#675E52] border-[#4A4238]'
                        : st === 'stressed'
                          ? 'bg-[#A99E8E] border-[#675E52]'
                          : 'bg-[#71836B] border-[#586853]';
                  const isSel = selectedIdx === idx;
                  return (
                    <button
                      key={p.id ?? idx}
                      type="button"
                      onClick={() => setSelectedIdx(isSel ? null : idx)}
                      title={`${(p.window_start_ms / 1000).toFixed(1)}s: ${st.toUpperCase()} | Arousal ${Number(p.arousal).toFixed(2)} | Valence ${Number(p.valence).toFixed(2)} | Conf ${Math.round(Number(p.confidence) * 100)}%`}
                      className={`h-7 w-5 rounded-md border ${bg} transition-transform hover:scale-110 ${
                        isSel ? 'ring-2 ring-[#71836B] ring-offset-1 scale-110' : 'opacity-90 hover:opacity-100'
                      }`}
                    />
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[#4A4238] font-medium">
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#71836B]" /> Calm</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#A99E8E]" /> Stressed</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#675E52]" /> Angry</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#4A4238]" /> Distressed</span>
              </div>

              {selectedWindow ? (
                <div className="editorial-well p-3.5 text-[12px] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[#71836B] font-semibold">
                      Window {(selectedWindow.window_start_ms / 1000).toFixed(1)}s – {(selectedWindow.window_end_ms / 1000).toFixed(1)}s
                    </span>
                    <span className="font-heading uppercase font-bold text-[#2F2A24]">
                      {selectedWindow.predicted_state}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-4 font-mono text-[11.5px] text-[#4A4238]">
                    <span>Arousal: <strong className="text-[#2F2A24]">{Number(selectedWindow.arousal).toFixed(3)}</strong></span>
                    <span>Valence: <strong className="text-[#2F2A24]">{Number(selectedWindow.valence).toFixed(3)}</strong></span>
                    <span>Confidence: <strong className="text-[#71836B]">{Math.round(Number(selectedWindow.confidence) * 100)}%</strong></span>
                  </div>
                </div>
              ) : (
                <div className="editorial-well p-3 text-[12.5px] text-[#2F2A24] leading-relaxed">
                  <strong>Summary:</strong> Across <strong>{rawPreds.length}</strong> analyzed windows, dominant tone was{' '}
                  <strong className="capitalize">{dominantAffect}</strong> with peak arousal{' '}
                  <strong className="font-mono text-[#71836B]">{peakArousal}</strong> and safety status{' '}
                  <strong className="font-mono">{safetyState}</strong>.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Safety Events & Recommended Actions */}
      <div className="grid md:grid-cols-2 gap-6 items-start">
        <div className="sr-surface-beige p-5 space-y-3">
          <h2 className="font-heading font-semibold text-[16px] text-[#36261B]">Append-Only Safety Events</h2>
          {(timeline?.safety_events ?? []).length === 0 ? (
            <p className="text-[12.5px] text-[#4A3527]">No safety transitions recorded.</p>
          ) : (
            (timeline?.safety_events ?? []).map((ev: any) => (
              <div key={ev.id} className="text-[12.5px] border-b border-[#604735]/18 pb-2.5 space-y-1 last:border-b-0">
                <div className="flex justify-between font-medium text-[#36261B]">
                  <span>{ev.event_type}</span>
                  <span className="font-mono text-[#604735] font-semibold text-[12px]">
                    {ev.previous_state} → {ev.new_state}
                  </span>
                </div>
                <p className="text-[#4A3527]">{ev.reason}</p>
                <p className="text-[11px] font-mono text-[#604735]">Timestamp: {formatTimestamp(ev.created_at)}</p>
              </div>
            ))
          )}
        </div>

        <div className="sr-surface-beige p-5 space-y-3">
          <div>
            <h2 className="font-heading font-semibold text-[16px] text-[#36261B]">Recommended Actions</h2>
            <p className="text-[12px] text-[#4A3527]">
              Acknowledge or complete each protective directive generated by the safety kernel
            </p>
          </div>
          {(timeline?.recommended_actions ?? []).length === 0 ? (
            <p className="text-[12.5px] text-[#4A3527]">No action directives generated yet.</p>
          ) : (
            <div className="space-y-3">
              {(timeline?.recommended_actions ?? []).map((act: any) => (
                <div key={act.id} className="text-[12.5px] border-b border-[#604735]/18 pb-2.5 space-y-1.5 last:border-b-0">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-[#36261B]">{act.action}</span>
                      <p className="text-[#4A3527]">{act.reason}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-full border text-[11px] font-medium ${
                          act.status === 'completed'
                            ? 'bg-[#604735] text-[#FFFDF8] border-[#FFFDF8]/25'
                            : act.status === 'acknowledged'
                              ? 'bg-[#FFFDF8] text-[#604735] border-[#604735]/35'
                              : 'sr-inset-beige text-[#36261B]'
                        }`}
                      >
                        {act.status}
                      </span>
                      {act.status === 'pending' && (
                        <button
                          onClick={() => handleActionStatus(act.id, 'acknowledged')}
                          className="sr-btn-espresso px-2.5 py-1 text-[11px]"
                        >
                          Acknowledge
                        </button>
                      )}
                      {act.status !== 'completed' && (
                        <button
                          onClick={() => handleActionStatus(act.id, 'completed')}
                          className="sr-btn-ivory px-2.5 py-1 text-[11px]"
                        >
                          Complete
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-[#604735]">
                    <span>Created: {formatTimestamp(act.created_at)}</span>
                    <span>
                      Duration:{' '}
                      <strong className="text-[#36261B]">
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
      <EnterpriseModal
        open={Boolean(activeInfo)}
        onClose={() => setInfoKey(null)}
        title={activeInfo?.title ?? ''}
        icon={<Info className="w-5 h-5 text-[#604735]" />}
      >
        {activeInfo && (
          <>
            <div className="sr-inset-espresso p-3 text-[12px] font-mono text-[#FFFDF8]">
              {activeInfo.formula}
            </div>
            <div className="space-y-1.5">
              <p className="text-[12px] font-semibold text-[#36261B]">Factors Applied:</p>
              <ul className="list-disc pl-5 space-y-1 text-[12.5px] text-[#4A3527]">
                {activeInfo.factors.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
            <div className="sr-inset-beige p-3 text-[12px] text-[#36261B]">
              <strong>Safety Threshold Rule:</strong> {activeInfo.threshold}
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setInfoKey(null)}
                className="sr-btn-espresso px-4 py-2 text-[12.5px]"
              >
                Close
              </button>
            </div>
          </>
        )}
      </EnterpriseModal>

      {/* State-Change Confirmation Modal */}
      <EnterpriseModal
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        title={confirmAction === 'handoff' ? 'Confirm Human Handoff' : 'Confirm Safety Latch Release'}
        icon={<AlertTriangle className="w-5 h-5 text-[#604735]" />}
      >
        {confirmAction && (
          <>
            <p className="text-[13px] text-[#4A3527]">
              {confirmAction === 'handoff'
                ? `This will escalate session ${detail?.session?.session_code ?? id} into the human review queue (${safetyState} → HUMAN_REVIEW).`
                : `This will clear the distress latch (${safetyState} → NORMAL) and re-enable CONTINUE. Only Admin/Supervisor roles are authorized.`}
            </p>
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-[#36261B]">Audit Reason / Notes</label>
              <textarea
                rows={3}
                value={modalReason}
                onChange={(e) => setModalReason(e.target.value)}
                className="w-full rounded-xl sr-inset-beige p-2.5 text-[13px] text-[#36261B] focus:outline-none focus:ring-2 focus:ring-[#604735]/40"
              />
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="sr-btn-ivory px-4 py-2 text-[12.5px]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting || !modalReason.trim()}
                onClick={executeConfirmedAction}
                className="sr-btn-espresso px-4 py-2 text-[12.5px] disabled:opacity-50"
              >
                {submitting
                  ? 'Applying...'
                  : confirmAction === 'handoff'
                    ? 'Confirm Handoff'
                    : 'Confirm Latch Release'}
              </button>
            </div>
          </>
        )}
      </EnterpriseModal>
    </div>
  );
}
