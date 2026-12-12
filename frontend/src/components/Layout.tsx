import {
  Activity,
  AlertTriangle,
  BarChart3,
  ShieldAlert,
  LogOut,
  Radio,
  ShieldCheck,
  BookOpen,
  Terminal,
  Server,
} from 'lucide-react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { clearAuth, getStoredUser } from '../services/api';

const NAV_ITEMS = [
  { to: '/', label: 'Operations Overview', icon: Activity },
  { to: '/alerts', label: 'Safety Alerts & Handoff', icon: AlertTriangle },
  { to: '/evaluation', label: 'Model Governance', icon: BarChart3 },
  { to: '/status', label: 'System Status', icon: Server },
  { to: '/docs', label: 'Documentation & FAQ', icon: BookOpen },
  { to: '/debug', label: 'Debug & Commands', icon: Terminal },
];

export function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getStoredUser();

  const handleLogout = () => {
    clearAuth();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 border-r border-slate-800/80 bg-slate-900/50 flex flex-col justify-between">
        <div>
          <div className="px-5 py-4 border-b border-slate-800/80">
            <Link to="/" className="flex items-center gap-2.5 font-semibold text-base text-emerald-400">
              <div className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <span className="block leading-tight text-slate-100">Cerebral-Voice AI</span>
                <span className="text-[11px] font-normal text-slate-400">Borrower Protection Kernel</span>
              </div>
            </Link>
          </div>

          <nav className="p-3 space-y-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
              const active = location.pathname === to || (to !== '/' && location.pathname.startsWith(to));
              return (
                <Link
                  key={to}
                  to={to}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800/80 space-y-3">
          <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-3 space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-slate-300">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Safety Kernel
              </span>
              <span className="text-emerald-400 font-medium">Fail-Closed</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Language</span>
              <span className="font-mono text-slate-200">en-IN · 16 kHz</span>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800/70 flex items-center justify-between transition-colors"
          >
            <span>Sign out</span>
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b border-slate-800/80 bg-slate-900/30 backdrop-blur px-6 flex items-center justify-between">
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
              <Radio className="w-3 h-3 animate-pulse" /> Real-Time Telemetry Ready
            </span>
            <span className="hidden sm:inline font-mono text-slate-500">
              Window: 1000ms · Hop: 500ms · Model: cva-mvp-0.1-baseline
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="px-2.5 py-1 rounded-md bg-slate-800 text-emerald-300 border border-slate-700 capitalize font-medium">
              Role: {user?.role ?? 'Operator'}
            </span>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
