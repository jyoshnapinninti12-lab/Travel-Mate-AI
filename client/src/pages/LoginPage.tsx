import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  MapPin,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authSchema } from '../lib/schemas';

export function LoginPage() {
  const { user, runtimeConfig, signIn, signUp } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  if (user) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const parsed = authSchema.safeParse({
      email,
      password,
      full_name: mode === 'signup' ? fullName || undefined : undefined,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Check your credentials');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        await signIn(parsed.data.email, parsed.data.password);
        showToast('Welcome back to TravelMate AI!');
        navigate(redirectTo, { replace: true });
      } else {
        const res = await signUp(
          parsed.data.email,
          parsed.data.password,
          parsed.data.full_name
        );
        if (res.emailConfirmationRequired) {
          setInfoMessage('Check your inbox to confirm your email, then sign in.');
        } else {
          showToast('Account created! Your travel workspace is ready.');
          navigate('/dashboard', { replace: true });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8F9] lg:grid lg:grid-cols-12">
      {/* Left editorial showcase */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 p-12 text-white lg:col-span-6 lg:flex xl:col-span-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-12 h-80 w-80 rounded-full bg-amber-400/10 blur-3xl"
        />

        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500 text-white shadow-lg">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <div className="text-lg font-bold tracking-tight">TravelMate AI</div>
            <div className="text-xs text-teal-200/80">AI Travel Planning &amp; Budget Advisory</div>
          </div>
        </div>

        <div className="relative max-w-xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-teal-100 backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            Schema-Validated Itineraries · Group Budget Splits · RLS Security
          </div>
          <h1 className="mt-6 text-4xl font-extrabold leading-tight tracking-tight xl:text-5xl">
            Plan smarter trips without blowing the budget.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-300">
            Generate structured morning-to-evening itineraries in INR or USD, regenerate individual
            days with natural notes, track planned vs actual spending, and check off packing lists
            in one calm workspace.
          </p>

          {/* Mini live preview card */}
          <div className="mt-8 rounded-2xl border border-white/10 bg-white/10 p-5 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <MapPin className="h-4 w-4 text-brand-300" />
                Vizag &amp; Araku Valley College Escape
              </div>
              <span className="rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                Sample Ready
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-black/20 p-3">
                <div className="flex items-center gap-1 text-slate-300">
                  <Calendar className="h-3.5 w-3.5" /> Duration
                </div>
                <div className="mt-1 font-mono text-sm font-bold text-white">3 Days</div>
              </div>
              <div className="rounded-xl bg-black/20 p-3">
                <div className="flex items-center gap-1 text-slate-300">
                  <Wallet className="h-3.5 w-3.5" /> Budget
                </div>
                <div className="mt-1 font-mono text-sm font-bold text-white">₹16,000</div>
              </div>
              <div className="rounded-xl bg-black/20 p-3">
                <div className="flex items-center gap-1 text-slate-300">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Per Student
                </div>
                <div className="mt-1 font-mono text-sm font-bold text-brand-300">₹4,000</div>
              </div>
            </div>
          </div>
        </div>

        <div className="relative flex items-center gap-6 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-brand-400" />
            Per-user isolated workspaces
          </span>
          <span>Markdown &amp; JSON export included</span>
        </div>
      </div>

      {/* Right auth card */}
      <div className="flex min-h-screen items-center justify-center p-6 lg:col-span-6 xl:col-span-5">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Compass className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold text-slate-900">
              TravelMate <span className="text-brand-600">AI</span>
            </span>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-7 shadow-soft sm:p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
                {mode === 'login' ? 'Sign in to your workspace' : 'Create your account'}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {mode === 'login'
                  ? 'Access your saved itineraries, budgets, and packing checklists.'
                  : 'Start planning trips in seconds—load the Vizag & Araku sample right after signup.'}
              </p>
            </div>

            <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setInfoMessage(null);
                }}
                className={`rounded-lg py-2 text-xs font-bold transition ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                  setInfoMessage(null);
                }}
                className={`rounded-lg py-2 text-xs font-bold transition ${
                  mode === 'signup'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign Up
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    autoComplete="name"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-3.5 pr-10 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-2.5 rounded p-0.5 text-slate-400 hover:text-slate-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}
              {infoMessage && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
                  {infoMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy
                  ? mode === 'login'
                    ? 'Signing in…'
                    : 'Creating account…'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {runtimeConfig && (
              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-[11px] text-slate-400">
                <span>
                  Auth:{' '}
                  <strong className="text-slate-600">
                    {runtimeConfig.auth_mode === 'supabase' ? 'Supabase Auth' : 'Local Demo Auth'}
                  </strong>
                </span>
                <span>
                  AI:{' '}
                  <strong className="text-slate-600">
                    {runtimeConfig.ai_mode === 'gemini' ? 'Gemini Live' : 'Deterministic Mock'}
                  </strong>
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
