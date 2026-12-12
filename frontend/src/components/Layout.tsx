import {
  Activity,
  AlertTriangle,
  BarChart3,
  LogOut,
  Radio,
  BookOpen,
  Terminal,
  Server,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { clearAuth, getStoredUser } from '../services/api';
import { BrandLogo } from './BrandLogo';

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
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = () => {
    clearAuth();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#04070d] text-slate-100 flex">
      {/* Sidebar */}
      <aside
        className={`${
          collapsed ? 'w-20' : 'w-64'
        } shrink-0 border-r border-slate-800/70 bg-[#060a12] flex flex-col justify-between relative transition-all duration-200`}
      >
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label="Toggle sidebar"
          className="absolute -right-3 top-1/2 -translate-y-1/2 z-20 w-6 h-10 rounded-md bg-[#0b1220] border border-slate-700/80 text-slate-400 hover:text-sky-300 flex items-center justify-center shadow-lg"
        >
          {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>

        <div>
          <div className="px-4 py-6 border-b border-slate-800/60 flex flex-col items-center text-center">
            <Link to="/" className="flex flex-col items-center gap-2.5 group">
              <BrandLogo size={collapsed ? 'sm' : 'lg'} />
              {!collapsed && (
                <div>
                  <span className="block font-display font-bold text-xl tracking-widest text-slate-100 group-hover:text-sky-300 transition-colors">
                    CEREBRAL-VOICE
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">
                    Borrower Protection Kernel
                  </span>
                </div>
              )}
            </Link>
          </div>

          <nav className="py-4 px-2 space-y-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
              const active = location.pathname === to || (to !== '/' && location.pathname.startsWith(to));
              return (
                <Link
                  key={to}
                  to={to}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-md text-xs font-medium transition-all ${
                    active
                      ? 'bg-gradient-to-r from-sky-500/15 to-transparent text-sky-300 border-l-2 border-sky-400'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 border-l-2 border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-sky-400' : 'text-slate-500'}`} />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800/60 space-y-3">
          <div className="rounded-lg bg-[#090e18] border border-slate-800/80 p-3 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between text-slate-400">
              <span>Safety Kernel:</span>
              <span className="font-mono font-semibold text-emerald-400">FAIL-CLOSED [ACTIVE]</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Language:</span>
              <span className="font-mono text-slate-200">en-IN · 16 kHz</span>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full px-3 py-2 rounded-md text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800/60 flex items-center gap-2 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b border-slate-800/70 bg-[#070b13]/90 backdrop-blur px-6 flex items-center justify-between">
          <div className="flex items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-2 text-emerald-400 font-medium">
              <Radio className="w-4 h-4 animate-pulse" />
              <span>Real-Time Telemetry Ready</span>
            </span>
            <span className="hidden md:inline font-mono text-[11px] text-slate-500 border-l border-slate-800 pl-3">
              Window: 1000ms · Hop: 500ms · Model: cva-mvp-0.1-baseline
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="px-3 py-1 rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/40 capitalize font-medium shadow-[0_0_10px_rgba(245,158,11,0.12)]">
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
