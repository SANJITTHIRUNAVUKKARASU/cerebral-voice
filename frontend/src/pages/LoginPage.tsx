import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { login } from '../services/api';
import { BrandLogo } from '../components/BrandLogo';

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
    <div className="min-h-screen flex items-center justify-center bg-[#05080f] p-6">
      <div className="w-full max-w-md rounded-xl border border-sky-500/30 hud-card p-8 space-y-6">
        <div className="flex flex-col items-center text-center gap-2.5">
          <BrandLogo size="lg" />
          <div>
            <h1 className="font-display font-bold text-2xl tracking-widest text-slate-100">CEREBRAL-VOICE</h1>
            <p className="text-xs text-slate-400">Authorized Operations &amp; Borrower Protection Kernel</p>
          </div>
        </div>

        {/* Quick Role Switcher */}
        <div className="space-y-1.5">
          <span className="text-[11px] text-slate-400">Select Enterprise Role:</span>
          <div className="grid grid-cols-4 gap-1.5">
            {DEMO_ROLES.map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={() => setEmail(r.email)}
                className={`py-1.5 rounded-md text-xs font-medium border transition-colors ${
                  email === r.email
                    ? 'bg-sky-500/15 border-sky-400/60 text-sky-300'
                    : 'bg-[#070b13] border-slate-800 text-slate-400 hover:text-slate-200'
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
              className="w-full rounded-lg bg-[#070b13] border border-slate-700 px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-sky-400"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg bg-[#070b13] border border-slate-700 px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-sky-400"
              required
            />
          </div>
          <button
            disabled={loading}
            type="submit"
            className="w-full py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 font-semibold text-sm text-white transition-colors shadow-[0_0_16px_rgba(14,165,233,0.25)]"
          >
            {loading ? 'Authenticating...' : 'Sign In to Console'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
          <span className="flex items-center gap-1">
            <Lock className="w-3 h-3 text-emerald-400" /> Fail-Closed Kernel Enabled
          </span>
          <span className="font-mono">RBAC · en-IN</span>
        </div>
      </div>
    </div>
  );
}
