import { useState } from 'react';
import { Mic, Square, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { createSession, getStreamToken } from '../services/api';
import { useAudioStream } from '../hooks/useAudioStream';

export function LiveMicRecorder({ onUpdated }: { onUpdated?: () => void }) {
  const { isStreaming, error, predictions, start, stop } = useAudioStream();
  const [localError, setLocalError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const handleStart = async () => {
    setLocalError(null);
    setStarting(true);
    try {
      const session = await createSession('microphone');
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

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col justify-between space-y-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2.5">
          <div className={`p-2 rounded-lg border ${isStreaming ? 'bg-rose-500/15 border-rose-500/40 text-rose-400' : 'bg-sky-500/10 border-sky-500/20 text-sky-400'}`}>
            <Mic className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-semibold text-sm text-slate-100">Live Microphone Stream</h2>
            <p className="text-xs text-slate-400">16 kHz Mono PCM16 · 500 ms chunks</p>
          </div>
        </div>

        {!isStreaming ? (
          <button
            disabled={starting}
            onClick={handleStart}
            className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors"
          >
            <Mic className="w-3.5 h-3.5" /> {starting ? 'Starting...' : 'Start Stream'}
          </button>
        ) : (
          <button
            onClick={handleStop}
            className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors"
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

      <div className="grid grid-cols-4 gap-2.5 bg-slate-950/80 p-3.5 rounded-lg border border-slate-800 text-xs">
        <div>
          <span className="text-slate-500 block text-[11px]">Arousal</span>
          <span className="font-mono font-semibold text-sm text-emerald-400">
            {latest ? latest.arousal.toFixed(2) : '—'}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block text-[11px]">Valence</span>
          <span className="font-mono font-semibold text-sm text-sky-400">
            {latest ? latest.valence.toFixed(2) : '—'}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block text-[11px]">Affect State</span>
          <span className="font-semibold text-sm capitalize text-slate-200">
            {latest ? latest.state : 'Idle'}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block text-[11px]">Safety Latch</span>
          <span className={`font-semibold text-sm ${latest?.latched ? 'text-rose-400' : 'text-amber-300'}`}>
            {latest ? latest.safety_state : 'NORMAL'}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>Windows processed: <strong className="text-slate-200">{predictions.length}</strong></span>
        {latest && (
          <div className="flex items-center gap-1.5">
            {latest.allowed_actions.map((act) => (
              <span key={act} className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700 font-mono text-[10px]">
                {act}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
