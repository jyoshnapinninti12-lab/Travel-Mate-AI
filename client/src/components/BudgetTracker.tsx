import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  TrendingDown,
  Users,
  Wallet,
} from 'lucide-react';
import { EXPENSE_CATEGORY_META, formatDateShort, formatMoney, todayIso } from '../lib/format';
import { EXPENSE_CATEGORIES, expenseFormSchema } from '../lib/schemas';
import type { Expense, ExpenseCategory, Trip, TripSummary } from '../types';

interface BudgetTrackerProps {
  trip: Trip;
  expenses: Expense[];
  summary: TripSummary;
  onAddExpense: (payload: {
    title: string;
    category: ExpenseCategory;
    amount: number;
    spent_on: string;
  }) => Promise<void>;
  onDeleteExpense: (expenseId: string) => Promise<void>;
}

export function BudgetTracker({
  trip,
  expenses,
  summary,
  onAddExpense,
  onDeleteExpense,
}: BudgetTrackerProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [amount, setAmount] = useState('');
  const [spentOn, setSpentOn] = useState(trip.start_date || todayIso());
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const actualPct = Math.min(100, Math.max(0, summary.spend_percent));
  const estPct =
    summary.budget_amount > 0
      ? Math.min(100, Math.max(0, (summary.estimated_itinerary_cost / summary.budget_amount) * 100))
      : 0;
  const isOverBudget = summary.remaining_budget < 0;
  const isNearLimit = !isOverBudget && summary.spend_percent >= 80;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = expenseFormSchema.safeParse({
      title,
      category,
      amount,
      spent_on: spentOn,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Check expense fields');
      return;
    }

    setSubmitting(true);
    try {
      await onAddExpense(parsed.data);
      setTitle('');
      setAmount('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log expense');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteExpense(id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Top Budget Health Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-400">
            Target Budget
            <Wallet className="h-4 w-4 text-brand-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {formatMoney(summary.budget_amount, trip.currency)}
          </div>
          {trip.travelers > 1 && (
            <div className="mt-1 text-xs font-medium text-slate-500">
              {formatMoney(summary.budget_per_person, trip.currency)} / person
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-400">
            Itinerary Estimate
            <TrendingDown className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {formatMoney(summary.estimated_itinerary_cost, trip.currency)}
          </div>
          <div className="mt-1 text-xs font-medium text-slate-500">
            {trip.travelers > 1
              ? `${formatMoney(summary.estimated_per_person, trip.currency)} / person`
              : `${Math.round(estPct)}% of budget`}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-400">
            Actual Logged Spend
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isOverBudget ? 'bg-rose-500' : isNearLimit ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
            />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {formatMoney(summary.actual_spent, trip.currency)}
          </div>
          <div className="mt-1 text-xs font-medium text-slate-500">
            {trip.travelers > 1
              ? `${formatMoney(summary.actual_per_person, trip.currency)} / person`
              : `${summary.spend_percent.toFixed(0)}% spent`}
          </div>
        </div>

        <div
          className={`rounded-2xl border p-5 shadow-card ${
            isOverBudget
              ? 'border-rose-200 bg-rose-50/60'
              : isNearLimit
                ? 'border-amber-200 bg-amber-50/60'
                : 'border-emerald-200 bg-emerald-50/50'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-600">
            {isOverBudget ? 'Over Budget' : 'Remaining'}
            {isOverBudget ? (
              <AlertTriangle className="h-4 w-4 text-rose-600" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            )}
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              isOverBudget ? 'text-rose-700' : isNearLimit ? 'text-amber-800' : 'text-emerald-700'
            }`}
          >
            {isOverBudget
              ? `-${formatMoney(Math.abs(summary.remaining_budget), trip.currency)}`
              : formatMoney(summary.remaining_budget, trip.currency)}
          </div>
          <div className="mt-1 text-xs font-medium text-slate-600">
            {isOverBudget
              ? 'Trim upcoming activities'
              : isNearLimit
                ? 'Getting close to your cap'
                : 'Comfortably on track'}
          </div>
        </div>
      </div>

      {/* Visual Progress Comparison */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Planned vs Actual Spend</h3>
            <p className="text-sm text-slate-500">
              Compare your generated itinerary estimate and logged receipts against your target budget.
            </p>
          </div>
          {trip.travelers > 1 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
              <Users className="h-3.5 w-3.5" />
              Split across {trip.travelers} travelers
            </span>
          )}
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-600">Actual Spend</span>
              <span
                className={`font-mono tabular-nums ${
                  isOverBudget ? 'text-rose-600' : isNearLimit ? 'text-amber-700' : 'text-brand-700'
                }`}
              >
                {formatMoney(summary.actual_spent, trip.currency)} /{' '}
                {formatMoney(summary.budget_amount, trip.currency)} ({summary.spend_percent.toFixed(0)}%)
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isOverBudget
                    ? 'bg-rose-500'
                    : isNearLimit
                      ? 'bg-amber-500'
                      : 'bg-brand-600'
                }`}
                style={{ width: `${actualPct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-600">Estimated Itinerary Cost</span>
              <span className="font-mono tabular-nums text-indigo-700">
                {formatMoney(summary.estimated_itinerary_cost, trip.currency)} ({estPct.toFixed(0)}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-indigo-400 transition-all duration-500"
                style={{ width: `${estPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Category breakdown */}
        {summary.actual_spent > 0 && (
          <div className="mt-6 border-t border-slate-100 pt-5">
            <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Spend by Category
            </h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {EXPENSE_CATEGORIES.map((cat) => {
                const catVal = summary.expenses_by_category[cat] || 0;
                const pct = summary.actual_spent > 0 ? (catVal / summary.actual_spent) * 100 : 0;
                const meta = EXPENSE_CATEGORY_META[cat];
                return (
                  <div key={cat} className="rounded-xl bg-slate-50 p-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                      <span>{meta.label}</span>
                      <span className="text-slate-400">{Math.round(pct)}%</span>
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900">
                      {formatMoney(catVal, trip.currency)}
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                      <div className={`h-full rounded-full ${meta.barColor}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Add Expense & Expense Ledger */}
      <div className="grid gap-6 lg:grid-cols-5">
        <form
          onSubmit={handleAdd}
          className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card lg:col-span-2"
        >
          <h3 className="text-base font-bold text-slate-900">Log Expense</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Track real bookings, food splits, tickets, and local transit.
          </p>

          <div className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Araku coffee & lunch"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {EXPENSE_CATEGORY_META[cat].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Amount ({trip.currency})
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={trip.currency === 'USD' ? '45' : '650'}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 font-mono text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Date</label>
              <input
                type="date"
                value={spentOn}
                onChange={(e) => setSpentOn(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
              />
            </div>

            {error && (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {submitting ? 'Adding…' : 'Add Expense'}
            </button>
          </div>
        </form>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card lg:col-span-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Expense Ledger</h3>
            <span className="text-xs font-semibold text-slate-400">
              {expenses.length} item{expenses.length === 1 ? '' : 's'}
            </span>
          </div>

          {expenses.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center">
              <Wallet className="mx-auto h-7 w-7 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-600">No expenses logged yet</p>
              <p className="mt-0.5 text-xs text-slate-400">
                Add bookings or meals on the left to track your real spend.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {expenses.map((exp) => {
                const meta = EXPENSE_CATEGORY_META[exp.category] || EXPENSE_CATEGORY_META.misc;
                return (
                  <div
                    key={exp.id}
                    className="flex items-center justify-between gap-3 py-3 transition hover:bg-slate-50/60 -mx-2 px-2 rounded-lg"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-slate-900">{exp.title}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${meta.chipClass}`}
                        >
                          {meta.label}
                        </span>
                        <span>{formatDateShort(exp.spent_on)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="font-mono text-sm font-bold tabular-nums text-slate-900">
                          {formatMoney(exp.amount, trip.currency)}
                        </div>
                        {trip.travelers > 1 && (
                          <div className="font-mono text-[11px] text-slate-400">
                            {formatMoney(exp.amount / trip.travelers, trip.currency)} ea
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={deletingId === exp.id}
                        onClick={() => handleDelete(exp.id)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                        aria-label={`Delete ${exp.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
