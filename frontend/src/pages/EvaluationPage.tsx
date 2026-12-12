import { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { fetchEvaluationSummary, fetchModels } from '../services/api';

export function EvaluationPage() {
  const [summary, setSummary] = useState<any>(null);
  const [models, setModels] = useState<any[]>([]);

  useEffect(() => {
    fetchEvaluationSummary().then(setSummary).catch(() => {});
    fetchModels().then(setModels).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-sky-400 font-semibold text-lg">
        <BarChart3 className="w-5 h-5" />
        <h1>Model Registry & Evaluation Summary</h1>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-2 text-sm">
        <p>
          <span className="text-slate-400">Active Model:</span>{' '}
          <span className="font-mono">{summary?.active_model ?? 'cva-mvp-0.1-baseline'}</span>
        </p>
        <p>
          <span className="text-slate-400">Encoder:</span> {summary?.encoder ?? 'WavLM-Base+'}
        </p>
        <p>
          <span className="text-slate-400">Evaluation Status:</span>{' '}
          <span className="text-amber-300">{summary?.metrics?.status ?? 'awaiting_annotated_eval_dataset'}</span>
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <h2 className="font-medium mb-3">Registered Model Versions</h2>
        {models.length === 0 ? (
          <p className="text-xs text-slate-400">No model versions registered in database yet.</p>
        ) : (
          models.map((m) => (
            <div key={m.id} className="text-xs border-b border-slate-800 py-2 flex justify-between">
              <span className="font-mono">{m.version}</span>
              <span>{m.encoder_name}</span>
              <span>{m.is_active ? 'Active' : 'Archived'}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
