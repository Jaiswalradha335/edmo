import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, GraduationCap, ShieldCheck, Sparkles, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please check your credentials.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Left branding panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between bg-slate-950 p-12 text-white relative overflow-hidden">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-indigo-600/20 blur-3xl" />
        <div className="absolute -left-24 bottom-0 h-80 w-80 rounded-full bg-blue-600/15 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 shadow-lg shadow-indigo-900/50">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <div className="text-lg font-bold tracking-tight">EDMO 360</div>
            <div className="text-xs font-medium text-indigo-300">Connected University</div>
          </div>
        </div>

        <div className="relative max-w-md space-y-6">
          <h1 className="text-3xl font-bold leading-tight tracking-tight">
            Agentic Admissions Marketing &amp; Compliance Platform
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Plan university recruitment events from brief to simulated launch with AI-assisted asset generation, strict server-side compliance enforcement, and permanent audit history.
          </p>

          <div className="space-y-3 pt-2">
            {[
              { icon: Sparkles, text: 'Smart channel mix recommendations & budget modeling' },
              { icon: ShieldCheck, text: 'Automated Google Ads, guarantee & consent compliance' },
              { icon: Lock, text: 'Role-based approvals backed by persistent SQLite audit logs' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-sm text-slate-200">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-indigo-300">
                  <Icon className="h-4 w-4" />
                </div>
                <span>{text}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative text-xs text-slate-400">
          Connected University · Simulated Admissions Marketing Suite
        </div>
      </div>

      {/* Right login form */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold text-slate-900">EDMO 360</div>
              <div className="text-xs text-slate-500">Connected University</div>
            </div>
          </div>

          <div className="card p-7 sm:p-8 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">Sign in to your account</h2>
            <p className="mt-1 text-sm text-slate-500">
              Use your Connected University workspace credentials to continue.
            </p>

            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="email" className="label">
                  Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  className="input"
                  placeholder="marketing@example.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="password" className="label">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="input"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <button type="submit" disabled={busy} className="btn-primary w-full py-2.5">
                {busy ? 'Signing in…' : 'Sign In'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Demo Workspace Accounts
              </div>
              <div className="mt-2.5 space-y-2 text-xs text-slate-600">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-slate-900">Marketing:</span>{' '}
                    <code>marketing@example.edu</code>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEmail('marketing@example.edu')}
                    className="font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    Fill email
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-slate-900">Admissions Advisor:</span>{' '}
                    <code>admissions@example.edu</code>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEmail('admissions@example.edu')}
                    className="font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    Fill email
                  </button>
                </div>
                <p className="pt-1 text-[11px] text-slate-500">
                  Demo passwords are documented in <code>README.md</code> and verified against bcrypt hashes in SQLite.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
