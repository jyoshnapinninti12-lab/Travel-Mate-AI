import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckSquare,
  Download,
  Edit3,
  FileJson,
  FileText,
  MapPin,
  Moon,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Sunset,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { BudgetTracker } from '../components/BudgetTracker';
import { EditDayModal, RegenerateDayModal } from '../components/DayModals';
import { PackingChecklist } from '../components/PackingChecklist';
import { api } from '../lib/api';
import {
  formatDateFull,
  formatDateShort,
  formatMoney,
  INTEREST_META,
  TRAVEL_STYLE_META,
} from '../lib/format';
import { useToast } from '../context/ToastContext';
import type {
  ExpenseCategory,
  ItineraryDay,
  ItinerarySlot,
  PackingCategory,
  PackingItem,
  TripWorkspace,
} from '../types';

type WorkspaceTab = 'itinerary' | 'budget' | 'packing';

export function TripWorkspacePage() {
  const { tripId = '' } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [workspace, setWorkspace] = useState<TripWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('itinerary');
  const [selectedDayNum, setSelectedDayNum] = useState<number>(1);

  const [regenModalDay, setRegenModalDay] = useState<ItineraryDay | null>(null);
  const [editModalDay, setEditModalDay] = useState<ItineraryDay | null>(null);
  const [regeneratingAll, setRegeneratingAll] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const loadWorkspace = useCallback(async () => {
    if (!tripId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.getTripWorkspace(tripId);
      setWorkspace(data);
      setSelectedDayNum((prev) => {
        if (data.days.some((d) => d.day_number === prev)) return prev;
        return data.days[0]?.day_number || 1;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load trip');
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    if (!exportOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportOpen(false);
    };
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-export-menu]')) {
        setExportOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    window.addEventListener('mousedown', handleClick);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('mousedown', handleClick);
    };
  }, [exportOpen]);

  const handleRegenerateAll = async () => {
    if (!workspace) return;
    setRegeneratingAll(true);
    try {
      const updated = await api.generateItinerary(workspace.trip.id);
      setWorkspace(updated);
      setSelectedDayNum(updated.days[0]?.day_number || 1);
      showToast(
        updated.source === 'gemini'
          ? 'Regenerated full itinerary with Gemini AI!'
          : 'Regenerated full itinerary (mock fallback).'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Regeneration failed', 'error');
    } finally {
      setRegeneratingAll(false);
    }
  };

  const handleRegenerateDay = async (userNote: string) => {
    if (!workspace || !regenModalDay) return;
    const res = await api.regenerateDay(workspace.trip.id, regenModalDay.day_number, userNote);
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            trip: { ...prev.trip, ai_source: res.source },
            days: prev.days.map((d) => (d.day_number === res.day.day_number ? res.day : d)),
            summary: res.summary,
          }
        : prev
    );
    showToast(
      `Day ${res.day.day_number} refreshed (${res.source === 'gemini' ? 'Gemini AI' : 'mock'})!`
    );
  };

  const handleSaveDay = async (payload: {
    theme: string;
    morning: ItinerarySlot;
    afternoon: ItinerarySlot;
    evening: ItinerarySlot;
  }) => {
    if (!workspace || !editModalDay) return;
    const res = await api.updateDay(workspace.trip.id, editModalDay.day_number, payload);
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            days: prev.days.map((d) => (d.day_number === res.day.day_number ? res.day : d)),
            summary: res.summary,
          }
        : prev
    );
    showToast(`Saved edits to Day ${res.day.day_number}.`);
  };

  const handleAddExpense = async (payload: {
    title: string;
    category: ExpenseCategory;
    amount: number;
    spent_on: string;
  }) => {
    if (!workspace) return;
    const res = await api.addExpense(workspace.trip.id, payload);
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            expenses: [res.expense, ...prev.expenses],
            summary: res.summary,
          }
        : prev
    );
    showToast('Expense logged!');
  };

  const handleDeleteExpense = async (expenseId: string) => {
    if (!workspace) return;
    const res = await api.deleteExpense(workspace.trip.id, expenseId);
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            expenses: prev.expenses.filter((e) => e.id !== expenseId),
            summary: res.summary,
          }
        : prev
    );
    showToast('Expense removed.', 'info');
  };

  const handleTogglePacking = async (item: PackingItem) => {
    if (!workspace) return;
    const nextChecked = !item.checked;
    // Optimistic UI update
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            packingItems: prev.packingItems.map((p) =>
              p.id === item.id ? { ...p, checked: nextChecked } : p
            ),
            summary: {
              ...prev.summary,
              packing_checked: prev.summary.packing_checked + (nextChecked ? 1 : -1),
            },
          }
        : prev
    );

    try {
      await api.updatePackingItem(item.id, { checked: nextChecked });
    } catch (err) {
      // Rollback on failure
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              packingItems: prev.packingItems.map((p) =>
                p.id === item.id ? { ...p, checked: item.checked } : p
              ),
              summary: {
                ...prev.summary,
                packing_checked: prev.summary.packing_checked + (nextChecked ? -1 : 1),
              },
            }
          : prev
      );
      showToast(err instanceof Error ? err.message : 'Failed to update checklist', 'error');
    }
  };

  const handleAddPackingItem = async (category: PackingCategory, label: string) => {
    if (!workspace) return;
    try {
      const { item } = await api.addPackingItem(workspace.trip.id, { category, label });
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              packingItems: [...prev.packingItems, item],
              summary: { ...prev.summary, packing_total: prev.summary.packing_total + 1 },
            }
          : prev
      );
      showToast('Added packing item!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add item', 'error');
    }
  };

  const handleDeletePackingItem = async (itemId: string) => {
    if (!workspace) return;
    const target = workspace.packingItems.find((i) => i.id === itemId);
    try {
      await api.deletePackingItem(itemId);
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              packingItems: prev.packingItems.filter((p) => p.id !== itemId),
              summary: {
                ...prev.summary,
                packing_total: Math.max(0, prev.summary.packing_total - 1),
                packing_checked: target?.checked
                  ? Math.max(0, prev.summary.packing_checked - 1)
                  : prev.summary.packing_checked,
              },
            }
          : prev
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove item', 'error');
    }
  };

  const handleExport = async (format: 'md' | 'json') => {
    if (!workspace) return;
    setExportOpen(false);
    try {
      await api.downloadTripExport(
        workspace.trip.id,
        format,
        workspace.trip.title.toLowerCase().replace(/\s+/g, '-')
      );
      showToast(`Exported trip as .${format}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed', 'error');
    }
  };

  const handleDeleteTrip = async () => {
    if (!workspace) return;
    if (!window.confirm(`Delete "${workspace.trip.title}" permanently?`)) return;
    try {
      await api.deleteTrip(workspace.trip.id);
      showToast('Trip deleted', 'info');
      navigate('/dashboard');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete trip', 'error');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-44 animate-pulse rounded-3xl border border-slate-200 bg-white" />
        <div className="h-12 animate-pulse rounded-xl bg-white" />
        <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (error || !workspace) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-card">
        <h2 className="text-lg font-bold text-slate-900">Trip unavailable</h2>
        <p className="mt-1 text-sm text-slate-500">{error || 'We could not find this trip.'}</p>
        <Link
          to="/dashboard"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const { trip, days, expenses, packingItems, summary } = workspace;
  const styleMeta = TRAVEL_STYLE_META[trip.travel_style];
  const selectedDay = days.find((d) => d.day_number === selectedDayNum) || days[0] || null;

  const slotConfigs = selectedDay
    ? [
        {
          key: 'morning',
          label: 'Morning',
          timeHint: '6:30 AM – 11:30 AM',
          icon: Sun,
          accent: 'bg-amber-50 text-amber-600 border-amber-200',
          slot: selectedDay.morning,
        },
        {
          key: 'afternoon',
          label: 'Afternoon',
          timeHint: '12:00 PM – 4:30 PM',
          icon: Sunset,
          accent: 'bg-orange-50 text-orange-600 border-orange-200',
          slot: selectedDay.afternoon,
        },
        {
          key: 'evening',
          label: 'Evening',
          timeHint: '5:00 PM – 9:30 PM',
          icon: Moon,
          accent: 'bg-indigo-50 text-indigo-600 border-indigo-200',
          slot: selectedDay.evening,
        },
      ]
    : [];

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header Card */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-soft sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Trips
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/trips/${trip.id}/edit`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Settings className="h-3.5 w-3.5" />
              Edit Trip
            </Link>

            <div className="relative" data-export-menu>
              <button
                type="button"
                onClick={() => setExportOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export
              </button>
              {exportOpen && (
                <div className="absolute right-0 top-10 z-20 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-float">
                  <button
                    type="button"
                    onClick={() => handleExport('md')}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FileText className="h-4 w-4 text-brand-600" />
                    Markdown (.md)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('json')}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FileJson className="h-4 w-4 text-indigo-600" />
                    JSON (.json)
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleDeleteTrip}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 transition hover:border-rose-200 hover:bg-rose-50"
              aria-label="Delete trip"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${styleMeta.badgeClass}`}
              >
                {styleMeta.label}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                  trip.ai_source === 'gemini'
                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                    : 'bg-amber-50 text-amber-800 ring-amber-200'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                {trip.ai_source === 'gemini' ? 'Source: Gemini AI' : 'Source: Mock Fallback'}
              </span>
            </div>

            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {trip.title}
            </h1>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-500">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <MapPin className="h-4 w-4 text-brand-600" />
                {trip.destination}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-slate-400" />
                {formatDateShort(trip.start_date)} – {formatDateShort(trip.end_date)} ({days.length}{' '}
                day{days.length === 1 ? '' : 's'})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-slate-400" />
                {trip.travelers} traveler{trip.travelers === 1 ? '' : 's'}
              </span>
            </div>

            {trip.interests.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {trip.interests.map((interest) => (
                  <span
                    key={interest}
                    className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600"
                  >
                    {INTEREST_META[interest]?.label || interest}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="rounded-2xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200/70">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Budget Target
              </div>
              <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-900">
                {formatMoney(summary.budget_amount, trip.currency)}
              </div>
              {trip.travelers > 1 && (
                <div className="text-[11px] text-slate-500">
                  {formatMoney(summary.budget_per_person, trip.currency)} / person
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200/70">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Actual Spend
              </div>
              <div
                className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${
                  summary.remaining_budget < 0 ? 'text-rose-600' : 'text-brand-700'
                }`}
              >
                {formatMoney(summary.actual_spent, trip.currency)}
              </div>
              <div className="text-[11px] text-slate-500">
                {summary.spend_percent.toFixed(0)}% of budget
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-card">
          {[
            { id: 'itinerary' as const, label: 'Itinerary', icon: Calendar, badge: `${days.length}d` },
            {
              id: 'budget' as const,
              label: 'Budget Tracker',
              icon: Wallet,
              badge: `${expenses.length}`,
            },
            {
              id: 'packing' as const,
              label: 'Packing Checklist',
              icon: CheckSquare,
              badge: `${summary.packing_checked}/${summary.packing_total}`,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  active
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </div>

        {activeTab === 'itinerary' && (
          <button
            type="button"
            disabled={regeneratingAll}
            onClick={handleRegenerateAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-card transition hover:border-brand-300 hover:text-brand-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${regeneratingAll ? 'animate-spin' : ''}`} />
            {regeneratingAll ? 'Regenerating All…' : 'Regenerate Entire Trip'}
          </button>
        )}
      </div>

      {/* Tab Content */}
      {activeTab === 'itinerary' && (
        <div className="space-y-5 animate-fade-in-up">
          {days.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <Sparkles className="mx-auto h-8 w-8 text-brand-500" />
              <h3 className="mt-3 text-lg font-bold text-slate-900">No itinerary generated yet</h3>
              <p className="mt-1 text-sm text-slate-500">
                Click below to build structured morning, afternoon, and evening plans.
              </p>
              <button
                type="button"
                onClick={handleRegenerateAll}
                disabled={regeneratingAll}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {regeneratingAll ? 'Generating…' : 'Generate Itinerary'}
              </button>
            </div>
          ) : (
            <>
              {/* Day Selector Strip */}
              <div className="flex gap-2 overflow-x-auto pb-1">
                {days.map((day) => {
                  const isSelected = selectedDay?.day_number === day.day_number;
                  return (
                    <button
                      key={day.id || day.day_number}
                      type="button"
                      onClick={() => setSelectedDayNum(day.day_number)}
                      className={`shrink-0 rounded-2xl border px-4 py-3 text-left transition ${
                        isSelected
                          ? 'border-brand-600 bg-brand-600 text-white shadow-sm'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-xs font-bold uppercase tracking-wide">
                          Day {day.day_number}
                        </span>
                        <span
                          className={`font-mono text-[11px] font-semibold ${
                            isSelected ? 'text-brand-100' : 'text-slate-400'
                          }`}
                        >
                          {formatMoney(day.estimated_daily_cost, trip.currency)}
                        </span>
                      </div>
                      <div
                        className={`mt-0.5 text-xs ${
                          isSelected ? 'text-brand-50' : 'text-slate-500'
                        }`}
                      >
                        {formatDateShort(day.day_date)}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Day Detail */}
              {selectedDay && (
                <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-7">
                  <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-brand-700">
                        Day {selectedDay.day_number} · {formatDateFull(selectedDay.day_date)}
                      </div>
                      <h2 className="mt-1 text-xl font-extrabold text-slate-900 sm:text-2xl">
                        {selectedDay.theme}
                      </h2>
                      <p className="mt-1 text-xs font-medium text-slate-500">
                        Estimated daily total:{' '}
                        <span className="font-mono font-bold text-slate-800">
                          {formatMoney(selectedDay.estimated_daily_cost, trip.currency)}
                        </span>
                        {trip.travelers > 1 && (
                          <>
                            {' '}
                            (
                            <span className="font-mono">
                              {formatMoney(
                                selectedDay.estimated_daily_cost / trip.travelers,
                                trip.currency
                              )}
                            </span>{' '}
                            / person)
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditModalDay(selectedDay)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit Day
                      </button>
                      <button
                        type="button"
                        onClick={() => setRegenModalDay(selectedDay)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-brand-50 px-3.5 py-2 text-xs font-semibold text-brand-800 ring-1 ring-inset ring-brand-200 transition hover:bg-brand-100"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Regenerate Day
                      </button>
                    </div>
                  </div>

                  {/* Morning / Afternoon / Evening Cards */}
                  <div className="mt-6 grid gap-4 lg:grid-cols-3">
                    {slotConfigs.map(({ key, label, timeHint, icon: Icon, accent, slot }) => (
                      <div
                        key={key}
                        className="flex flex-col rounded-2xl border border-slate-200/80 bg-slate-50/40 p-5 transition hover:border-brand-200 hover:bg-white hover:shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`flex h-8 w-8 items-center justify-center rounded-lg border ${accent}`}
                            >
                              <Icon className="h-4 w-4" />
                            </div>
                            <div>
                              <div className="text-xs font-bold uppercase tracking-wider text-slate-800">
                                {label}
                              </div>
                              <div className="text-[10px] font-medium text-slate-400">
                                {timeHint}
                              </div>
                            </div>
                          </div>
                          <span className="rounded-lg bg-white px-2 py-1 font-mono text-xs font-bold tabular-nums text-slate-900 ring-1 ring-slate-200">
                            {formatMoney(slot.estimated_cost, trip.currency)}
                          </span>
                        </div>

                        <h3 className="mt-4 text-base font-bold leading-snug text-slate-900">
                          {slot.title}
                        </h3>
                        <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-brand-700">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          <span>{slot.area}</span>
                        </div>
                        <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-600">
                          {slot.notes}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'budget' && (
        <BudgetTracker
          trip={trip}
          expenses={expenses}
          summary={summary}
          onAddExpense={handleAddExpense}
          onDeleteExpense={handleDeleteExpense}
        />
      )}

      {activeTab === 'packing' && (
        <PackingChecklist
          items={packingItems}
          onToggleItem={handleTogglePacking}
          onAddItem={handleAddPackingItem}
          onDeleteItem={handleDeletePackingItem}
        />
      )}

      <RegenerateDayModal
        open={Boolean(regenModalDay)}
        day={regenModalDay}
        onClose={() => setRegenModalDay(null)}
        onSubmit={handleRegenerateDay}
      />

      <EditDayModal
        open={Boolean(editModalDay)}
        day={editModalDay}
        currency={trip.currency}
        onClose={() => setEditModalDay(null)}
        onSave={handleSaveDay}
      />
    </div>
  );
}
