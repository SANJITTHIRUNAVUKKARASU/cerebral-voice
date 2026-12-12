import { useState } from 'react';
import { Mic, Square, ShieldAlert, Radio, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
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

  const probs = latest?.probabilities ?? {
    calm: 0,
    stressed: 0,
    angry: 0,
    distressed: 0,
  };

  return (
    <div className="rounded-xl border border-slate-800/90 hud-card p-5 flex flex-col justify-between space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-base text-slate-100">Live Microphone Stream</h2>
            {isStreaming && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                <Radio className="w-2.5 h-2.5 animate-pulse" /> LIVE · {mins}:{secs}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 font-mono">
            {activeSession ? `${activeSession.code} · ` : ''}16 kHz Mono PCM16 · Seq #{chunkCount}
          </p>
        </div>

        {!isStreaming ? (
          <button
            disabled={starting}
            onClick={handleStart}
            className="px-4 py-2 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/60 disabled:opacity-50 text-xs font-semibold tracking-wider uppercase text-sky-200 flex items-center gap-1.5 transition-colors shadow-[0_0_12px_rgba(56,189,248,0.18)] shrink-0"
          >
            <Mic className="w-3.5 h-3.5" /> {starting ? 'Connecting...' : 'Start Live Stream'}
          </button>
        ) : (
          <button
            onClick={handleStop}
            className="px-4 py-2 rounded-md bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/60 text-xs font-semibold tracking-wider uppercase text-rose-200 flex items-center gap-1.5 transition-colors shrink-0"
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

      {/* Mirrored Dual-Sided Cyan Waveform & Input Level */}
      <div className="rounded-lg bg-[#050912] border border-slate-800/80 p-3 space-y-2">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>Voice Activity &amp; Waveform</span>
          <div className="flex items-center gap-2">
            <span>Input Level:</span>
            <div className="w-20 h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${
                  inputLevel > 75 ? 'bg-rose-400' : inputLevel > 40 ? 'bg-amber-400' : 'bg-sky-400'
                }`}
                style={{ width: `${inputLevel}%` }}
              />
            </div>
            <span className="font-mono text-slate-200">{inputLevel}%</span>
          </div>
        </div>

        <div className="h-16 flex items-center justify-between gap-[3px] px-2 relative bg-[linear-gradient(to_right,rgba(30,41,59,0.22)_1px,transparent_1px),linear-gradient(to_bottom,rgba(30,41,59,0.22)_1px,transparent_1px)] bg-[size:14px_14px] rounded overflow-hidden">
          <div className="absolute inset-x-0 top-1/2 h-px bg-sky-400/35" />
          {waveform.map((heightPct, idx) => {
            const sym = isStreaming ? Math.max(12, heightPct) : Math.max(10, Math.round(18 + Math.sin(idx * 0.7) * 14));
            return (
              <div key={idx} className="flex-1 h-full flex flex-col items-center justify-center gap-[1px]">
                <div
                  className={`w-full rounded-t-full transition-all duration-75 ${
                    isStreaming
                      ? latest?.latched
                        ? 'bg-rose-400 shadow-[0_0_6px_rgba(244,63,94,0.65)]'
                        : 'bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.55)]'
                      : 'bg-sky-500/35'
                  }`}
                  style={{ height: `${sym / 2}%` }}
                />
                <div
                  className={`w-full rounded-b-full transition-all duration-75 ${
                    isStreaming
                      ? latest?.latched
                        ? 'bg-rose-500/70'
                        : 'bg-cyan-400/70'
                      : 'bg-sky-500/20'
                  }`}
                  style={{ height: `${sym / 2}%` }}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* 4 Horizontal Status Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div className="rounded-md bg-[#070b14] border border-slate-800 px-2.5 py-2 text-center">
          <span className="text-slate-400">Affect: </span>
          <span className="font-mono font-semibold uppercase text-sky-300">
            {latest ? latest.state : 'IDLE'}
          </span>
        </div>
        <div
          className={`rounded-md px-2.5 py-2 text-center border ${
            latest?.latched
              ? 'bg-rose-500/15 border-rose-500/50 text-rose-300'
              : 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
          }`}
        >
          <span>Safety: </span>
          <span className="font-mono font-semibold">{latest ? latest.safety_state : 'NORMAL'} [•]</span>
        </div>
        <div className="rounded-md bg-[#070b14] border border-slate-800 px-2.5 py-2 text-center">
          <span className="text-slate-400">Arousal: </span>
          <span className="font-mono font-semibold text-slate-100">
            {latest ? latest.arousal.toFixed(2) : '—'}
          </span>
        </div>
        <div className="rounded-md bg-[#070b14] border border-slate-800 px-2.5 py-2 text-center">
          <span className="text-slate-400">Valence: </span>
          <span className="font-mono font-semibold text-slate-100">
            {latest ? latest.valence.toFixed(2) : '—'}
          </span>
        </div>
      </div>

      {/* Probabilities & Windows Row */}
      <div className="grid grid-cols-5 gap-2.5 text-[11px] items-center pt-1">
        {(['calm', 'stressed', 'angry', 'distressed'] as const).map((cls) => {
          const pct = Math.round((probs[cls] ?? 0) * 100);
          return (
            <div key={cls} className="space-y-1">
              <div className="flex justify-between text-slate-400">
                <span className="capitalize">{cls}:</span>
                <span className="font-mono text-slate-200">{pct}%</span>
              </div>
              <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full ${
                    cls === 'distressed' || cls === 'angry'
                      ? 'bg-rose-400'
                      : cls === 'stressed'
                        ? 'bg-amber-400'
                        : 'bg-emerald-400'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
        <div className="text-right font-mono text-slate-400">
          Windows: <strong className="text-slate-100">{predictions.length}</strong>
          {activeSession && (
            <Link to={`/sessions/${activeSession.id}`} className="block text-sky-400 hover:text-sky-300 text-[10px]">
              Forensics <ArrowRight className="w-2.5 h-2.5 inline" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
