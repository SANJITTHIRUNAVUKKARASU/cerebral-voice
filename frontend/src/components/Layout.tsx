import { Activity, AlertTriangle, BarChart3, ShieldAlert, LogOut } from 'lucide-react';
import { Link, Outlet, useNavigate } from 'react-router-dom';

export function Layout() {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('cv_auth_token');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2 font-semibold text-lg text-emerald-400">
            <ShieldAlert className="w-5 h-5" />
            <span>Cerebral-Voice AI</span>
          </Link>
          <nav className="flex items-center gap-4 text-sm text-slate-300">
            <Link to="/" className="hover:text-white flex items-center gap-1">
              <Activity className="w-4 h-4" /> Dashboard
            </Link>
            <Link to="/alerts" className="hover:text-white flex items-center gap-1">
              <AlertTriangle className="w-4 h-4" /> Alerts
            </Link>
            <Link to="/evaluation" className="hover:text-white flex items-center gap-1">
              <BarChart3 className="w-4 h-4" /> Evaluation
            </Link>
          </nav>
        </div>
        <button
          onClick={handleLogout}
          className="text-sm text-slate-400 hover:text-white flex items-center gap-1.5"
        >
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      </header>
      <main className="flex-1 max-w-6xl w-full mx-auto p-6">
        <Outlet />
      </main>
    </div>
  );
}
