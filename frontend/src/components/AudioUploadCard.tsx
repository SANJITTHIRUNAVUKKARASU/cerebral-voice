import { useState } from 'react';
import { Upload } from 'lucide-react';
import { createSession, uploadSessionAudio } from '../services/api';

export function AudioUploadCard({ onUploaded }: { onUploaded: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    setStatus('Creating session & uploading WAV...');
    try {
      const session = await createSession('upload');
      await uploadSessionAudio(session.id, file, 16000);
      setStatus(`Queued session ${session.session_code} for AI processing.`);
      setFile(null);
      onUploaded();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
      <div className="flex items-center gap-2 font-medium text-slate-100">
        <Upload className="w-5 h-5 text-emerald-400" />
        <h2>Upload Recording (WAV)</h2>
      </div>
      <input
        type="file"
        accept=".wav,audio/wav"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        className="block w-full text-sm text-slate-300 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700"
      />
      <button
        disabled={!file || loading}
        onClick={handleUpload}
        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-sm font-medium text-white"
      >
        {loading ? 'Uploading...' : 'Analyze WAV'}
      </button>
      {status && <p className="text-xs text-slate-300">{status}</p>}
    </div>
  );
}
