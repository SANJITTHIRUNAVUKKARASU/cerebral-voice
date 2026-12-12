import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, Lock } from 'lucide-react';
import { login } from '../services/api';

const DEMO_ROLES = [
  { label: 'Admin', email: 'admin@cerebralvoice.local' },
  { label: 'Supervisor', email: 'supervisor@cerebralvoice.local' },
  { label: 'Analyst', email: 'analyst@cerebralvoice.local' },
  { label: 'Operator', email: 'operator@cerebralvoice.local' },
];

export function LoginPage() {
  const [email, setEmail] = useState('supervisor@cerebralvoice.local');
  const [password, setPassword] = useState('password');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch {
      setError('Authentication failed. Verify credentials or backend status.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-8 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-semibold text-lg text-slate-100">Cerebral-Voice AI</h1>
            <p className="text-xs text-slate-400">Authorized Operations & Borrower-Protection Console</p>
          </div>
        </div>

        {/* Quick Role Switcher for Local MVP Testing */}
        <div className="space-y-1.5">
          <span className="text-[11px] text-slate-400">Select Enterprise Role (local demo):</span>
          <div className="grid grid-cols-4 gap-1.5">
            {DEMO_ROLES.map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={() => setEmail(r.email)}
                className={`py-1.5 rounded-md text-xs font-medium border transition-colors ${
                  email === r.email
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <p className="text-xs px-3 py-2 rounded-md bg-rose-500/10 border border-rose-500/30 text-rose-300">
              {error}
            </p>
          )}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Operator / Admin Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              required
            />
          </div>
          <button
            disabled={loading}
            type="submit"
            className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 font-semibold text-sm text-white transition-colors"
          >
            {loading ? 'Authenticating...' : 'Sign In to Console'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span className="flex items-center gap-1">
            <Lock className="w-3 h-3" /> Fail-Closed Kernel Enabled
          </span>
          <span>RBAC · en-IN</span>
        </div>
      </div>
    </div>
  );
}
