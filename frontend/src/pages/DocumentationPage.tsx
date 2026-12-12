import { BookOpen, Cpu, ShieldAlert, GitBranch, HelpCircle } from 'lucide-react';

const DECISION_RULES = [
  {
    condition: 'Arousal < 0.60 AND state = calm',
    state: 'NORMAL',
    latch: 'Not Latched',
    actions: 'CONTINUE, EMPATHISE',
    measure: 'Standard conversation flow permitted.',
  },
  {
    condition: 'Arousal >= 0.60 OR state in {stressed, angry}',
    state: 'VULNERABLE',
    latch: 'Not Latched',
    actions: 'EMPATHISE, OFFER_RESTRUCTURING, HANDOFF',
    measure: 'Adverse continuation (CONTINUE) restricted; empathetic handling required.',
  },
  {
    condition: '(state = distressed AND confidence >= 0.70) OR (Arousal >= 0.75 AND Valence <= -0.35)',
    state: 'HUMAN_REVIEW',
    latch: 'LATCHED (Fail-Closed)',
    actions: 'EMPATHISE, OFFER_RESTRUCTURING, HANDOFF',
    measure: 'Distress latch engaged. CONTINUE is strictly blocked until Admin/Supervisor release.',
  },
  {
    condition: 'WebSocket sequence gap, AI timeout, or model unavailable',
    state: 'HUMAN_REVIEW',
    latch: 'LATCHED (Fail-Closed)',
    actions: 'EMPATHISE, HANDOFF',
    measure: 'Fail-closed safeguard: never defaults to CONTINUE when telemetry is degraded.',
  },
];

const FAQS = [
  {
    q: 'Why do Recommended Actions start as "pending" and how do I resolve them?',
    a: 'Every evaluated window or safety transition generates an auditable directive in recommended_actions. Operators can click Acknowledge while reviewing the call and Complete once the protective step (e.g., empathy script, restructuring offer, or handoff) has been executed.',
  },
  {
    q: 'Can the AI service or frontend clear a Distress Latch automatically?',
    a: 'No. Once distress_latched = true in PostgreSQL, neither React nor Python can clear it. Only an authenticated user with role "admin" or "supervisor" can release it via the Confirmation Modal with a mandatory audit reason.',
  },
  {
    q: 'How is 8 kHz telephone audio handled alongside 16 kHz microphone audio?',
    a: 'All 8 kHz WAV uploads are polyphase-resampled to 16 kHz mono float32 before slicing into overlapping 1000 ms windows with a 500 ms hop.',
  },
  {
    q: 'Why does the system avoid speech-to-text (ASR) for distress detection?',
    a: 'Cerebral-Voice AI is content-invariant by design: it senses vocal affect (arousal, valence, acoustic prosody) rather than lexical keywords, preventing bias across Indian English accents and phrasing.',
  },
];

export function DocumentationPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-emerald-400" />
          Documentation, Business Logic & FAQ
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Complete reference for acoustic calculations, fail-closed safety rules, and operator workflows
        </p>
      </div>

      {/* Acoustic Calculation Formulas */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
        <h2 className="font-semibold text-sm text-slate-100 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-sky-400" /> 1. Voice Affect Calculation Pipeline
        </h2>
        <div className="grid md:grid-cols-2 gap-4 text-xs">
          <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-4 space-y-2">
            <p className="font-semibold text-emerald-400">Windowing & Signal Normalization</p>
            <p className="text-slate-300">
              Audio is normalized to <strong>16 kHz Mono PCM16</strong> and sliced into overlapping{' '}
              <strong>1000 ms windows</strong> with a <strong>500 ms hop</strong> (50% overlap).
            </p>
            <code className="block bg-slate-900 p-2 rounded text-[11px] text-sky-300">
              windows = floor((samples - 16000) / 8000) + 1
            </code>
          </div>
          <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-4 space-y-2">
            <p className="font-semibold text-emerald-400">Arousal, Valence & Feature Fusion</p>
            <p className="text-slate-300">
              Computes <strong>Arousal (0.00–1.00)</strong> and <strong>Valence (-1.00–1.00)</strong> from RMS acoustic
              energy &amp; Zero-Crossing Rate (Sprint 1 baseline), or <strong>WavLM-Base+ (768-d) + openSMILE eGeMAPSv02 (88-d)</strong> via AffectGRU.
            </p>
            <code className="block bg-slate-900 p-2 rounded text-[11px] text-sky-300">
              arousal = clip(3.5 * RMS + 0.4 * ZCR, 0.05, 0.98)
            </code>
          </div>
        </div>
      </div>

      {/* Decision Matrix */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-rose-400" />
          <h2 className="font-semibold text-sm text-slate-100">
            2. Fail-Closed Safety Decision Matrix (If X Happens → Safety Measure)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/70 text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3">Trigger Criteria (X / Y)</th>
                <th className="px-5 py-3">Safety State</th>
                <th className="px-5 py-3">Latch</th>
                <th className="px-5 py-3">Allowed Actions</th>
                <th className="px-5 py-3">Operational Measure</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {DECISION_RULES.map((r) => (
                <tr key={r.condition} className="hover:bg-slate-800/30">
                  <td className="px-5 py-3 font-mono text-slate-200">{r.condition}</td>
                  <td className="px-5 py-3 font-semibold text-amber-300">{r.state}</td>
                  <td className="px-5 py-3 text-slate-300">{r.latch}</td>
                  <td className="px-5 py-3 font-mono text-emerald-300">{r.actions}</td>
                  <td className="px-5 py-3 text-slate-400">{r.measure}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* RBAC & Lifecycle */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3 text-xs">
        <h2 className="font-semibold text-sm text-slate-100 flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-emerald-400" /> 3. Role-Based Access Control (RBAC)
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { role: 'Admin', desc: 'Full system governance, user oversight, and authorized safety latch release.' },
            { role: 'Supervisor', desc: 'Reviews flagged calls, acknowledges handoffs, and releases safety latches.' },
            { role: 'Analyst', desc: 'Inspects session forensics, evaluation metrics, and matched-text consistency.' },
            { role: 'Operator', desc: 'Runs live/batch audio sessions and executes empathetic/restructuring actions.' },
          ].map((item) => (
            <div key={item.role} className="rounded-lg bg-slate-950/80 border border-slate-800 p-3 space-y-1">
              <p className="font-semibold text-emerald-400">{item.role}</p>
              <p className="text-slate-400">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* FAQ */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
        <h2 className="font-semibold text-sm text-slate-100 flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-sky-400" /> 4. Frequently Asked Questions (FAQ)
        </h2>
        <div className="space-y-3">
          {FAQS.map((f) => (
            <div key={f.q} className="rounded-lg bg-slate-950/80 border border-slate-800 p-4 space-y-1.5 text-xs">
              <p className="font-semibold text-slate-100">{f.q}</p>
              <p className="text-slate-400 leading-relaxed">{f.a}</p>
            </div>
          ))}
        </div>
      </div>
      {/* Queue & Redis Architecture */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3 text-xs">
        <h2 className="font-semibold text-sm text-slate-100 flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-sky-400" /> 5. Asynchronous Audio Queue &amp; Redis Worker
        </h2>
        <p className="text-slate-300 leading-relaxed">
          When a WAV recording is uploaded via <code>POST /api/v1/sessions/{'{id}'}/upload</code>, Laravel stores the file in{' '}
          <code>storage/app/private/audio/</code>, marks the session as <code>queued</code>, and pushes{' '}
          <code>ProcessAudioJob</code> onto Redis list <code>queues:default</code>.
        </p>
        <p className="text-slate-400 leading-relaxed">
          The background worker (<code>php artisan queue:work redis</code>, started automatically inside{' '}
          <code>backend</code> and the dedicated <code>queue</code> container) pops the job, sends the WAV to Python{' '}
          <code>POST /api/v1/audio/analyze</code>, persists <code>affect_predictions</code>, runs the fail-closed{' '}
          <code>SafetyKernelService</code>, and updates the session to <code>completed</code>. If any historical session
          remains in <code>queued</code> state, <strong>System Status</strong> flags the worker as{' '}
          <strong className="text-amber-300">DEGRADED</strong> and lets you flush it with one click.
        </p>
      </div>

      {/* Fresh Machine Setup from Git */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3 text-xs">
        <h2 className="font-semibold text-sm text-slate-100 flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-emerald-400" /> 6. Fresh Machine Setup (From <code>git clone</code>)
        </h2>
        <p className="text-slate-400">
          Prerequisites on a new computer: <strong>Git</strong>, <strong>Docker Desktop</strong> (with WSL 2 on Windows), and optionally <strong>Node.js 22+</strong> &amp; <strong>Python 3.12+</strong>.
        </p>
        <pre className="rounded-lg bg-slate-950 border border-slate-800 p-4 text-[11px] font-mono text-emerald-300 overflow-x-auto leading-relaxed">{`# 1. Clone & configure
git clone https://github.com/Sujeesh335/cerebral-voice.git C:\\cerebralvoice
cd C:\\cerebralvoice
copy .env.example .env

# 2. One-time online Docker build & Laravel bootstrap
docker compose build --progress=plain
docker compose up -d
docker compose exec backend php artisan migrate:fresh --seed --force

# 3. Daily offline start
.\\start.ps1`}</pre>
      </div>
    </div>
  );
}
