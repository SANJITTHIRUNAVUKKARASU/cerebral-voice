import { useState } from 'react';
import { Mic, Square, ShieldAlert, Radio, ArrowRight, Volume2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AreaChart, Area, ResponsiveContainer, YAxis } from 'recharts';
import { createSession, getStreamToken } from '../services/api';
import { useAudioStream } from '../hooks/useAudioStream';

export function LiveMicRecorder({ onUpdated }: { onUpdated?: () => void }) {
  const {
    isStreaming,
    error,
    predictions,
    waveform,
    inputLevel,
    chunkCount,
    elapsedSeconds,
    start,
    stop,
  } = useAudioStream();

  const [localError, setLocalError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [activeSession, setActiveSession] = useState<{ id: string; code: string } | null>(null);

  const handleStart = async () => {
    setLocalError(null);
    setStarting(true);
    try {
      const session = await createSession('microphone');
      setActiveSession({ id: session.id, code: session.session_code });
      const token = await getStreamToken(session.id);
      await start(session.id, token);
      onUpdated?.();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not start live stream');
    } finally {
      setStarting(false);
    }
  };

  const handleStop = () => {
    stop();
    onUpdated?.();
  };

  const displayError = localError || error;
  const latest = predictions[predictions.length - 1];
  const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
  const secs = String(elapsedSeconds % 60).padStart(2, '0');

  const sparkData = predictions.slice(-20).map((p, idx) => ({
    idx,
    arousal: p.arousal,
  }));

  const probs = latest?.probabilities ?? {
    calm: 0,
    stressed: 0,
    angry: 0,
    distressed: 0,
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col justify-between space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`p-2 rounded-lg border ${
              isStreaming
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-400 animate-pulse'
                : 'bg-sky-500/10 border-sky-500/20 text-sky-400'
            }`}
          >
            <Mic className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-sm text-slate-100">Live Microphone Stream</h2>
              {isStreaming && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                  <Radio className="w-2.5 h-2.5 animate-pulse" /> LIVE · {mins}:{secs}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {activeSession ? `Session ${activeSession.code} · ` : ''}16 kHz Mono PCM16 · Seq #{chunkCount}
            </p>
          </div>
        </div>

        {!isStreaming ? (
          <button
            disabled={starting}
            onClick={handleStart}
            className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors shrink-0"
          >
            <Mic className="w-3.5 h-3.5" /> {starting ? 'Connecting...' : 'Start Stream'}
          </button>
        ) : (
          <button
            onClick={handleStop}
            className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors shrink-0"
          >
            <Square className="w-3.5 h-3.5" /> Stop Stream
          </button>
        )}
      </div>

      {displayError && (
        <div className="text-xs px-3 py-2 rounded-md bg-rose-500/10 border border-rose-500/30 text-rose-300 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" /> {displayError}
          </span>
          {displayError.toLowerCase().includes('sign in') && (
            <Link to="/login" className="underline text-emerald-300 shrink-0">
              Sign in
            </Link>
          )}
        </div>
      )}

      {/* Live Voice Waveform & VU Meter */}
      <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-3 space-y-2.5">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5 text-sky-400" /> Voice Activity & Waveform
          </span>
          <span className="font-mono text-slate-300">Input Level: {inputLevel}%</span>
        </div>

        <div className="h-14 flex items-end gap-1 px-1">
          {waveform.map((heightPct, idx) => (
            <div
              key={idx}
              className={`flex-1 rounded-t transition-all duration-75 ${
                isStreaming
                  ? latest?.latched
                    ? 'bg-rose-400'
                    : heightPct > 65
                      ? 'bg-amber-400'
                      : 'bg-sky-400'
                  : 'bg-slate-800'
              }`}
              style={{ height: `${heightPct}%` }}
            />
          ))}
        </div>

        <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-75 ${
              inputLevel > 75 ? 'bg-rose-500' : inputLevel > 40 ? 'bg-amber-400' : 'bg-emerald-400'
            }`}
            style={{ width: `${inputLevel}%` }}
          />
        </div>
      </div>

      {/* Live Affect Metrics + Sparkline */}
      <div className="grid grid-cols-5 gap-2.5 bg-slate-950/80 p-3 rounded-lg border border-slate-800 text-xs items-center">
        <div>
          <span className="text-slate-500 block text-[10px]">Arousal</span>
          <span className="font-mono font-semibold text-sm text-emerald-400">
            {latest ? latest.arousal.toFixed(2) : '—'}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block text-[10px]">Valence</span>
          <span className="font-mono font-semibold text-sm text-sky-400">
            {latest ? latest.valence.toFixed(2) : '—'}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block text-[10px]">Affect</span>
          <span className="font-semibold text-sm capitalize text-slate-200">
            {latest ? latest.state : 'Idle'}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block text-[10px]">Safety</span>
          <span className={`font-semibold text-xs ${latest?.latched ? 'text-rose-400' : 'text-amber-300'}`}>
            {latest ? latest.safety_state : 'NORMAL'}
          </span>
        </div>
        <div className="h-10">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkData.length ? sparkData : [{ idx: 0, arousal: 0 }]}>
              <YAxis domain={[0, 1]} hide />
              <Area type="monotone" dataKey="arousal" stroke="#38bdf8" fill="#38bdf833" strokeWidth={1.5} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Live Class Probabilities */}
      <div className="grid grid-cols-4 gap-2 text-[11px]">
        {(['calm', 'stressed', 'angry', 'distressed'] as const).map((cls) => {
          const pct = Math.round((probs[cls] ?? 0) * 100);
          return (
            <div key={cls} className="space-y-1">
              <div className="flex justify-between text-slate-400">
                <span className="capitalize">{cls}</span>
                <span className="font-mono text-slate-300">{pct}%</span>
              </div>
              <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full ${cls === 'distressed' || cls === 'angry' ? 'bg-rose-400' : cls === 'stressed' ? 'bg-amber-400' : 'bg-emerald-400'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-800/80">
        <span>
          Windows: <strong className="text-slate-200">{predictions.length}</strong>
          {latest ? ` · Conf ${(latest.confidence * 100).toFixed(0)}%` : ''}
        </span>
        <div className="flex items-center gap-2">
          {latest?.allowed_actions.map((act) => (
            <span key={act} className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700 font-mono text-[10px]">
              {act}
            </span>
          ))}
          {activeSession && (
            <Link to={`/sessions/${activeSession.id}`} className="text-sky-400 hover:text-sky-300 inline-flex items-center gap-0.5 font-medium">
              Forensics <ArrowRight className="w-3 h-3" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
