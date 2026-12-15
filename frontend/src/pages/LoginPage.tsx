import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { login } from '../services/api';
import { BrandLogo } from '../components/BrandLogo';
import { ParticleBackground } from '../components/ParticleBackground';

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
      navigate('/dashboard', { replace: true });
    } catch {
      setError('Authentication failed. Verify credentials or backend status.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#A99E8E] relative overflow-hidden p-6">
      <ParticleBackground />

      <div className="relative z-10 w-full max-w-[430px] editorial-panel p-8 space-y-6 animate-fade-slide">
        <div className="flex items-center justify-between">
          <Link to="/" className="text-[12px] text-[#4A4238] hover:text-[#71836B] inline-flex items-center gap-1 font-medium">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
          </Link>
          <span className="font-mono text-[10.5px] px-2.5 py-0.5 rounded-full bg-[#71836B]/15 text-[#586853] font-semibold">
            RBAC
          </span>
        </div>

        <div className="flex flex-col items-center text-center gap-2.5">
          <div className="w-14 h-14 rounded-2xl bg-[#EFEDE5] border border-[#DCD8CD] flex items-center justify-center">
            <BrandLogo size="md" />
          </div>
          <div>
            <h1 className="font-editorial text-[26px] font-medium text-[#2F2A24]">CEREBRAL-VOICE</h1>
            <p className="text-[12.5px] text-[#675E52] mt-0.5">
              Authorized Operations &amp; Borrower Protection Kernel
            </p>
          </div>
        </div>

        {/* Quick Role Switcher */}
        <div className="space-y-1.5">
          <span className="font-heading text-[11.5px] font-semibold text-[#4A4238]">Select Enterprise Role</span>
          <div className="grid grid-cols-4 gap-1.5">
            {DEMO_ROLES.map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={() => setEmail(r.email)}
                className={`py-1.5 rounded-xl text-[12px] font-semibold border transition-all ${
                  email === r.email
                    ? 'bg-[#71836B] border-[#71836B] text-[#F7F6F1]'
                    : 'bg-[#EFEDE5] border-[#DCD8CD] text-[#4A4238] hover:border-[#71836B]/50'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <p className="text-[12.5px] px-3 py-2 rounded-xl bg-[#4A4238] text-[#F7F6F1]">
              {error}
            </p>
          )}
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-semibold text-[#2F2A24]">Operator / Admin Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl editorial-well px-3.5 py-2.5 text-[13.5px] text-[#2F2A24] focus:outline-none focus:ring-2 focus:ring-[#71836B]/40"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-semibold text-[#2F2A24]">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl editorial-well px-3.5 py-2.5 text-[13.5px] text-[#2F2A24] focus:outline-none focus:ring-2 focus:ring-[#71836B]/40"
              required
            />
          </div>
          <button
            disabled={loading}
            type="submit"
            className="w-full py-2.5 btn-sage disabled:opacity-50 text-[13.5px]"
          >
            {loading ? 'Authenticating...' : 'Sign In to Console'}
          </button>
        </form>

        <div className="pt-4 border-t border-[#4A4238]/12 flex items-center justify-between text-[11.5px] text-[#675E52]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#71836B]" /> Fail-Closed Kernel Enabled
          </span>
          <span className="inline-flex items-center gap-1 font-mono">
            <Lock className="w-3 h-3" /> en-IN · 16 kHz
          </span>
        </div>
      </div>
    </div>
  );
}
