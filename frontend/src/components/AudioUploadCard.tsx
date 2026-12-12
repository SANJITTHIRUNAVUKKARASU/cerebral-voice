import { useState } from 'react';
import { Upload, Headphones, CheckCircle2 } from 'lucide-react';
import { createSession, uploadSessionAudio } from '../services/api';

export function AudioUploadCard({ onUploaded }: { onUploaded: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [sampleRate, setSampleRate] = useState<8000 | 16000>(16000);
  const [status, setStatus] = useState<string>('');
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    setIsError(false);
    setStatus('Creating consented session & queuing WAV...');
    try {
      const session = await createSession('upload');
      await uploadSessionAudio(session.id, file, sampleRate);
      setStatus(`Queued ${session.session_code} (${(file.size / 1024).toFixed(1)} KB @ ${sampleRate} Hz)`);
      setFile(null);
      onUploaded();
    } catch (err) {
      setIsError(true);
      setStatus(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-800/90 hud-card p-5 flex flex-col justify-between space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="font-semibold text-base text-slate-100">Batch Recording Upload</h2>
          <p className="text-xs text-slate-400">WAV (8 kHz telephony or 16 kHz wideband)</p>
        </div>
        <select
          value={sampleRate}
          onChange={(e) => setSampleRate(Number(e.target.value) as 8000 | 16000)}
          className="rounded-md bg-[#070b13] border border-slate-700 px-2.5 py-1 text-xs text-slate-200 font-mono"
        >
          <option value={16000}>16 kHz</option>
          <option value={8000}>8 kHz</option>
        </select>
      </div>

      <label className="border border-dashed border-slate-700/80 hover:border-sky-400/50 rounded-lg py-6 px-4 flex flex-col items-center justify-center text-center gap-2 cursor-pointer bg-[#060911] transition-colors">
        <Headphones className="w-7 h-7 text-slate-400" />
        <div>
          <p className="text-xs font-medium text-slate-200 truncate max-w-xs">
            {file ? file.name : 'Select a .wav audio recording...'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {file ? `${(file.size / 1024).toFixed(1)} KB · Ready to queue` : 'Max 50 MB · Mono or Stereo WAV'}
          </p>
        </div>
        <input
          type="file"
          accept=".wav,audio/wav"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="hidden"
        />
      </label>

      <div className="flex items-center justify-between gap-3 pt-1">
        <span className="text-xs text-emerald-400 flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5" /> Consent confirmed
        </span>
        <button
          disabled={!file || loading}
          onClick={handleUpload}
          className="px-4 py-2 rounded-md bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/60 disabled:opacity-40 text-xs font-semibold text-emerald-300 inline-flex items-center gap-1.5 transition-colors"
        >
          <Upload className="w-3.5 h-3.5" /> {loading ? 'Queuing...' : 'Upload & Analyze'}
        </button>
      </div>

      {status && (
        <p className={`text-xs px-3 py-2 rounded-md border ${isError ? 'bg-rose-500/10 border-rose-500/30 text-rose-300' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'}`}>
          {status}
        </p>
      )}
    </div>
  );
}
