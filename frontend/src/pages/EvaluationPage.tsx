import { useEffect, useState } from 'react';
import { BarChart, Bar, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Activity, Cpu, Layers, ShieldCheck } from 'lucide-react';
import { EnterpriseModal, KpiCard, PageHeader } from '../components/ui';
import { fetchEvaluationSummary, fetchModels } from '../services/api';

export function EvaluationPage() {
  const [summary, setSummary] = useState<any>(null);
  const [models, setModels] = useState<any[]>([]);
  const [selectedModel, setSelectedModel] = useState<any | null>(null);

  useEffect(() => {
    fetchEvaluationSummary().then(setSummary).catch(() => {});
    fetchModels().then(setModels).catch(() => {});
  }, []);

  const metrics = summary?.metrics ?? {};
  const live = summary?.live_telemetry ?? {};
  const classDist: Record<string, number> = live.class_distribution ?? {};

  const chartDist = [
    { name: 'Calm', count: Number(classDist.calm ?? 0), color: '#71836B' },
    { name: 'Stressed', count: Number(classDist.stressed ?? 0), color: '#A99E8E' },
    { name: 'Angry', count: Number(classDist.angry ?? 0), color: '#675E52' },
    { name: 'Distressed', count: Number(classDist.distressed ?? 0), color: '#4A4238' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Model Governance & Evaluation Benchmarks"
        badge="ML AUDIT"
        subtitle="Offline speaker-disjoint ground-truth benchmarks and live operational PostgreSQL inference telemetry"
      />

      {/* Live Operational Telemetry */}
      <div className="space-y-3">
        <h2 className="font-accent text-[12px] font-semibold uppercase tracking-wider text-[#4A3527]">
          Live Session Telemetry (PostgreSQL)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            title="Windows Scored"
            value={Number(live.windows_scored ?? 0)}
            subtitle="1000 ms sliding windows"
            icon={<Activity className="w-5 h-5" />}
          />
          <KpiCard
            title="Sessions Evaluated"
            value={Number(live.sessions_evaluated ?? 0)}
            subtitle="Persisted call runs"
            icon={<Layers className="w-5 h-5" />}
          />
          <KpiCard
            title="Average Confidence"
            value={live.avg_confidence != null ? `${(live.avg_confidence * 100).toFixed(1)}%` : '—'}
            subtitle="Mean softmax posterior"
            icon={<ShieldCheck className="w-5 h-5" />}
          />
          <KpiCard
            title="Distress Latch Rate"
            value={live.distress_latch_rate != null ? `${(live.distress_latch_rate * 100).toFixed(1)}%` : '0%'}
            subtitle="Sessions latched to HUMAN_REVIEW"
            icon={<Cpu className="w-5 h-5" />}
          />
        </div>

        {Object.keys(classDist).length > 0 && (
          <div className="editorial-panel p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-[15px] font-semibold text-[#2F2A24]">
                Predicted Class Distribution (Live PostgreSQL Windows)
              </h3>
              <span className="font-mono text-[12px] text-[#675E52]">
                {chartDist.reduce((a, b) => a + b.count, 0)} windows
              </span>
            </div>
            <div className="h-44 editorial-well p-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartDist} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCD8CD" vertical={false} />
                  <XAxis dataKey="name" stroke="#4A4238" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="#675E52" fontSize={11} />
                  <Tooltip
                    cursor={{ fill: 'rgba(113, 131, 107, 0.1)' }}
                    contentStyle={{
                      backgroundColor: '#F7F6F1',
                      borderColor: '#71836B',
                      color: '#2F2A24',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {chartDist.map((item) => (
                      <Cell key={item.name} fill={item.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Offline Ground-Truth Benchmarks */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-accent text-[12px] font-semibold uppercase tracking-wider text-[#4A3527]">
            Offline Ground-Truth Benchmarks (Annotated Eval Set)
          </h2>
          <span className="text-[11.5px] text-[#4A3527] font-medium">
            Populated from evaluation_report.json on speaker-disjoint corpora
          </span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { label: 'Macro-F1', value: metrics.macro_f1 ?? 'Pending Eval', sub: '4-class harmonic mean' },
            {
              label: 'Arousal MAE',
              value: metrics.arousal_mae != null ? Number(metrics.arousal_mae).toFixed(3) : 'Pending Eval',
              sub: 'Mean absolute error',
            },
            {
              label: 'Valence MAE',
              value: metrics.valence_mae != null ? Number(metrics.valence_mae).toFixed(3) : 'Pending Eval',
              sub: 'Mean absolute error',
            },
            { label: 'Matched-Text Delta', value: metrics.matched_text_delta ?? 'Pending Eval', sub: 'Content-invariance' },
            {
              label: 'p95 Latency',
              value: metrics.p95_latency_ms ? `${metrics.p95_latency_ms} ms` : 'Pending Eval',
              sub: 'CPU per-window speed',
            },
          ].map((card) => (
            <div key={card.label} className="sr-surface-beige enterprise-card-hover relative overflow-hidden p-4">
              <div className="absolute inset-x-4 top-0 h-[2.5px] bg-gradient-to-r from-transparent via-[#604735] to-transparent" />
              <p className="font-accent text-[12px] font-semibold text-[#4A3527]">{card.label}</p>
              <p className="font-display text-[24px] font-bold font-mono mt-1.5 text-[#36261B]">{card.value}</p>
              <p className="text-[11px] text-[#604735] mt-1">{card.sub}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Active Model Info */}
      <div className="sr-surface-espresso p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl sr-inset-espresso flex items-center justify-center text-[#FFFDF8]">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <p className="font-heading text-[14.5px] font-bold text-[#FFFDF8]">
              Active Model:{' '}
              <span className="font-mono text-[#BDA98F]">{summary?.active_model ?? 'cva-mvp-0.1-baseline'}</span>
            </p>
            <p className="text-[12px] text-[#DECBB2] mt-0.5">
              Encoder: {summary?.encoder ?? 'WavLM-Base+'} · Runtime: CPU Inference
            </p>
          </div>
        </div>
        <span className="font-accent px-3 py-1 rounded-full sr-inset-espresso text-[#FFFDF8] text-[12px] font-semibold inline-flex items-center gap-1.5 font-mono">
          <ShieldCheck className="w-3.5 h-3.5 text-[#BDA98F]" /> {metrics.status ?? 'awaiting_annotated_eval_dataset'}
        </span>
      </div>

      {/* Registered Model Versions */}
      <div className="sr-surface-beige overflow-hidden">
        <div className="px-6 py-4 border-b border-[#604735]/18 flex items-center justify-between">
          <span className="font-heading font-semibold text-[15px] text-[#36261B]">Registered Model Versions</span>
          <span className="text-[11.5px] text-[#4A3527]">Click any row to inspect configuration</span>
        </div>
        {models.length === 0 ? (
          <p className="p-6 text-[13px] text-[#4A3527]">No model versions registered in PostgreSQL yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[#604735] text-[#FFFDF8] text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3 font-semibold">Version</th>
                  <th className="px-5 py-3 font-semibold">Encoder</th>
                  <th className="px-5 py-3 font-semibold">Checksum</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#604735]/15">
                {models.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => setSelectedModel(m)}
                    className="hover:bg-[#FFFDF8]/30 cursor-pointer transition-colors"
                  >
                    <td className="px-5 py-3 font-mono font-semibold text-[#36261B]">{m.version}</td>
                    <td className="px-5 py-3 text-[#4A3527] font-medium">{m.encoder_name}</td>
                    <td className="px-5 py-3 font-mono text-[12px] text-[#4A3527]">{m.model_checksum}</td>
                    <td className="px-5 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          m.is_active
                            ? 'bg-[#604735] text-[#FFFDF8] border-[#FFFDF8]/25'
                            : 'sr-inset-beige text-[#4A3527]'
                        }`}
                      >
                        {m.is_active ? 'Active' : 'Archived'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <EnterpriseModal
        open={Boolean(selectedModel)}
        onClose={() => setSelectedModel(null)}
        title={`Model Artifact: ${selectedModel?.version ?? ''}`}
        icon={<Cpu className="w-5 h-5 text-[#604735]" />}
      >
        {selectedModel && (
          <div className="space-y-3 text-[12.5px]">
            <div className="sr-inset-beige p-3.5 space-y-2 font-mono text-[#36261B]">
              <div><strong>Encoder:</strong> {selectedModel.encoder_name}</div>
              <div><strong>Path:</strong> {selectedModel.model_path}</div>
              <div><strong>Checksum:</strong> {selectedModel.model_checksum}</div>
              <div><strong>Status:</strong> {selectedModel.is_active ? 'Active' : 'Archived'}</div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedModel(null)}
                className="sr-btn-espresso px-4 py-2 text-[12.5px]"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </EnterpriseModal>
    </div>
  );
}
