import { useEffect, useState } from 'react';
import { RefreshCw, Save, Sparkles, X } from 'lucide-react';
import { formatDateShort, formatMoney } from '../lib/format';
import { editDaySchema } from '../lib/schemas';
import type { Currency, ItineraryDay, ItinerarySlot } from '../types';

const QUICK_PROMPTS = [
  'Swap afternoon beach for less crowded viewpoint',
  'Focus on authentic vegetarian street food',
  'Lower the daily cost with free scenic spots',
  'Add a relaxed café break and sunset photography',
];

interface RegenerateDayModalProps {
  open: boolean;
  day: ItineraryDay | null;
  onClose: () => void;
  onSubmit: (userNote: string) => Promise<void>;
}

export function RegenerateDayModal({ open, day, onClose, onSubmit }: RegenerateDayModalProps) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setNote('');
      setError(null);
    }
  }, [open, day?.day_number]);

  if (!open || !day) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onSubmit(note.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to regenerate day');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg animate-fade-in-up rounded-2xl border border-slate-200 bg-white p-6 shadow-float">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
              <Sparkles className="h-3 w-3" />
              Day {day.day_number} · {formatDateShort(day.day_date)}
            </div>
            <h3 className="mt-2 text-lg font-bold text-slate-900">Regenerate this day</h3>
            <p className="mt-0.5 text-sm text-slate-500">
              Leave blank for a fresh mix, or guide TravelMate AI with a quick instruction.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Optional modification note
            </label>
            <textarea
              rows={3}
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder='e.g. "swap afternoon beach for less crowded viewpoint"'
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
            />
            <div className="mt-1 text-right text-[11px] text-slate-400">{note.length}/300</div>
          </div>

          <div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Quick ideas
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setNote(chip)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
              {busy ? 'Regenerating…' : 'Regenerate Day'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface EditDayModalProps {
  open: boolean;
  day: ItineraryDay | null;
  currency: Currency;
  onClose: () => void;
  onSave: (payload: {
    theme: string;
    morning: ItinerarySlot;
    afternoon: ItinerarySlot;
    evening: ItinerarySlot;
  }) => Promise<void>;
}

type SlotKey = 'morning' | 'afternoon' | 'evening';

export function EditDayModal({ open, day, currency, onClose, onSave }: EditDayModalProps) {
  const [theme, setTheme] = useState('');
  const [slots, setSlots] = useState<Record<SlotKey, ItinerarySlot>>({
    morning: { title: '', area: '', estimated_cost: 0, notes: '' },
    afternoon: { title: '', area: '', estimated_cost: 0, notes: '' },
    evening: { title: '', area: '', estimated_cost: 0, notes: '' },
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && day) {
      setTheme(day.theme);
      setSlots({
        morning: { ...day.morning },
        afternoon: { ...day.afternoon },
        evening: { ...day.evening },
      });
      setError(null);
    }
  }, [open, day]);

  if (!open || !day) return null;

  const updateSlot = (slotKey: SlotKey, field: keyof ItinerarySlot, value: string) => {
    setSlots((prev) => ({
      ...prev,
      [slotKey]: {
        ...prev[slotKey],
        [field]: field === 'estimated_cost' ? (value === '' ? 0 : Number(value)) : value,
      },
    }));
  };

  const dailyTotal =
    (Number(slots.morning.estimated_cost) || 0) +
    (Number(slots.afternoon.estimated_cost) || 0) +
    (Number(slots.evening.estimated_cost) || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = editDaySchema.safeParse({
      theme,
      morning: slots.morning,
      afternoon: slots.afternoon,
      evening: slots.evening,
    });
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      setError(`${first?.path.join('.')}: ${first?.message}`);
      return;
    }

    setBusy(true);
    try {
      await onSave(parsed.data);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col animate-fade-in-up rounded-2xl border border-slate-200 bg-white shadow-float">
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Edit Day {day.day_number} · {formatDateShort(day.day_date)}
            </h3>
            <p className="text-xs text-slate-500">
              Daily total auto-updates:{' '}
              <span className="font-mono font-bold text-brand-700">
                {formatMoney(dailyTotal, currency)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Day Theme</label>
            <input
              type="text"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          {(['morning', 'afternoon', 'evening'] as SlotKey[]).map((slotKey) => (
            <div key={slotKey} className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-brand-700">{slotKey}</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Title</label>
                  <input
                    type="text"
                    value={slots[slotKey].title}
                    onChange={(e) => updateSlot(slotKey, 'title', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Area / Neighborhood
                  </label>
                  <input
                    type="text"
                    value={slots[slotKey].area}
                    onChange={(e) => updateSlot(slotKey, 'area', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Cost ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={slots[slotKey].estimated_cost}
                    onChange={(e) => updateSlot(slotKey, 'estimated_cost', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-brand-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Notes</label>
                  <input
                    type="text"
                    value={slots[slotKey].notes}
                    onChange={(e) => updateSlot(slotKey, 'notes', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500"
                  />
                </div>
              </div>
            </div>
          ))}

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {busy ? 'Saving…' : 'Save Day'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
