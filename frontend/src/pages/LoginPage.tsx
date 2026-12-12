import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { login } from '../services/api';

export function LoginPage() {
  const [email, setEmail] = useState('supervisor@cerebralvoice.local');
  const [password, setPassword] = useState('password');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await login(email, password);
      navigate('/');
    } catch {
      setError('Login failed. Check credentials or backend connectivity.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 space-y-5"
      >
        <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xl">
          <ShieldAlert className="w-6 h-6" />
          <h1>Cerebral-Voice AI</h1>
        </div>
        <p className="text-sm text-slate-400">
          Sign in to access voice affect sensing and borrower-protection controls.
        </p>
        {error && <p className="text-sm text-rose-400">{error}</p>}
        <div className="space-y-1">
          <label className="text-xs text-slate-400">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
            required
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-slate-400">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
            required
          />
        </div>
        <button
          type="submit"
          className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-medium text-sm text-white"
        >
          Sign In
        </button>
      </form>
    </div>
  );
}
