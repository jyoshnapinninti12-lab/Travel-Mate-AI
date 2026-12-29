import { useState } from 'react';
import { Calendar, MapPin, Sparkles, Users, Wallet } from 'lucide-react';
import {
  addDaysIso,
  formatMoney,
  INTEREST_META,
  todayIso,
  TRAVEL_STYLE_META,
} from '../lib/format';
import {
  CURRENCIES,
  daysBetweenInclusive,
  INTERESTS,
  TRAVEL_STYLES,
  tripFormSchema,
  type TripFormValues,
} from '../lib/schemas';
import type { Currency, Interest, TravelStyle } from '../types';

interface TripFormProps {
  initialValues?: Partial<TripFormValues>;
  submitLabel: string;
  submitting?: boolean;
  onSubmit: (values: TripFormValues) => Promise<void>;
  onCancel?: () => void;
}

export function TripForm({
  initialValues,
  submitLabel,
  submitting = false,
  onSubmit,
  onCancel,
}: TripFormProps) {
  const defaultStart = addDaysIso(todayIso(), 7);
  const [title, setTitle] = useState(initialValues?.title || '');
  const [destination, setDestination] = useState(initialValues?.destination || '');
  const [startDate, setStartDate] = useState(initialValues?.start_date || defaultStart);
  const [endDate, setEndDate] = useState(initialValues?.end_date || addDaysIso(defaultStart, 2));
  const [travelers, setTravelers] = useState(String(initialValues?.travelers ?? 2));
  const [currency, setCurrency] = useState<Currency>(initialValues?.currency || 'INR');
  const [budgetAmount, setBudgetAmount] = useState(
    String(initialValues?.budget_amount ?? (initialValues?.currency === 'USD' ? 600 : 16000))
  );
  const [travelStyle, setTravelStyle] = useState<TravelStyle>(
    initialValues?.travel_style || 'college_trip'
  );
  const [interests, setInterests] = useState<Interest[]>(
    initialValues?.interests || ['food', 'beaches']
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const duration = daysBetweenInclusive(startDate, endDate);
  const numericBudget = Number(budgetAmount) || 0;
  const numericTravelers = Math.max(1, Number(travelers) || 1);
  const perPersonBudget = numericBudget > 0 ? numericBudget / numericTravelers : 0;

  const toggleInterest = (interest: Interest) => {
    setInterests((prev) =>
      prev.includes(interest) ? prev.filter((item) => item !== interest) : [...prev, interest]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const parsed = tripFormSchema.safeParse({
      title: title.trim() || undefined,
      destination,
      start_date: startDate,
      end_date: endDate,
      travelers,
      currency,
      budget_amount: budgetAmount,
      travel_style: travelStyle,
      interests,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      setFormError(parsed.error.issues[0]?.message || 'Please fix the highlighted fields');
      return;
    }

    try {
      await onSubmit(parsed.data);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Something went wrong');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Destination & Title */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card">
        <h2 className="text-base font-bold text-slate-900">Where are you headed?</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Enter your destination, trip title, and dates (1 to 21 days inclusive).
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Destination <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="e.g. Vizag & Araku Valley, Jaipur, Bali, Kyoto"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            {fieldErrors.destination && (
              <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.destination}</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Trip Title <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Spring Break Coastal Roadtrip"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Start Date <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            {fieldErrors.start_date && (
              <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.start_date}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              End Date <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            {fieldErrors.end_date && (
              <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.end_date}</p>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-semibold ring-1 ring-inset ${
              duration >= 1 && duration <= 21
                ? 'bg-brand-50 text-brand-700 ring-brand-200'
                : 'bg-rose-50 text-rose-700 ring-rose-200'
            }`}
          >
            {duration >= 1 ? `${duration} day${duration === 1 ? '' : 's'} trip` : 'Invalid date range'}
          </span>
          <span className="text-slate-400">Inclusive of start &amp; end dates (max 21 days)</span>
        </div>
      </div>

      {/* Group & Budget */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card">
        <h2 className="text-base font-bold text-slate-900">Group Size &amp; Budget Guardrails</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Set your total group budget and currency. We automatically compute per-person splits.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Travelers <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Users className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="number"
                min={1}
                max={50}
                value={travelers}
                onChange={(e) => setTravelers(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-3 font-mono text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            {fieldErrors.travelers && (
              <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.travelers}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Currency</label>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
              {CURRENCIES.map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setCurrency(cur)}
                  className={`rounded-lg py-2 text-xs font-bold transition ${
                    currency === cur
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {cur === 'INR' ? '₹ INR' : '$ USD'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Total Budget ({currency}) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Wallet className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="number"
                min="1"
                step="any"
                value={budgetAmount}
                onChange={(e) => setBudgetAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-3 font-mono text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            {fieldErrors.budget_amount && (
              <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.budget_amount}</p>
            )}
          </div>
        </div>

        {numericBudget > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 px-4 py-3 text-xs">
            <div>
              <span className="text-slate-500">Total budget: </span>
              <span className="font-mono font-bold text-slate-900">
                {formatMoney(numericBudget, currency)}
              </span>
            </div>
            {numericTravelers > 1 && (
              <div>
                <span className="text-slate-500">Per traveler: </span>
                <span className="font-mono font-bold text-brand-700">
                  {formatMoney(perPersonBudget, currency)}
                </span>
              </div>
            )}
            {duration >= 1 && (
              <div>
                <span className="text-slate-500">Daily target: </span>
                <span className="font-mono font-bold text-slate-700">
                  {formatMoney(numericBudget / duration, currency)} / day
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Style & Interests */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card">
        <h2 className="text-base font-bold text-slate-900">Travel Style &amp; Interests</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Tailor pacing, accommodations, packing tips, and daily highlights.
        </p>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {TRAVEL_STYLES.map((style) => {
            const meta = TRAVEL_STYLE_META[style];
            const selected = travelStyle === style;
            return (
              <button
                key={style}
                type="button"
                onClick={() => setTravelStyle(style)}
                className={`rounded-xl border p-3 text-left transition ${
                  selected
                    ? 'border-brand-500 bg-brand-50/70 ring-2 ring-brand-500/20'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div
                  className={`text-sm font-bold ${selected ? 'text-brand-800' : 'text-slate-800'}`}
                >
                  {meta.label}
                </div>
                <div className="mt-0.5 text-[11px] leading-snug text-slate-500">{meta.desc}</div>
              </button>
            );
          })}
        </div>

        <div className="mt-5">
          <div className="mb-2 text-xs font-semibold text-slate-700">Interests</div>
          <div className="flex flex-wrap gap-2">
            {INTERESTS.map((interest) => {
              const active = interests.includes(interest);
              return (
                <button
                  key={interest}
                  type="button"
                  onClick={() => toggleInterest(interest)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ring-1 ring-inset ${
                    active
                      ? 'bg-brand-600 text-white ring-brand-600 shadow-sm'
                      : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  {INTEREST_META[interest].label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {formError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {formError}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" />
          {submitting ? 'Working…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
