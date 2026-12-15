import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  GitBranch,
  Headphones,
  HelpCircle,
  Info,
  LayoutGrid,
  Lock,
  LogOut,
  Mic,
  MousePointerClick,
  Radio,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Square,
  Terminal,
  Upload,
} from 'lucide-react';
import { PageHeader } from '../components/ui';

const NAV_GUIDE = [
  {
    menu: 'Operations Overview',
    route: '/',
    icon: Activity,
    purpose:
      'Main command center. Upload batch WAV recordings, stream live 16 kHz microphone audio, monitor 4 KPI cards, and inspect recent call sessions.',
    who: 'All roles (Operator, Analyst, Supervisor, Admin)',
  },
  {
    menu: 'Safety Alerts & Handoff',
    route: '/alerts',
    icon: AlertTriangle,
    purpose:
      'Triage queue listing sessions flagged as VULNERABLE or HUMAN_REVIEW. Allows operators/supervisors to acknowledge handoffs and open Session Forensics.',
    who: 'Operator, Supervisor, Admin',
  },
  {
    menu: 'Model Governance',
    route: '/evaluation',
    icon: BarChart3,
    purpose:
      'Displays live PostgreSQL inference telemetry (windows scored, avg confidence, distress latch rate, class distribution) alongside offline benchmarks.',
    who: 'Analyst, Supervisor, Admin',
  },
  {
    menu: 'System Status',
    route: '/status',
    icon: Server,
    purpose:
      'Real-time health monitor for all 6 platform services (Backend API, PostgreSQL, Redis, Queue Worker, Reverb WebSocket, Python AI) with queue flush.',
    who: 'Admin, Supervisor, Operator',
  },
  {
    menu: 'Documentation & FAQ',
    route: '/docs',
    icon: BookOpen,
    purpose:
      'Complete glossary, icon/button dictionary, screen-by-screen walkthrough, acoustic formulas, safety decision matrix, RBAC guide, and setup reference.',
    who: 'All users & evaluators',
  },
  {
    menu: 'Debug & Commands',
    route: '/debug',
    icon: Terminal,
    purpose:
      'Searchable troubleshooting playbook containing 1-click copyable PowerShell/Docker commands for queue recovery, database seeding, logs, and offline restarts.',
    who: 'Developers, Admin, Evaluators',
  },
];

const GLOSSARY_TERMS = [
  {
    term: 'NORMAL (Safety State)',
    badge: 'bg-[#FFFDF8] text-[#4A3527] border-[#604735]/30',
    meaning:
      'Voice affect is within calm bounds (Arousal < 0.60 and predicted state = calm). Standard automated or agent conversation (CONTINUE, EMPATHISE) is permitted.',
  },
  {
    term: 'VULNERABLE (Safety State)',
    badge: 'bg-[#604735] text-[#FFFDF8] border-[#BDA98F]/50',
    meaning:
      'Elevated vocal stress or anger detected (Arousal >= 0.60 or state in {stressed, angry}). Adverse continuation (CONTINUE) is restricted; the agent must EMPATHISE, OFFER_RESTRUCTURING, or HANDOFF.',
  },
  {
    term: 'HUMAN_REVIEW (Safety State)',
    badge: 'bg-[#36261B] text-[#FFFDF8] border-[#FFFDF8]/40',
    meaning:
      'Highest protective escalation. Triggered when severe vocal distress is detected (distressed with confidence >= 0.70, OR Arousal >= 0.75 with Valence <= -0.35) OR when a stream/AI fault occurs. CONTINUE is strictly blocked.',
  },
  {
    term: 'LATCHED / Distress Latch (distress_latched = true)',
    badge: 'bg-[#36261B] text-[#FFFDF8] border-[#FFFDF8]/40',
    meaning:
      'Works like an electrical circuit breaker: once tripped into HUMAN_REVIEW, the latch stays locked in PostgreSQL. Neither Python nor React can reset it automatically—only an Admin or Supervisor can release it with an audit reason.',
  },
  {
    term: 'Fail-Closed (Safety Kernel)',
    badge: 'bg-[#FFFDF8] text-[#4A3527] border-[#604735]/30',
    meaning:
      'If anything goes wrong—WebSocket chunks arrive out of order, the AI service times out, or confidence is unavailable—the system automatically defaults to HUMAN_REVIEW + Latched instead of letting risky actions pass.',
  },
  {
    term: 'Arousal (0.00 to 1.00)',
    badge: 'bg-[#604735] text-[#FFFDF8] border-[#FFFDF8]/25',
    meaning:
      'Measures vocal activation/intensity (calm near 0.10–0.35; tense or panicked near 0.65–0.98). Crossing 0.75 with negative valence engages the Distress Latch.',
  },
  {
    term: 'Valence (-1.00 to +1.00)',
    badge: 'bg-[#604735] text-[#FFFDF8] border-[#FFFDF8]/25',
    meaning:
      'Measures emotional positivity vs. distress/negativity (-1.00 = highly negative/distressed, 0.00 = neutral, +1.00 = positive/calm). Values <= -0.35 paired with Arousal >= 0.75 trigger HUMAN_REVIEW.',
  },
  {
    term: 'Confidence (0% to 100%)',
    badge: 'bg-[#F7F8FA] text-[#353B43] border-[#E8EAED]',
    meaning:
      'The model’s softmax posterior probability for the winning affect class (calm, stressed, angry, or distressed) in a 1-second window. Guards against false alarms on noise.',
  },
  {
    term: 'Content-Invariant (Zero-ASR)',
    badge: 'bg-[#604735] text-[#FFFDF8] border-[#FFFDF8]/25',
    meaning:
      'Analyzes HOW the borrower sounds (pitch F0, energy dynamics, spectral shape, Mel bands) rather than transcribing WHAT words they say—preventing lexical bias across Indian English accents.',
  },
  {
    term: '16 kHz Mono PCM16 & 8 kHz Telephony',
    badge: 'bg-[#F7F8FA] text-[#353B43] border-[#E8EAED]',
    meaning:
      'Live mics capture 16,000 samples/sec (16-bit PCM). Telephone lines use 8,000 samples/sec, which Python upsamples to 16 kHz via polyphase filtering before scoring.',
  },
  {
    term: '1000 ms Window / 500 ms Hop',
    badge: 'bg-[#F7F8FA] text-[#353B43] border-[#E8EAED]',
    meaning:
      'Audio is analyzed in 1-second (16,000 samples) slices advancing every 0.5 seconds (8,000 samples), giving 50% overlap so sudden vocal spikes are never missed.',
  },
  {
    term: 'Action Directives (Allowed Actions)',
    badge: 'bg-[#604735] text-[#FFFDF8] border-[#BDA98F]/50',
    meaning:
      'CONTINUE (standard flow, ONLY allowed in NORMAL), EMPATHISE (supportive tone), OFFER_RESTRUCTURING (payment relief options), HANDOFF (transfer to human supervisor).',
  },
];

const UI_ELEMENTS = [
  {
    area: 'Sidebar & Top Header',
    items: [
      { name: 'Shield Emblem + CEREBRAL-VOICE', icon: ShieldCheck, desc: 'Brand emblem representing the Borrower Protection Kernel. Clicking returns to Operations Overview (/).' },
      { name: 'Sidebar Toggle (< / >)', icon: ChevronLeft, desc: 'Collapses or expands the charcoal navigation rail for extra horizontal chart/table space.' },
      { name: 'Safety Kernel: FAIL-CLOSED & en-IN · 16 kHz', icon: Lock, desc: 'Confirms Laravel SafetyKernelService guardrails are active and configured for Indian English 16 kHz processing.' },
      { name: 'Telemetry Ready & Window/Model Pill', icon: Radio, desc: 'Top-bar indicator showing API readiness, 1000ms/500ms windowing, and the active 38-dim MLP model.' },
      { name: 'Role Pill & Alerts Bell', icon: ShieldAlert, desc: 'Shows your authenticated RBAC role (Admin, Supervisor, Analyst, Operator) and quick-links to /alerts.' },
      { name: 'Sign out button', icon: LogOut, desc: 'Revokes your local Sanctum session token and returns you to the /login gate.' },
    ],
  },
  {
    area: 'Operations Overview (/) — Audio Ingestion & Charts',
    items: [
      { name: '4 Top KPI Cards', icon: LayoutGrid, desc: 'Total Sessions, Flagged Sessions (VULNERABLE + HUMAN_REVIEW), Human Reviews (latched), and Active Pipelines (queued/processing).' },
      { name: 'Sample Rate Selector (16 kHz / 8 kHz)', icon: Headphones, desc: 'Selects whether your uploaded WAV is wideband studio/mic audio (16 kHz) or narrowband telephone audio (8 kHz).' },
      { name: 'Consent confirmed + Upload & Analyze', icon: Upload, desc: 'Creates a consented session record, uploads the WAV (max 50 MB), and dispatches ProcessAudioJob.' },
      { name: 'Start Live Stream / Stop Stream', icon: Mic, desc: 'Mints an HS256 JWT token, opens a WebSocket to Python (:8001), and streams 16 kHz PCM16 mic chunks in real time.' },
      { name: 'Waveform & Input Level Meter', icon: Activity, desc: '24-bar symmetric acoustic instrument and VU meter showing live mic amplitude.' },
      { name: 'Inspect -> & Filter Tabs', icon: ArrowRight, desc: 'Searches and filters Audio Analysis Sessions by safety state and opens Session Forensics (/sessions/:id).' },
    ],
  },
  {
    area: 'Session Forensics (/sessions/:id) — Investigation Workspace',
    items: [
      { name: '(i) Info Icon on KPI Cards & Charts', icon: Info, desc: 'Opens a modal detailing the exact formula, acoustic factors, and safety threshold used for that widget.' },
      { name: 'Request Handoff button', icon: AlertTriangle, desc: 'Opens a confirmation dialog with an audit reason to escalate the session into the human review queue.' },
      { name: 'Release Latch button', icon: Lock, desc: 'Admin/Supervisor only. Opens a mandatory reason modal to clear distress_latched = false and reset state to NORMAL.' },
      { name: 'Arousal & Valence Timeline', icon: BarChart3, desc: 'Plots per-window Arousal (0..1) and Valence (-1..+1) against the dashed red 0.75 Distress Latch line.' },
      { name: 'Emotion Breakdown & Call Risk Strip', icon: LayoutGrid, desc: 'Horizontal bar chart of window counts plus a 500 ms color-coded risk strip with exact hover tooltips.' },
      { name: 'Recommended Actions (Acknowledge / Complete)', icon: CheckCircle2, desc: 'Auditable checklist generated by the Safety Kernel with live elapsed/resolution duration tracking.' },
    ],
  },
];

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
    latch: 'Not Latched (Monotonic)',
    actions: 'EMPATHISE, OFFER_RESTRUCTURING, HANDOFF',
    measure: 'Adverse continuation (CONTINUE) restricted; cannot auto-downgrade back to NORMAL.',
  },
  {
    condition: '(state = distressed AND confidence >= 0.70) OR (Arousal >= 0.75 AND Valence <= -0.35)',
    state: 'HUMAN_REVIEW',
    latch: 'LATCHED (Fail-Closed)',
    actions: 'EMPATHISE, OFFER_RESTRUCTURING, HANDOFF',
    measure: 'Distress latch engaged. CONTINUE strictly blocked until Admin/Supervisor release.',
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
    q: 'If I am new to this project, what does "HUMAN_REVIEW" + "LATCHED" actually mean?',
    a: 'HUMAN_REVIEW means the AI detected severe vocal distress (or a technical stream error) and stopped automated call progression. "LATCHED" means that protective lock is stored in PostgreSQL (distress_latched = true) so even if the caller pauses or sounds calm a second later, the system stays in HUMAN_REVIEW until an authorized Admin or Supervisor clicks "Release Latch" with an audit reason.',
  },
  {
    q: 'Why do Recommended Actions start as "pending" and how do I resolve them?',
    a: 'Every safety transition creates an auditable task in recommended_actions (e.g., EMPATHISE or HANDOFF). Operators click "Acknowledge" when they begin handling it and "Complete" once the protective step is finished. The UI tracks timestamps and resolution duration.',
  },
  {
    q: 'Can the AI service or frontend clear a Distress Latch automatically?',
    a: 'No. By architectural design (process separation), Python and React have zero authority to clear distress_latched. Only Laravel’s SafetyKernelService::releaseLatch()—restricted to "admin" and "supervisor" roles—can release it.',
  },
  {
    q: 'How does the live microphone model analyze my voice?',
    a: 'Your browser captures 16 kHz mono PCM16 chunks and streams them over WebSocket. Python extracts a 38-dimensional feature vector (active-speech log-RMS dynamics, FFT autocorrelation pitch F0 & harmonicity, ZCR, spectral shape, and 16-band log-Mel energies) and scores it with the multi-task MLP (cva-cremad-ravdess-0.3-mlp).',
  },
  {
    q: 'How is 8 kHz telephone audio handled alongside 16 kHz microphone audio?',
    a: 'All 8 kHz WAV uploads are polyphase-resampled to 16 kHz mono float32 (up=2, down=1) before slicing into overlapping 1000 ms windows with a 500 ms hop.',
  },
  {
    q: 'Why does the system avoid speech-to-text (ASR) for distress detection?',
    a: 'Cerebral-Voice is content-invariant by design: it senses vocal affect (arousal, valence, acoustic prosody) rather than lexical keywords, preventing bias across Indian English accents, dialects, and code-switching.',
  },
  {
    q: 'What is the difference between Live Telemetry and Offline Benchmarks in Model Governance?',
    a: 'Live Telemetry counts real predictions stored in PostgreSQL from your uploaded/recorded sessions. Offline Benchmarks (Macro-F1, Arousal/Valence MAE, Matched-Text Delta, p95 Latency) come from evaluation_report.json computed on 1,157 unseen speaker-disjoint test utterances.',
  },
  {
    q: 'What happens if a queued WAV upload stays in "queued" state?',
    a: 'Check System Status (/status). If the Laravel Queue Worker shows DEGRADED, click "Run Queued Audio Jobs Now" to flush pending jobs immediately, or inspect queue logs via Debug & Commands (/debug).',
  },
];

export function DocumentationPage() {
  const [query, setQuery] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const q = query.trim().toLowerCase();

  const filteredGlossary = useMemo(
    () =>
      q
        ? GLOSSARY_TERMS.filter(
            (g) => g.term.toLowerCase().includes(q) || g.meaning.toLowerCase().includes(q)
          )
        : GLOSSARY_TERMS,
    [q]
  );

  const filteredFaqs = useMemo(
    () =>
      q
        ? FAQS.filter(
            (f) => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)
          )
        : FAQS,
    [q]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documentation, UI Dictionary & FAQ"
        subtitle="Complete reference explaining every menu, icon, button, badge, term, formula, and safety rule"
        actions={
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#6E7781] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter glossary or FAQ..."
              className="w-full pl-9 pr-3 py-2 rounded-xl sr-inset-beige text-[12.5px] text-[#36261B] placeholder-[#604735]/70 focus:outline-none focus:ring-2 focus:ring-[#FFFDF8]/60"
            />
          </div>
        }
      />

      {/* 1. Plain-English Overview */}
      <div className="enterprise-card p-5 space-y-3 text-[13px]">
        <h2 className="font-semibold text-[15px] text-[#202328] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#604735]" /> 1. What Is Cerebral-Voice?
        </h2>
        <p className="text-[#353B43] leading-relaxed">
          <strong>Cerebral-Voice</strong> is a real-time <strong>Borrower-Protection &amp; Voice Affect Sensing Platform</strong> built for
          financial support and debt-recovery calls in <strong>Indian English (en-IN)</strong>. Instead of transcribing words, it listens
          to <em>vocal prosody</em>—energy dynamics, pitch (F0), harmonicity, and spectral contours—to detect emotional stress, anger, or
          panic in 1-second slices. Whenever severe distress or a stream fault occurs, a <strong>fail-closed Safety Kernel</strong> locks
          the session into <strong className="text-[#B83B4A]">HUMAN_REVIEW</strong> until an authorized supervisor intervenes.
        </p>
        <div className="grid sm:grid-cols-5 gap-2.5 pt-1">
          {[
            { step: '1. Capture', desc: 'Upload WAV (8/16 kHz) or stream live 16 kHz mic PCM16.' },
            { step: '2. Windowing', desc: 'Resample to 16 kHz mono; slice 1000 ms windows (500 ms hop).' },
            { step: '3. 38-Dim MLP', desc: 'Extract RMS, F0 pitch, spectral & 16-band Log-Mel features.' },
            { step: '4. Safety Kernel', desc: 'Evaluate NORMAL -> VULNERABLE -> HUMAN_REVIEW (Latched).' },
            { step: '5. Human Audit', desc: 'PostgreSQL row-lock, safety ledger, Supervisor Release.' },
          ].map((s) => (
            <div key={s.step} className="rounded-lg bg-[#F7F8FA] border border-[#E8EAED] p-3 space-y-1">
              <p className="font-semibold text-[#604735] text-[12px]">{s.step}</p>
              <p className="text-[11.5px] text-[#5B636E] leading-snug">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Sidebar Menus */}
      <div className="enterprise-card p-5 space-y-3">
        <h2 className="font-semibold text-[15px] text-[#202328] flex items-center gap-2">
          <LayoutGrid className="w-4 h-4 text-[#604735]" /> 2. Navigation Menus &amp; Icons
        </h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3 text-[12.5px]">
          {NAV_GUIDE.map(({ menu, route, icon: Icon, purpose, who }) => (
            <div key={route} className="rounded-lg bg-[#F7F8FA] border border-[#E8EAED] p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#202328] flex items-center gap-2">
                  <Icon className="w-4 h-4 text-[#604735]" /> {menu}
                </span>
                <code className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-white border border-[#E8EAED] text-[#5B636E]">
                  {route}
                </code>
              </div>
              <p className="text-[#353B43] leading-relaxed">{purpose}</p>
              <p className="text-[11px] text-[#6E7781]">Users: {who}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Glossary */}
      <div className="enterprise-card p-5 space-y-3">
        <h2 className="font-semibold text-[15px] text-[#202328] flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#4A3527]" /> 3. Complete Glossary of Terms &amp; Badges
        </h2>
        <div className="grid md:grid-cols-2 gap-3 text-[12.5px]">
          {filteredGlossary.map((g) => (
            <div key={g.term} className="rounded-lg bg-[#F7F8FA] border border-[#E8EAED] p-3.5 space-y-1.5">
              <span className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-semibold font-mono ${g.badge}`}>
                {g.term}
              </span>
              <p className="text-[#353B43] leading-relaxed">{g.meaning}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 4. UI Dictionary */}
      <div className="enterprise-card p-5 space-y-4">
        <h2 className="font-semibold text-[15px] text-[#202328] flex items-center gap-2">
          <MousePointerClick className="w-4 h-4 text-[#604735]" /> 4. Screen-by-Screen UI Dictionary
        </h2>
        <div className="space-y-4">
          {UI_ELEMENTS.map((section) => (
            <div key={section.area} className="space-y-2">
              <h3 className="text-[11.5px] font-semibold uppercase tracking-wider text-[#5B636E]">{section.area}</h3>
              <div className="grid md:grid-cols-2 gap-2.5 text-[12.5px]">
                {section.items.map(({ name, icon: Icon, desc }) => (
                  <div key={name} className="rounded-lg bg-[#F7F8FA] border border-[#E8EAED] p-3 flex items-start gap-2.5">
                    <Icon className="w-4 h-4 text-[#604735] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-[#202328]">{name}</p>
                      <p className="text-[#5B636E] leading-relaxed mt-0.5">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Acoustic Formulas */}
      <div className="enterprise-card p-5 space-y-4">
        <h2 className="font-semibold text-[15px] text-[#202328] flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[#604735]" /> 5. Voice Affect Calculation Pipeline
        </h2>
        <div className="grid md:grid-cols-2 gap-4 text-[12.5px]">
          <div className="rounded-lg bg-[#F7F8FA] border border-[#E8EAED] p-4 space-y-2">
            <p className="font-semibold text-[#202328]">Windowing, Resampling &amp; Silence Gate</p>
            <p className="text-[#353B43] leading-relaxed">
              Audio is normalized to <strong>16 kHz Mono PCM16</strong> (8 kHz phone audio is upsampled via polyphase filtering{' '}
              <code className="font-mono text-[#604735]">resample_poly</code>) and sliced into overlapping{' '}
              <strong>1000 ms windows</strong> with a <strong>500 ms hop</strong>. Silence (<code>RMS &lt; 0.004</code>) returns{' '}
              <code>calm</code> directly.
            </p>
            <pre className="bg-[#202328] text-[#E8EAED] p-2.5 rounded-lg text-[11.5px] font-mono overflow-x-auto">
              windows = floor((samples - 16000) / 8000) + 1
            </pre>
          </div>
          <div className="rounded-lg bg-[#F7F8FA] border border-[#E8EAED] p-4 space-y-2">
            <p className="font-semibold text-[#202328]">38-Dim Multi-Task MLP (cva-cremad-ravdess-0.3-mlp)</p>
            <p className="text-[#353B43] leading-relaxed">
              Extracts active-speech log-RMS dynamics (6), FFT autocorrelation pitch F0 &amp; harmonicity (4), ZCR &amp; spectral
              shape (8), and 16-band log-Mel + delta summaries (20), predicting <strong>Arousal [0.05–0.98]</strong>,{' '}
              <strong>Valence [-0.95–0.85]</strong>, and 4-class softmax probabilities.
            </p>
            <pre className="bg-[#202328] text-[#E8EAED] p-2.5 rounded-lg text-[11.5px] font-mono overflow-x-auto">
              h2 = tanh(tanh(x_norm @ W1 + b1) @ W2 + b2)
            </pre>
          </div>
        </div>
      </div>

      {/* 6. Decision Matrix */}
      <div className="enterprise-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E8EAED] flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[#D95362]" />
          <h2 className="font-semibold text-[15px] text-[#202328]">
            6. Fail-Closed Safety Decision Matrix
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12.5px]">
            <thead className="bg-[#F7F8FA] text-[#5B636E] text-[11px] uppercase tracking-wider border-b border-[#E8EAED]">
              <tr>
                <th className="px-5 py-3 font-semibold">Trigger Criteria</th>
                <th className="px-5 py-3 font-semibold">Safety State</th>
                <th className="px-5 py-3 font-semibold">Latch</th>
                <th className="px-5 py-3 font-semibold">Allowed Actions</th>
                <th className="px-5 py-3 font-semibold">Operational Measure</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EAED]">
              {DECISION_RULES.map((r) => (
                <tr key={r.condition} className="hover:bg-[#F7F8FA]/80">
                  <td className="px-5 py-3 font-mono text-[12px] text-[#202328]">{r.condition}</td>
                  <td className="px-5 py-3 font-mono font-semibold text-[#604735]">{r.state}</td>
                  <td className="px-5 py-3 text-[#353B43]">{r.latch}</td>
                  <td className="px-5 py-3 font-mono text-[12px] text-[#4A3527]">{r.actions}</td>
                  <td className="px-5 py-3 text-[#5B636E]">{r.measure}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 7. RBAC */}
      <div className="enterprise-card p-5 space-y-3 text-[12.5px]">
        <h2 className="font-semibold text-[15px] text-[#202328] flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-[#4A3527]" /> 7. Role-Based Access Control (RBAC)
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { role: 'Admin', email: 'admin@cerebralvoice.local', desc: 'Full system governance, queue flush, and authorized safety latch release.' },
            { role: 'Supervisor', email: 'supervisor@cerebralvoice.local', desc: 'Reviews flagged calls, acknowledges handoffs, and releases safety latches.' },
            { role: 'Analyst', email: 'analyst@cerebralvoice.local', desc: 'Inspects session forensics, evaluation metrics, and matched-text consistency.' },
            { role: 'Operator', email: 'operator@cerebralvoice.local', desc: 'Runs live/batch audio sessions and acknowledges/completes recommended actions.' },
          ].map((item) => (
            <div key={item.role} className="rounded-lg bg-[#F7F8FA] border border-[#E8EAED] p-3.5 space-y-1">
              <p className="font-semibold text-[#202328]">{item.role}</p>
              <p className="font-mono text-[11px] text-[#604735]">{item.email}</p>
              <p className="text-[#5B636E]">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 8. Expandable FAQ */}
      <div className="enterprise-card p-5 space-y-3">
        <h2 className="font-semibold text-[15px] text-[#202328] flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-[#604735]" /> 8. Frequently Asked Questions (FAQ)
        </h2>
        <div className="divide-y divide-[#E8EAED] border border-[#E8EAED] rounded-lg overflow-hidden">
          {filteredFaqs.map((f, idx) => {
            const isOpen = openFaq === idx || Boolean(q);
            return (
              <div key={f.q} className="bg-white">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen && !q ? null : idx)}
                  className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-[#F7F8FA] transition-colors"
                >
                  <span className="text-[13px] font-semibold text-[#202328]">{f.q}</span>
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-[#6E7781] shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-[#6E7781] shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 text-[12.5px] text-[#5B636E] leading-relaxed">{f.a}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 9. Queue & Setup */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="enterprise-card p-5 space-y-3 text-[12.5px]">
          <h2 className="font-semibold text-[15px] text-[#202328] flex items-center gap-2">
            <Server className="w-4 h-4 text-[#604735]" /> 9. Asynchronous Audio Queue &amp; Redis Worker
          </h2>
          <p className="text-[#353B43] leading-relaxed">
            When a WAV recording is uploaded via <code className="font-mono text-[#604735]">POST /api/v1/sessions/{'{id}'}/upload</code>,
            Laravel stores the file in <code>storage/app/private/audio/</code>, marks the session as <code>queued</code>, and
            dispatches <code>ProcessAudioJob</code> onto Redis list <code>queues:default</code>.
          </p>
          <p className="text-[#5B636E] leading-relaxed">
            The background worker sends the WAV to Python <code>POST /api/v1/audio/analyze</code>, persists{' '}
            <code>affect_predictions</code>, runs <code>SafetyKernelService</code>, and updates the session to <code>completed</code>.
          </p>
        </div>

        <div className="enterprise-card p-5 space-y-3 text-[12.5px]">
          <h2 className="font-semibold text-[15px] text-[#202328] flex items-center gap-2">
            <Square className="w-4 h-4 text-[#4A3527]" /> 10. Fresh Machine Setup (From git clone)
          </h2>
          <pre className="rounded-lg bg-[#202328] p-3.5 text-[11.5px] font-mono text-[#E8EAED] overflow-x-auto leading-relaxed">{`git clone https://github.com/Sujeesh335/cerebral-voice.git C:\\cerebralvoice
cd C:\\cerebralvoice
copy .env.example .env
copy .env.example backend\\.env
docker compose up --build -d
docker compose exec backend sh -c "printf 'APP_KEY=\\n' | cat - /var/www/html/.env > /tmp/e && mv /tmp/e /var/www/html/.env && php artisan key:generate --force && php artisan migrate:fresh --seed --force"`}</pre>
        </div>
      </div>
    </div>
  );
}
