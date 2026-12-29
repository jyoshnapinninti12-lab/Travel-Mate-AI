import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Sparkles,
  Database,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function AppShell({ children }: { children: ReactNode }) {
  const { user, runtimeConfig, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      isActive
        ? 'bg-brand-50 text-brand-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F8F9]">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link to="/dashboard" className="group flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-teal-700 text-white shadow-sm transition group-hover:scale-[1.03]">
                <Compass className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <div className="text-[15px] font-bold tracking-tight text-slate-900">
                  TravelMate <span className="text-brand-600">AI</span>
                </div>
                <div className="hidden text-[11px] font-medium text-slate-400 sm:block">
                  Planner &amp; Budget Advisor
                </div>
              </div>
            </Link>

            <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
              <NavLink to="/dashboard" className={navLinkClass}>
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </NavLink>
              <NavLink to="/trips/new" className={navLinkClass}>
                <Plus className="h-4 w-4" />
                New Trip
              </NavLink>
            </nav>
          </div>

          <div className="hidden items-center gap-3 md:flex">
            {runtimeConfig && (
              <div className="flex items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${
                    runtimeConfig.ai_mode === 'gemini'
                      ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                      : 'bg-amber-50 text-amber-800 ring-amber-200'
                  }`}
                  title={
                    runtimeConfig.ai_mode === 'gemini'
                      ? 'Live Gemini AI itinerary generation active'
                      : 'Deterministic local fallback active (add GEMINI_API_KEY for live Gemini)'
                  }
                >
                  <Sparkles className="h-3 w-3" />
                  {runtimeConfig.ai_mode === 'gemini' ? 'Gemini Live' : 'Mock AI Mode'}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${
                    runtimeConfig.storage_mode === 'supabase'
                      ? 'bg-sky-50 text-sky-700 ring-sky-200'
                      : 'bg-slate-100 text-slate-600 ring-slate-200'
                  }`}
                  title={
                    runtimeConfig.storage_mode === 'supabase'
                      ? 'Connected to Supabase PostgreSQL with RLS'
                      : 'Local JSON store active (add SUPABASE_URL & SUPABASE_ANON_KEY for PostgreSQL)'
                  }
                >
                  <Database className="h-3 w-3" />
                  {runtimeConfig.storage_mode === 'supabase' ? 'Supabase RLS' : 'Local Store'}
                </span>
              </div>
            )}

            <div className="h-5 w-px bg-slate-200" />

            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-800">
                {(user?.full_name || user?.email || 'T').slice(0, 1).toUpperCase()}
              </div>
              <div className="max-w-[140px] truncate text-sm font-medium text-slate-700">
                {user?.full_name || user?.email}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 md:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              <NavLink
                to="/dashboard"
                className={navLinkClass}
                onClick={() => setMobileOpen(false)}
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </NavLink>
              <NavLink
                to="/trips/new"
                className={navLinkClass}
                onClick={() => setMobileOpen(false)}
              >
                <Plus className="h-4 w-4" />
                New Trip
              </NavLink>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="truncate text-xs font-medium text-slate-500">{user?.email}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {children}
      </main>

      <footer className="border-t border-slate-200/70 bg-white/60">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-slate-400 sm:flex-row sm:px-6 lg:px-8">
          <span>TravelMate AI — Structured Itinerary, Budget &amp; Packing Workspaces</span>
          <span className="font-mono">
            {runtimeConfig?.storage_mode === 'supabase' ? 'PostgreSQL + RLS' : 'Local Demo Store'} ·{' '}
            {runtimeConfig?.ai_mode === 'gemini' ? 'Gemini API' : 'Deterministic Mock'}
          </span>
        </div>
      </footer>
    </div>
  );
}
