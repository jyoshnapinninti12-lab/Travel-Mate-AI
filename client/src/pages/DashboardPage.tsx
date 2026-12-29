import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Compass,
  Download,
  FileJson,
  FileText,
  Luggage,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatDateShort, formatMoney, TRAVEL_STYLE_META } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { DashboardTotals, TripWithSummary } from '../types';

export function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [trips, setTrips] = useState<TripWithSummary[]>([]);
  const [totals, setTotals] = useState<DashboardTotals>({
    trip_count: 0,
    total_days: 0,
    budget_inr: 0,
    spent_inr: 0,
    budget_usd: 0,
    spent_usd: 0,
  });
  const [loading, setLoading] = useState(true);
  const [loadingSample, setLoadingSample] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [exportMenuId, setExportMenuId] = useState<string | null>(null);

  const loadTrips = useCallback(async () => {
    try {
      const data = await api.listTrips();
      setTrips(data.trips);
      setTotals(data.totals);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load trips', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  useEffect(() => {
    if (!exportMenuId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportMenuId(null);
    };
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-export-menu]')) {
        setExportMenuId(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    window.addEventListener('mousedown', handleClick);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('mousedown', handleClick);
    };
  }, [exportMenuId]);

  const handleLoadSample = async () => {
    setLoadingSample(true);
    try {
      const workspace = await api.loadSampleTrip();
      showToast('Loaded 3-day Vizag & Araku Valley sample trip!');
      navigate(`/trips/${workspace.trip.id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load sample trip', 'error');
    } finally {
      setLoadingSample(false);
    }
  };

  const handleDelete = async (trip: TripWithSummary) => {
    const confirmed = window.confirm(`Delete "${trip.title}" and all its days, expenses, and packing items?`);
    if (!confirmed) return;
    setDeletingId(trip.id);
    try {
      await api.deleteTrip(trip.id);
      setTrips((prev) => prev.filter((item) => item.id !== trip.id));
      showToast(`Deleted "${trip.title}"`, 'info');
      await loadTrips();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete trip', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleExport = async (trip: TripWithSummary, format: 'md' | 'json') => {
    setExportMenuId(null);
    try {
      await api.downloadTripExport(trip.id, format, trip.title.toLowerCase().replace(/\s+/g, '-'));
      showToast(`Exported ${format.toUpperCase()} for "${trip.title}"`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed', 'error');
    }
  };

  return (
    <div className="space-y-8 animate-fade-in-up">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-3xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-brand-50/60 p-6 shadow-soft sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-700">
            Travel Workspace
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Hey {user?.full_name?.split(' ')[0] || 'Traveler'}, where to next?
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-slate-500">
            Create an AI-powered day-by-day itinerary, track group budgets in INR or USD, or jump
            straight in with our 3-day Vizag &amp; Araku Valley student trip.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleLoadSample}
            disabled={loadingSample}
            className="inline-flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-800 transition hover:border-brand-300 hover:bg-brand-100 disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4 text-brand-600" />
            {loadingSample ? 'Loading Sample…' : 'Load Sample Trip'}
          </button>
          <Link
            to="/trips/new"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            Plan New Trip
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-400">
            Saved Trips
            <Compass className="h-4 w-4 text-brand-600" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-slate-900">
            {totals.trip_count}
          </div>
          <div className="mt-1 text-xs text-slate-500">Multi-trip isolated workspaces</div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-400">
            Planned Days
            <Calendar className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-slate-900">
            {totals.total_days}
          </div>
          <div className="mt-1 text-xs text-slate-500">Morning, afternoon &amp; evening slots</div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-400">
            Budget Tracked
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {totals.budget_inr > 0 || totals.budget_usd === 0
              ? formatMoney(totals.budget_inr, 'INR')
              : formatMoney(totals.budget_usd, 'USD')}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {totals.budget_usd > 0 && totals.budget_inr > 0
              ? `+ ${formatMoney(totals.budget_usd, 'USD')} in USD trips`
              : 'Combined target budgets'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-400">
            Actual Spend
            <Luggage className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {totals.spent_inr > 0 || totals.spent_usd === 0
              ? formatMoney(totals.spent_inr, 'INR')
              : formatMoney(totals.spent_usd, 'USD')}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {totals.spent_usd > 0 && totals.spent_inr > 0
              ? `+ ${formatMoney(totals.spent_usd, 'USD')} in USD trips`
              : 'Logged across all trips'}
          </div>
        </div>
      </div>

      {/* Trips Grid */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Your Trips</h2>
          <span className="text-xs font-semibold text-slate-400">
            {trips.length} workspace{trips.length === 1 ? '' : 's'}
          </span>
        </div>

        {loading ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
        ) : trips.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
              <MapPin className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">No trips saved yet</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              Start with our instant 3-day Vizag &amp; Araku Valley student trip to explore every
              feature, or plan your own custom destination.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleLoadSample}
                disabled={loadingSample}
                className="inline-flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-5 py-2.5 text-sm font-semibold text-brand-800 hover:bg-brand-100"
              >
                <Sparkles className="h-4 w-4" />
                Load Vizag &amp; Araku Sample
              </button>
              <Link
                to="/trips/new"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
              >
                <Plus className="h-4 w-4" />
                Create Custom Trip
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {trips.map((trip) => {
              const styleMeta = TRAVEL_STYLE_META[trip.travel_style];
              const pct = Math.min(100, Math.max(0, trip.summary.spend_percent));
              const isOver = trip.summary.remaining_budget < 0;
              const packPct =
                trip.summary.packing_total > 0
                  ? Math.round((trip.summary.packing_checked / trip.summary.packing_total) * 100)
                  : 0;

              return (
                <article
                  key={trip.id}
                  className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card transition hover:border-brand-300 hover:shadow-soft"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${styleMeta.badgeClass}`}
                        >
                          {styleMeta.label}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset ${
                            trip.ai_source === 'gemini'
                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                              : 'bg-amber-50 text-amber-700 ring-amber-200'
                          }`}
                        >
                          {trip.ai_source}
                        </span>
                      </div>

                      <div className="relative flex items-center gap-1" data-export-menu>
                        <button
                          type="button"
                          onClick={() =>
                            setExportMenuId((cur) => (cur === trip.id ? null : trip.id))
                          }
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                          aria-label="Export trip"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        {exportMenuId === trip.id && (
                          <div className="absolute right-0 top-9 z-20 w-40 rounded-xl border border-slate-200 bg-white p-1 shadow-float">
                            <button
                              type="button"
                              onClick={() => handleExport(trip, 'md')}
                              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <FileText className="h-3.5 w-3.5 text-brand-600" />
                              Export Markdown
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExport(trip, 'json')}
                              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <FileJson className="h-3.5 w-3.5 text-indigo-600" />
                              Export JSON
                            </button>
                          </div>
                        )}
                        <button
                          type="button"
                          disabled={deletingId === trip.id}
                          onClick={() => handleDelete(trip)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                          aria-label={`Delete ${trip.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <Link to={`/trips/${trip.id}`} className="mt-3 block">
                      <h3 className="text-lg font-bold leading-snug text-slate-900 transition group-hover:text-brand-700">
                        {trip.title}
                      </h3>
                      <div className="mt-1 flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{trip.destination}</span>
                      </div>
                    </Link>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        {formatDateShort(trip.start_date)} – {formatDateShort(trip.end_date)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        {trip.travelers}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-slate-400">
                        {packPct}% packed
                      </span>
                    </div>

                    {/* Budget progress */}
                    <div className="mt-4 rounded-xl bg-slate-50 p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-500">Budget Spent</span>
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            isOver ? 'text-rose-600' : 'text-slate-900'
                          }`}
                        >
                          {formatMoney(trip.summary.actual_spent, trip.currency)} /{' '}
                          {formatMoney(trip.summary.budget_amount, trip.currency)}
                        </span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isOver
                              ? 'bg-rose-500'
                              : pct >= 80
                                ? 'bg-amber-500'
                                : 'bg-brand-600'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {trip.travelers > 1 && (
                        <div className="mt-1.5 text-[11px] text-slate-500">
                          {formatMoney(trip.summary.budget_per_person, trip.currency)} / person
                          budget
                        </div>
                      )}
                    </div>
                  </div>

                  <Link
                    to={`/trips/${trip.id}`}
                    className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    Open Workspace
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
