import { useState } from 'react';
import {
  Check,
  FileText,
  HeartPulse,
  Plus,
  Shirt,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { PACKING_CATEGORY_META } from '../lib/format';
import { PACKING_CATEGORIES } from '../lib/schemas';
import type { PackingCategory, PackingItem } from '../types';

const CATEGORY_ICONS: Record<PackingCategory, typeof FileText> = {
  Documents: FileText,
  Clothes: Shirt,
  Electronics: Smartphone,
  Health: HeartPulse,
};

interface PackingChecklistProps {
  items: PackingItem[];
  onToggleItem: (item: PackingItem) => Promise<void>;
  onAddItem: (category: PackingCategory, label: string) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
}

export function PackingChecklist({
  items,
  onToggleItem,
  onAddItem,
  onDeleteItem,
}: PackingChecklistProps) {
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState<PackingCategory>('Documents');
  const [adding, setAdding] = useState(false);

  const total = items.length;
  const checked = items.filter((item) => item.checked).length;
  const pct = total > 0 ? Math.round((checked / total) * 100) : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = label.trim();
    if (trimmed.length < 2) return;
    setAdding(true);
    try {
      await onAddItem(category, trimmed);
      setLabel('');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Progress & quick add */}
      <div className="flex flex-col gap-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card lg:flex-row lg:items-center lg:justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h3 className="text-base font-bold text-slate-900">Packing Progress</h3>
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 font-mono text-xs font-bold text-brand-700 ring-1 ring-inset ring-brand-200">
              {checked} / {total} ({pct}%)
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Changes sync immediately with optimistic updates so checking items feels effortless.
          </p>
          <div className="mt-3 h-2.5 w-full max-w-md overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as PackingCategory)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
            aria-label="Packing category"
          >
            {PACKING_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Add custom item…"
            className="min-w-[200px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
          />
          <button
            type="submit"
            disabled={adding || label.trim().length < 2}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </form>
      </div>

      {/* Category Cards */}
      <div className="grid gap-5 md:grid-cols-2">
        {PACKING_CATEGORIES.map((cat) => {
          const catItems = items.filter((item) => item.category === cat);
          const catChecked = catItems.filter((item) => item.checked).length;
          const Icon = CATEGORY_ICONS[cat];
          const meta = PACKING_CATEGORY_META[cat];

          return (
            <div
              key={cat}
              className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card"
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border ${meta.accentClass}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{meta.label}</h4>
                    <p className="text-xs text-slate-400">{meta.hint}</p>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold text-slate-500">
                  {catChecked}/{catItems.length}
                </span>
              </div>

              {catItems.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  No {cat.toLowerCase()} items yet. Add one above!
                </p>
              ) : (
                <ul className="mt-3 space-y-1.5">
                  {catItems.map((item) => (
                    <li
                      key={item.id}
                      className="group flex items-center justify-between gap-2 rounded-xl px-2 py-2 transition hover:bg-slate-50"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleItem(item)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                            item.checked
                              ? 'border-emerald-500 bg-emerald-500 text-white'
                              : 'border-slate-300 bg-white group-hover:border-brand-400'
                          }`}
                        >
                          {item.checked && <Check className="h-3.5 w-3.5 stroke-[2.8]" />}
                        </span>
                        <span
                          className={`text-sm transition ${
                            item.checked ? 'text-slate-400 line-through' : 'font-medium text-slate-800'
                          }`}
                        >
                          {item.label}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteItem(item.id)}
                        className="rounded-lg p-1 text-slate-300 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 focus:opacity-100"
                        aria-label={`Remove ${item.label}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
