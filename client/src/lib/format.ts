import type { Currency, ExpenseCategory, Interest, PackingCategory, TravelStyle } from '../types';

export function formatMoney(amount: number, currency: Currency = 'INR'): string {
  const symbol = currency === 'USD' ? '$' : '₹';
  const locale = currency === 'USD' ? 'en-US' : 'en-IN';
  const num = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  return `${symbol}${new Intl.NumberFormat(locale, {
    maximumFractionDigits: currency === 'USD' ? 2 : 0,
  }).format(num)}`;
}

export function formatDateShort(isoDate: string): string {
  if (!isoDate) return '';
  const dt = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDateFull(isoDate: string): string {
  if (!isoDate) return '';
  const dt = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export const TRAVEL_STYLE_META: Record<
  TravelStyle,
  { label: string; desc: string; badgeClass: string }
> = {
  budget: {
    label: 'Budget',
    desc: 'Smart savings, transit & local eats',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
  solo: {
    label: 'Solo',
    desc: 'Flexible pace, hostels & cafés',
    badgeClass: 'bg-sky-50 text-sky-700 ring-sky-200',
  },
  college_trip: {
    label: 'College Trip',
    desc: 'Group splits, iconic sights & fun',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  },
  family: {
    label: 'Family',
    desc: 'Comfortable stays & easy pacing',
    badgeClass: 'bg-amber-50 text-amber-800 ring-amber-200',
  },
  adventure: {
    label: 'Adventure',
    desc: 'Trails, viewpoints & outdoor thrills',
    badgeClass: 'bg-orange-50 text-orange-700 ring-orange-200',
  },
};

export const INTEREST_META: Record<Interest, { label: string }> = {
  food: { label: 'Food & Local Eats' },
  temples: { label: 'Temples & Heritage' },
  beaches: { label: 'Beaches & Coast' },
  hikes: { label: 'Hikes & Hills' },
  nightlife: { label: 'Nightlife & Cafés' },
};

export const EXPENSE_CATEGORY_META: Record<
  ExpenseCategory,
  { label: string; barColor: string; chipClass: string }
> = {
  transport: {
    label: 'Transport',
    barColor: 'bg-sky-500',
    chipClass: 'bg-sky-50 text-sky-700 ring-sky-200',
  },
  stay: {
    label: 'Stay',
    barColor: 'bg-indigo-500',
    chipClass: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  },
  food: {
    label: 'Food',
    barColor: 'bg-amber-500',
    chipClass: 'bg-amber-50 text-amber-800 ring-amber-200',
  },
  activities: {
    label: 'Activities',
    barColor: 'bg-brand-500',
    chipClass: 'bg-brand-50 text-brand-700 ring-brand-200',
  },
  misc: {
    label: 'Misc',
    barColor: 'bg-slate-400',
    chipClass: 'bg-slate-100 text-slate-700 ring-slate-200',
  },
};

export const PACKING_CATEGORY_META: Record<
  PackingCategory,
  { label: string; hint: string; accentClass: string }
> = {
  Documents: {
    label: 'Documents',
    hint: 'IDs, tickets & confirmations',
    accentClass: 'text-sky-700 bg-sky-50 border-sky-200',
  },
  Clothes: {
    label: 'Clothes',
    hint: 'Layers, footwear & essentials',
    accentClass: 'text-brand-700 bg-brand-50 border-brand-200',
  },
  Electronics: {
    label: 'Electronics',
    hint: 'Chargers, power banks & audio',
    accentClass: 'text-indigo-700 bg-indigo-50 border-indigo-200',
  },
  Health: {
    label: 'Health',
    hint: 'First aid, hydration & sun care',
    accentClass: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
};
