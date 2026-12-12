import { useState } from 'react';
import { Upload, FileAudio, CheckCircle2 } from 'lucide-react';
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
    setStatus('Creating consented session & queuing WAV for AI inference...');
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
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col justify-between space-y-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <Upload className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-semibold text-sm text-slate-100">Batch Recording Upload</h2>
            <p className="text-xs text-slate-400">WAV (8 kHz telephony or 16 kHz wideband)</p>
          </div>
        </div>
        <select
          value={sampleRate}
          onChange={(e) => setSampleRate(Number(e.target.value) as 8000 | 16000)}
          className="rounded-md bg-slate-950 border border-slate-700 px-2.5 py-1 text-xs text-slate-200"
        >
          <option value={16000}>16 kHz</option>
          <option value={8000}>8 kHz</option>
        </select>
      </div>

      <label className="border border-dashed border-slate-700 hover:border-emerald-500/50 rounded-lg p-4 flex items-center gap-3 cursor-pointer bg-slate-950/50 transition-colors">
        <FileAudio className="w-6 h-6 text-slate-400 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-slate-200 truncate">
            {file ? file.name : 'Select a .wav audio recording...'}
          </p>
          <p className="text-[11px] text-slate-500">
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

      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] text-slate-500 flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Consent confirmed
        </span>
        <button
          disabled={!file || loading}
          onClick={handleUpload}
          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs font-semibold text-white transition-colors"
        >
          {loading ? 'Queuing...' : 'Upload & Analyze'}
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
