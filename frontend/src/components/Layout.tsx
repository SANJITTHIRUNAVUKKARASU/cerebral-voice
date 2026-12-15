import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Server,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { clearAuth, getStoredUser } from '../services/api';
import { BrandLogo } from './BrandLogo';
import { ParticleBackground } from './ParticleBackground';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Operations Overview', icon: Activity },
  { to: '/alerts', label: 'Safety Alerts & Handoff', icon: AlertTriangle },
  { to: '/evaluation', label: 'Model Governance', icon: BarChart3 },
  { to: '/status', label: 'System Status', icon: Server },
  { to: '/docs', label: 'Documentation & FAQ', icon: BookOpen },
  { to: '/debug', label: 'Debug & Commands', icon: Terminal },
];

function getPageTitle(pathname: string): string {
  if (pathname === '/dashboard') return 'Operations Overview';
  if (pathname.startsWith('/sessions/')) return 'Session Forensics';
  const match = NAV_ITEMS.find((n) => pathname.startsWith(n.to));
  return match?.label ?? 'Operations Overview';
}

export function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getStoredUser();
  const [expanded, setExpanded] = useState(false);

  const handleLogout = () => {
    clearAuth();
    navigate('/login');
  };

  const currentPage = getPageTitle(location.pathname);

  return (
    <div className="min-h-screen bg-[#A99E8E] text-[#2F2A24] relative pb-24 lg:pb-10">
      <ParticleBackground />

      {/* Minimalist Top Bar */}
      <header className="sticky top-0 z-20 bg-[#F7F6F1]/90 backdrop-blur-md border-b border-[#4A4238]/12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="flex items-center gap-2.5 group shrink-0">
              <BrandLogo size="sm" />
              <span className="font-heading font-semibold text-[14px] text-[#2F2A24] group-hover:text-[#71836B] transition-colors">
                CEREBRAL-VOICE
              </span>
            </Link>
            <span className="hidden sm:inline text-[#4A4238]/30">/</span>
            <span className="hidden sm:inline font-heading font-medium text-[13.5px] text-[#4A4238] truncate">
              {currentPage}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFEDE5] border border-[#DCD8CD] text-[#586853] text-[11px] font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 text-[#71836B]" />
              Telemetry Ready · Fail-Closed
            </span>
            <Link
              to="/alerts"
              title="Safety Alerts Queue"
              className="p-2 rounded-xl bg-[#EFEDE5] hover:bg-[#71836B]/15 text-[#4A4238] hover:text-[#71836B] transition-colors relative"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#71836B]" />
            </Link>
            <span className="px-3 py-1 rounded-full bg-[#71836B] text-[#F7F6F1] capitalize text-[12px] font-semibold">
              Role: {user?.role ?? 'Supervisor'}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              className="p-2 rounded-xl bg-[#EFEDE5] hover:bg-[#4A4238] text-[#4A4238] hover:text-[#F7F6F1] transition-colors"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Desktop Floating Icon Navigation Dock */}
      <nav
        aria-label="Primary Navigation"
        className="hidden lg:flex fixed left-5 top-1/2 -translate-y-1/2 z-30 flex-col gap-2 p-2.5 rounded-2xl bg-[#F7F6F1]/95 backdrop-blur-md border border-[#4A4238]/15 shadow-[0_14px_34px_rgba(47,42,36,0.14)] transition-all duration-300"
      >
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          aria-label="Toggle navigation labels"
          className="self-end p-1.5 rounded-lg text-[#675E52] hover:text-[#71836B] hover:bg-[#EFEDE5] transition-colors"
        >
          {expanded ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>

        {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
          const active = location.pathname === to || (to !== '/dashboard' && location.pathname.startsWith(to));
          return (
            <Link
              key={to}
              to={to}
              className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 hover:-translate-y-0.5 ${
                active
                  ? 'bg-[#71836B] text-[#F7F6F1] shadow-sm'
                  : 'text-[#4A4238] hover:bg-[#71836B]/14 hover:text-[#586853]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
              {expanded ? (
                <span className="whitespace-nowrap pr-1">{label}</span>
              ) : (
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-full ml-3 px-3 py-1.5 rounded-lg bg-[#2F2A24] text-[#F7F6F1] text-[12px] font-medium whitespace-nowrap shadow-lg">
                  {label}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Mobile Floating Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-3 left-3 right-3 z-30 flex items-center justify-around p-2 rounded-2xl bg-[#F7F6F1]/95 backdrop-blur-md border border-[#4A4238]/15 shadow-[0_12px_30px_rgba(47,42,36,0.18)]"
      >
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
          const active = location.pathname === to || (to !== '/dashboard' && location.pathname.startsWith(to));
          return (
            <Link
              key={to}
              to={to}
              title={label}
              aria-label={label}
              className={`p-2.5 rounded-xl transition-all ${
                active ? 'bg-[#71836B] text-[#F7F6F1]' : 'text-[#4A4238] hover:bg-[#71836B]/15'
              }`}
            >
              <Icon className="w-4 h-4" />
            </Link>
          );
        })}
      </nav>

      {/* Main Content */}
      <main
        className={`relative z-10 max-w-[1380px] w-full mx-auto px-4 sm:px-8 pt-6 transition-all duration-300 ${
          expanded ? 'lg:pl-64' : 'lg:pl-24'
        }`}
      >
        <Outlet />
      </main>
    </div>
  );
}
