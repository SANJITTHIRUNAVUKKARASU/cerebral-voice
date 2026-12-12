import { useMemo, useState } from 'react';
import { Terminal, Search, Copy, Check, Wrench } from 'lucide-react';

interface DebugEntry {
  id: string;
  category:
    | 'Startup & Offline'
    | 'Docker & WSL2'
    | 'Database & Auth'
    | 'Frontend & Vite'
    | 'AI Service & Audio'
    | 'Git & Recovery';
  title: string;
  symptom: string;
  command: string;
  explanation: string;
}

const DEBUG_ENTRIES: DebugEntry[] = [
  {
    id: 'offline-start',
    category: 'Startup & Offline',
    title: 'Start Full Stack Offline (Daily Launcher)',
    symptom: 'You want to start all 7 services (React, Laravel, Queue, Reverb, AI, Postgres, Redis) without internet and see URLs.',
    command: 'cd C:\\cerebralvoice; .\\start.ps1',
    explanation:
      'Runs docker compose up -d using locally cached images and prints all service URLs, login credentials, and sample WAV paths. Skips composer install because vendor/ is already cached in the container volume.',
  },
  {
    id: 'stop-stack',
    category: 'Startup & Offline',
    title: 'Stop All Containers Cleanly',
    symptom: 'You want to shut down the stack before restarting Windows or switching projects.',
    command: 'cd C:\\cerebralvoice; docker compose down',
    explanation:
      'Gracefully stops and removes containers and the bridge network while preserving PostgreSQL, Redis, and HuggingFace volumes.',
  },
  {
    id: 'wsl-lock',
    category: 'Docker & WSL2',
    title: 'Fix WSL2 Virtual Disk Lock (device /dev/sdg busy)',
    symptom: 'Docker Desktop shows "There was a problem with WSL: device /dev/sdg is not usable: device or resource busy" after an interrupted build.',
    command: 'wsl --shutdown',
    explanation:
      'Cleanly terminates the WSL2 VM and releases the locked Docker VHDX virtual disk. Quit Docker Desktop first, run wsl --shutdown, then reopen Docker Desktop until Engine running is green.',
  },
  {
    id: 'check-ps',
    category: 'Docker & WSL2',
    title: 'Check All Container Statuses & Health',
    symptom: 'A page is not loading or API calls time out and you want to see which service is unhealthy or exited.',
    command: 'cd C:\\cerebralvoice; docker compose ps',
    explanation:
      'Lists all 7 containers with their uptime, healthcheck status (healthy/unhealthy), and mapped host ports (5173, 8000, 8001, 8080).',
  },
  {
    id: 'view-logs',
    category: 'Docker & WSL2',
    title: 'Inspect Live Container Logs',
    symptom: 'You need to see real-time HTTP requests, queue job execution, or Python AI errors.',
    command: 'cd C:\\cerebralvoice; docker compose logs -f --tail=50 backend queue ai-service',
    explanation:
      'Streams the last 50 log lines and follows new output for Laravel API, Queue Worker, and Python AI Service simultaneously. Press Ctrl+C to stop watching.',
  },
  {
    id: 'rebuild-plain',
    category: 'Docker & WSL2',
    title: 'Rebuild Images With Live Step-by-Step Output',
    symptom: 'Dockerfiles or requirements.txt changed and you want visible build progress without buffered output.',
    command: 'cd C:\\cerebralvoice; docker compose build --progress=plain; docker compose up -d',
    explanation:
      'Builds all Docker images with unbuffered stdout so you can see every pip/composer/npm step, then starts the updated containers.',
  },
  {
    id: 'migrate-fresh',
    category: 'Database & Auth',
    title: 'Reset Database Schema & Seed Enterprise Users',
    symptom: 'Migration fails with "relation users already exists" or login returns 401 for seeded accounts.',
    command: 'cd C:\\cerebralvoice; docker compose exec backend php artisan migrate:fresh --seed --force',
    explanation:
      'Drops all tables in PostgreSQL, runs all 11 migrations (including Sanctum personal_access_tokens) in order, and seeds Admin, Supervisor, Analyst, and Operator accounts plus the active model version.',
  },
  {
    id: 'db-seed',
    category: 'Database & Auth',
    title: 'Re-Seed Users Without Dropping Session Data',
    symptom: 'You want to update or restore the 4 enterprise roles without wiping existing recorded sessions.',
    command: 'cd C:\\cerebralvoice; docker compose exec backend php artisan db:seed --force',
    explanation:
      'Runs DatabaseSeeder::run() using updateOrInsert so existing sessions and predictions are untouched while user roles and active model rows are refreshed.',
  },
  {
    id: 'test-login-ps',
    category: 'Database & Auth',
    title: 'Test Laravel Login API Directly From PowerShell',
    symptom: 'Browser login hangs or fails and you want to isolate whether the issue is Laravel or the browser.',
    command:
      'Invoke-WebRequest -Uri "http://localhost:8000/api/v1/auth/login" -Method POST -ContentType "application/json" -Headers @{Accept="application/json"} -Body \'{"email":"supervisor@cerebralvoice.local","password":"password"}\' | Select-Object StatusCode, Content',
    explanation:
      'Sends a direct POST request to Laravel bypassing CORS and Vite. Should return HTTP 200 with a Sanctum Bearer token in under 1 second.',
  },
  {
    id: 'laravel-log',
    category: 'Database & Auth',
    title: 'Read Latest Laravel 500 Exception Stack Trace',
    symptom: 'An API endpoint returns HTTP 500 Internal Server Error (e.g., SQLite fallback or missing migration).',
    command: 'Get-Content -Tail 40 C:\\cerebralvoice\\backend\\storage\\logs\\laravel.log',
    explanation:
      'Prints the last 40 lines of Laravel’s log file directly from the Windows bind mount so you can see the exact file, line number, and SQL/PHP exception.',
  },
  {
    id: 'restart-backend',
    category: 'Database & Auth',
    title: 'Restart Backend, Queue & Reverb After PHP/Env Edits',
    symptom: 'You updated .env, routes, or controllers and want PHP workers and queue consumers to reload.',
    command: 'cd C:\\cerebralvoice; docker compose restart backend queue reverb',
    explanation:
      'Restarts all 3 Laravel runtime containers so PHP CLI workers and long-running queue/Reverb daemons pick up fresh code and environment variables.',
  },
  {
    id: 'queue-logs-check',
    category: 'Docker & WSL2',
    title: 'Inspect Queue Worker Logs & Failed Jobs',
    symptom: 'Uploaded WAV files stay in "queued" state or System Status shows Laravel Queue Worker as DEGRADED.',
    command: 'cd C:\\cerebralvoice; docker compose logs --tail=40 queue; docker compose exec backend php artisan queue:failed',
    explanation:
      'Shows the queue container output and lists any jobs in PostgreSQL failed_jobs table so you can see why a WAV job failed.',
  },
  {
    id: 'queue-retry-all',
    category: 'Database & Auth',
    title: 'Retry Failed Queue Jobs & Rebuild Worker',
    symptom: 'Jobs failed earlier (e.g., before AI service restarted) and need to be re-queued.',
    command: 'cd C:\\cerebralvoice; docker compose exec backend php artisan queue:retry all; docker compose up --build -d backend queue',
    explanation:
      'Re-dispatches all failed jobs back onto Redis queues:default and ensures both the backend background worker and queue container are running.',
  },
  {
    id: 'restart-frontend',
    category: 'Frontend & Vite',
    title: 'Refresh Vite Dev Server When UI Shows Cached Version',
    symptom: 'Even after Ctrl+F5, the browser shows an older UI build inside Docker.',
    command: 'cd C:\\cerebralvoice; docker compose restart frontend',
    explanation:
      'Restarts the Vite dev container and clears its in-memory module graph; vite.config.ts also uses watch.usePolling=true for Windows bind mounts.',
  },
  {
    id: 'frontend-test-build',
    category: 'Frontend & Vite',
    title: 'Run Frontend Vitest Suite & TypeScript Build',
    symptom: 'You want to verify there are zero TypeScript or React component errors before a demo.',
    command: 'cd C:\\cerebralvoice\\frontend; npm test -- --run; npm run build',
    explanation:
      'Executes Vitest unit/component tests and runs tsc -b && vite build to verify strict TypeScript compilation and bundle generation.',
  },
  {
    id: 'gen-samples',
    category: 'AI Service & Audio',
    title: 'Generate All 5 Synthetic Category WAV Files',
    symptom: 'You need fresh demo WAV files for Calm, Stressed, Angry, Distressed/Panic, and 8 kHz Telephony.',
    command: 'cd C:\\cerebralvoice\\ai-service; .\\.venv\\Scripts\\python.exe scripts\\generate_sample_wav.py',
    explanation:
      'Generates 5 deterministic synthetic WAVs in C:\\cerebralvoice\\storage\\samples\\ tuned to trigger each affect class and safety state.',
  },
  {
    id: 'pytest-ai',
    category: 'AI Service & Audio',
    title: 'Run Python AI & Fail-Closed Safety Kernel Tests',
    symptom: 'You want to verify 8kHz->16kHz resampling, 1s/0.5s windowing, WebSocket JWT auth, and Hypothesis latch invariants.',
    command: 'cd C:\\cerebralvoice\\ai-service; .\\.venv\\Scripts\\pytest.exe -v',
    explanation:
      'Runs all 10 Pytest + Hypothesis property-based tests against preprocessing, FastAPI endpoints, WebSocket sequence-gap fail-closed logic, and demo WAVs.',
  },
  {
    id: 'ai-health',
    category: 'AI Service & Audio',
    title: 'Verify Python AI Service Health & Active Model',
    symptom: 'Uploads stay in "queued" or live mic streaming fails to connect to port 8001.',
    command: 'Invoke-RestMethod -Uri "http://localhost:8001/health"',
    explanation:
      'Queries FastAPI’s /health endpoint on port 8001 and returns the service status and active model version.',
  },
  {
    id: 'git-sync',
    category: 'Git & Recovery',
    title: 'Commit & Push Changes to GitHub',
    symptom: 'You made local edits or generated new scripts and want to back them up to origin/main.',
    command: 'cd C:\\cerebralvoice; git status; git add -A; git commit -m "Update project"; git push origin main',
    explanation:
      'Checks modified files, stages changes (respecting .gitignore), creates a commit, and pushes to GitHub.',
  },
];

const CATEGORIES = [
  'All',
  'Startup & Offline',
  'Docker & WSL2',
  'Database & Auth',
  'Frontend & Vite',
  'AI Service & Audio',
  'Git & Recovery',
] as const;

export function DebugPlaybookPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DEBUG_ENTRIES.filter((entry) => {
      const catMatch = category === 'All' || entry.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.symptom.toLowerCase().includes(q) ||
        entry.command.toLowerCase().includes(q) ||
        entry.explanation.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const handleCopy = async (id: string, command: string) => {
    try {
      await navigator.clipboard.writeText(command);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
    } catch {
      // Clipboard API fallback not needed in modern localhost browsers
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
          <Terminal className="w-5 h-5 text-emerald-400" />
          Debug &amp; Operations Command Playbook
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Searchable troubleshooting runbook with copy-ready PowerShell commands and explanations for demo &amp; local operations
        </p>
      </div>

      {/* Search & Category Filter */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search errors, symptoms, or commands (e.g. wsl, 500, sqlite, migrate, pytest, cached)..."
            className="w-full rounded-lg bg-slate-950 border border-slate-700 pl-10 pr-4 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 rounded-md border transition-colors ${
                category === cat
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Results Count */}
      <p className="text-xs text-slate-400">
        Showing <strong className="text-slate-200">{filtered.length}</strong> of {DEBUG_ENTRIES.length} commands
      </p>

      {/* Command Cards */}
      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-8 text-center text-sm text-slate-400">
            No matching debug commands found. Try clearing your search filter.
          </div>
        ) : (
          filtered.map((entry) => (
            <div
              key={entry.id}
              className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <span className="inline-block px-2 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/20 text-[10px] font-medium">
                    {entry.category}
                  </span>
                  <h2 className="font-semibold text-sm text-slate-100 flex items-center gap-2">
                    <Wrench className="w-3.5 h-3.5 text-amber-400" /> {entry.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(entry.id, entry.command)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                >
                  {copiedId === entry.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy Command
                    </>
                  )}
                </button>
              </div>

              <p className="text-xs text-amber-200/90">
                <strong className="text-amber-300">When to use / Problem:</strong> {entry.symptom}
              </p>

              <pre className="rounded-lg bg-slate-950 border border-slate-800 p-3 text-xs font-mono text-emerald-300 overflow-x-auto">
                {entry.command}
              </pre>

              <p className="text-xs text-slate-400 leading-relaxed">
                <strong className="text-slate-300">How it works:</strong> {entry.explanation}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
