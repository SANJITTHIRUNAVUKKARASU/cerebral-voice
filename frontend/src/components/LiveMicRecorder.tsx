import { Mic, Square } from 'lucide-react';
import { createSession, getStreamToken } from '../services/api';
import { useAudioStream } from '../hooks/useAudioStream';

export function LiveMicRecorder() {
  const { isStreaming, error, predictions, start, stop } = useAudioStream();

  const handleStart = async () => {
    const session = await createSession('microphone');
    const token = await getStreamToken(session.id);
    await start(session.id, token);
  };

  const latest = predictions[predictions.length - 1];

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-medium text-slate-100">
          <Mic className="w-5 h-5 text-sky-400" />
          <h2>Live Microphone Stream (16 kHz PCM)</h2>
        </div>
        {!isStreaming ? (
          <button
            onClick={handleStart}
            className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-sm font-medium text-white flex items-center gap-1.5"
          >
            <Mic className="w-4 h-4" /> Start Live Capture
          </button>
        ) : (
          <button
            onClick={stop}
            className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-sm font-medium text-white flex items-center gap-1.5"
          >
            <Square className="w-4 h-4" /> Stop
          </button>
        )}
      </div>

      {error && <p className="text-xs text-rose-400">{error}</p>}

      {latest && (
        <div className="grid grid-cols-3 gap-3 text-sm bg-slate-950/70 p-3 rounded-lg border border-slate-800">
          <div>
            <span className="text-slate-400 block text-xs">Arousal</span>
            <span className="font-mono font-semibold">{latest.arousal.toFixed(2)}</span>
          </div>
          <div>
            <span className="text-slate-400 block text-xs">Valence</span>
            <span className="font-mono font-semibold">{latest.valence.toFixed(2)}</span>
          </div>
          <div>
            <span className="text-slate-400 block text-xs">Safety State</span>
            <span className="font-semibold text-amber-300">{latest.safety_state}</span>
          </div>
        </div>
      )}
    </div>
  );
}
