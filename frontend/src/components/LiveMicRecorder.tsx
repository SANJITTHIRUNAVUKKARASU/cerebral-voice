import { useEffect, useState } from 'react';
import { Mic, Square, ShieldAlert, ArrowRight, Radio, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { createSession, getStreamToken } from '../services/api';
import { useAudioStream } from '../hooks/useAudioStream';
import type { PredictionPoint } from '../types/api';

export function LiveMicRecorder({
  onUpdated,
  onLivePredictions,
}: {
  onUpdated?: () => void;
  onLivePredictions?: (preds: PredictionPoint[]) => void;
}) {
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
  const [completedSession, setCompletedSession] = useState<{ id: string; code: string } | null>(null);

  useEffect(() => {
    if (predictions.length > 0) {
      onLivePredictions?.(predictions);
    }
  }, [predictions, onLivePredictions]);

  const handleStart = async () => {
    setLocalError(null);
    setCompletedSession(null);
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
    if (activeSession) setCompletedSession(activeSession);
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
    <div className="editorial-panel p-6 flex flex-col justify-between space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-heading font-semibold text-[17px] text-[#2F2A24]">Live Microphone Stream</h2>
            {isStreaming ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#71836B] text-[#F7F6F1] font-mono">
                <Radio className="w-3 h-3 animate-pulse" /> LIVE · {mins}:{secs}
              </span>
            ) : (
              <span className="font-mono text-[10.5px] px-2.5 py-0.5 rounded-full bg-[#EFEDE5] text-[#675E52] border border-[#DCD8CD]">
                STANDBY
              </span>
            )}
          </div>
          <p className="text-[12px] text-[#675E52] font-mono mt-1">
            {activeSession ? `${activeSession.code} · ` : ''}16 kHz Mono PCM16 · Seq #{chunkCount}
          </p>
        </div>

        {!isStreaming ? (
          <button
            disabled={starting}
            onClick={handleStart}
            className="btn-sage px-4 py-2 text-[12.5px] inline-flex items-center gap-2 shrink-0 disabled:opacity-50"
          >
            <Mic className="w-4 h-4" /> {starting ? 'Connecting...' : 'Start Live Stream'}
          </button>
        ) : (
          <button
            onClick={handleStop}
            className="px-4 py-2 rounded-xl bg-[#4A4238] hover:bg-[#2F2A24] text-[#F7F6F1] text-[12.5px] font-semibold inline-flex items-center gap-2 shrink-0 transition-colors"
          >
            <Square className="w-3.5 h-3.5 fill-current" /> Stop Stream
          </button>
        )}
      </div>

      {displayError && (
        <div className="text-[12px] px-3.5 py-2.5 rounded-xl bg-[#4A4238] text-[#F7F6F1] flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" /> {displayError}
          </span>
          {displayError.toLowerCase().includes('sign in') && (
            <Link to="/login" className="underline font-semibold shrink-0">
              Sign in
            </Link>
          )}
        </div>
      )}

      {completedSession && !isStreaming && (
        <div className="text-[12px] px-4 py-2.5 rounded-xl bg-[#71836B]/12 border border-[#71836B]/30 text-[#2F2A24] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-[#71836B]" /> Stream completed for{' '}
            <strong className="font-mono">{completedSession.code}</strong> ({predictions.length} windows)
          </span>
          <Link
            to={`/sessions/${completedSession.id}`}
            className="font-heading font-semibold text-[#71836B] hover:underline inline-flex items-center gap-1 shrink-0"
          >
            Inspect Analysis <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Dedicated Animated Microphone + Acoustic Waveform */}
      <div className="editorial-well p-4 flex flex-col sm:flex-row items-center gap-5">
        {/* Separate Animated Mic Visual */}
        <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
          <div
            className={`absolute inset-0 rounded-full border-2 transition-all duration-150 ${
              isStreaming ? 'border-[#71836B]/45 animate-ping' : 'border-[#DCD8CD]'
            }`}
            style={{ animationDuration: '2.2s' }}
          />
          <div
            className="absolute inset-2 rounded-full border border-[#71836B]/50 transition-transform duration-100"
            style={{
              transform: `scale(${isStreaming ? 1 + (inputLevel / 100) * 0.22 : 1})`,
              backgroundColor: isStreaming ? 'rgba(113, 131, 107, 0.14)' : 'rgba(247, 246, 241, 0.7)',
            }}
          />
          <div
            className={`relative w-16 h-16 rounded-full flex flex-col items-center justify-center border transition-all duration-150 shadow-sm ${
              isStreaming
                ? 'bg-[#71836B] border-[#586853] text-[#F7F6F1]'
                : 'bg-[#F7F6F1] border-[#DCD8CD] text-[#4A4238]'
            }`}
            style={{
              transform: `scale(${isStreaming ? 1 + (inputLevel / 100) * 0.12 : 1})`,
            }}
          >
            <Mic className={`w-6 h-6 ${isStreaming ? 'animate-pulse' : ''}`} />
            <span className="font-mono text-[9.5px] font-semibold mt-0.5">
              {isStreaming ? `${inputLevel}%` : 'READY'}
            </span>
          </div>
        </div>

        {/* Waveform Strip */}
        <div className="flex-1 w-full space-y-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-heading font-semibold uppercase tracking-wider text-[#71836B]">
              {isStreaming ? 'Live Acoustic Waveform' : 'Ready for Microphone Input'}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[#675E52]">Input Level</span>
              <div className="w-20 h-1.5 bg-[#DCD8CD] rounded-full overflow-hidden">
                <div
                  className="h-full transition-all duration-75 rounded-full bg-[#71836B]"
                  style={{ width: `${inputLevel}%` }}
                />
              </div>
              <span className="font-mono text-[#2F2A24] w-8 text-right">{inputLevel}%</span>
            </div>
          </div>

          <div className="h-20 flex items-center justify-between gap-1 px-2 relative rounded-lg bg-[#F7F6F1] border border-[#DCD8CD]">
            <div className="absolute inset-x-0 top-1/2 h-px bg-[#DCD8CD]" />
            {waveform.map((heightPct, idx) => {
              const sym = isStreaming ? Math.max(12, heightPct) : 10;
              return (
                <div key={idx} className="flex-1 h-full flex flex-col items-center justify-center z-10">
                  <div
                    className={`w-full max-w-[6px] rounded-full transition-all duration-75 ${
                      isStreaming ? (latest?.latched ? 'bg-[#4A4238]' : 'bg-[#71836B]') : 'bg-[#A99E8E]/55'
                    }`}
                    style={{ height: `${sym}%` }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Telemetry Readouts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[12px]">
        <div className="editorial-well px-3 py-2">
          <span className="text-[10px] uppercase tracking-wider text-[#675E52] block font-semibold">Affect</span>
          <span className="font-heading font-semibold text-[#2F2A24] capitalize text-[13.5px]">
            {latest?.state ?? 'IDLE'}
          </span>
        </div>
        <div className="editorial-well px-3 py-2">
          <span className="text-[10px] uppercase tracking-wider text-[#675E52] block font-semibold">Safety</span>
          <span className={`font-mono font-semibold text-[12.5px] ${latest?.latched ? 'text-[#2F2A24]' : 'text-[#71836B]'}`}>
            {latest?.safety_state ?? 'NORMAL'} {latest?.latched ? '[LATCH]' : ''}
          </span>
        </div>
        <div className="editorial-well px-3 py-2">
          <span className="text-[10px] uppercase tracking-wider text-[#675E52] block font-semibold">Arousal</span>
          <span className="font-mono font-semibold text-[#2F2A24] text-[13.5px]">
            {latest ? latest.arousal.toFixed(2) : '—'}
          </span>
        </div>
        <div className="editorial-well px-3 py-2">
          <span className="text-[10px] uppercase tracking-wider text-[#675E52] block font-semibold">Valence</span>
          <span className="font-mono font-semibold text-[#2F2A24] text-[13.5px]">
            {latest ? latest.valence.toFixed(2) : '—'}
          </span>
        </div>
      </div>

      {/* Emotion Breakdown Bars */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {(['calm', 'stressed', 'angry', 'distressed'] as const).map((k) => {
          const pct = Math.round((probs[k] ?? 0) * 100);
          return (
            <div key={k} className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="capitalize text-[#4A4238] font-medium">{k}</span>
                <span className="font-mono font-semibold text-[#2F2A24]">{pct}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#DCD8CD] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    k === 'distressed' || k === 'angry' ? 'bg-[#4A4238]' : 'bg-[#71836B]'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
