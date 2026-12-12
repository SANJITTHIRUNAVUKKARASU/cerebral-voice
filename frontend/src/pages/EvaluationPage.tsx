import { useEffect, useState } from 'react';
import { BarChart3, Cpu, ShieldCheck } from 'lucide-react';
import { fetchEvaluationSummary, fetchModels } from '../services/api';

export function EvaluationPage() {
  const [summary, setSummary] = useState<any>(null);
  const [models, setModels] = useState<any[]>([]);

  useEffect(() => {
    fetchEvaluationSummary().then(setSummary).catch(() => {});
    fetchModels().then(setModels).catch(() => {});
  }, []);

  const metrics = summary?.metrics ?? {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-sky-400" />
          Model Governance & Evaluation Benchmarks
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Speaker-independent affect evaluation, matched-text content invariance, and CPU inference latency
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: 'Macro-F1', value: metrics.macro_f1 ?? 'Pending Eval' },
          { label: 'Arousal MAE', value: metrics.arousal_mae ?? 'Pending Eval' },
          { label: 'Valence MAE', value: metrics.valence_mae ?? 'Pending Eval' },
          { label: 'Matched-Text Delta', value: metrics.matched_text_delta ?? 'Pending Eval' },
          { label: 'p95 Latency', value: metrics.p95_latency_ms ? `${metrics.p95_latency_ms} ms` : 'Pending Eval' },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <p className="text-xs text-slate-400">{card.label}</p>
            <p className="text-lg font-bold font-mono mt-1 text-slate-100">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3">
          <Cpu className="w-5 h-5 text-emerald-400" />
          <div>
            <p className="font-semibold text-slate-100">
              Active Model: <span className="font-mono text-emerald-400">{summary?.active_model ?? 'cva-mvp-0.1-baseline'}</span>
            </p>
            <p className="text-slate-400">Encoder: {summary?.encoder ?? 'WavLM-Base+'} · Runtime: ONNX CPU / Baseline</p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/30 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" /> {metrics.status ?? 'awaiting_annotated_eval_dataset'}
        </span>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 font-semibold text-sm text-slate-100">
          Registered Model Versions
        </div>
        {models.length === 0 ? (
          <p className="p-5 text-xs text-slate-400">No model versions registered in PostgreSQL yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/70 text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3">Version</th>
                <th className="px-5 py-3">Encoder</th>
                <th className="px-5 py-3">Checksum</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {models.map((m) => (
                <tr key={m.id}>
                  <td className="px-5 py-3 font-mono text-emerald-400">{m.version}</td>
                  <td className="px-5 py-3 text-slate-300">{m.encoder_name}</td>
                  <td className="px-5 py-3 font-mono text-slate-400">{m.model_checksum}</td>
                  <td className="px-5 py-3">
                    <span className={`px-2 py-0.5 rounded border ${m.is_active ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30' : 'bg-slate-800 text-slate-400 border-slate-700'}`}>
                      {m.is_active ? 'Active' : 'Archived'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
