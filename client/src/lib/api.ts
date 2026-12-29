import type {
  DashboardTotals,
  Expense,
  ExpenseCategory,
  ItineraryDay,
  ItinerarySlot,
  PackingCategory,
  PackingItem,
  RuntimeConfig,
  Trip,
  TripSummary,
  TripWithSummary,
  TripWorkspace,
  User,
} from '../types';
import type { TripFormValues } from './schemas';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

let accessTokenGetter: () => string | null = () => null;
let onUnauthorizedHandler: (() => void) | null = null;

export function setApiAuthHooks(getToken: () => string | null, onUnauthorized?: () => void) {
  accessTokenGetter = getToken;
  onUnauthorizedHandler = onUnauthorized || null;
}

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request<T>(path: string, options: RequestInit = {}, auth = true): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = accessTokenGetter();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && auth && onUnauthorizedHandler) {
    onUnauthorizedHandler();
  }

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const message =
      (typeof data === 'object' && data !== null && 'message' in data && String(data.message)) ||
      `Request failed (${res.status})`;
    throw new ApiError(res.status, message, typeof data === 'object' ? data : undefined);
  }

  return data as T;
}

export const api = {
  getConfig() {
    return request<RuntimeConfig>('/config', { method: 'GET' }, false);
  },

  localSignUp(payload: { email: string; password: string; full_name?: string }) {
    return request<{ user: User; access_token: string }>(
      '/auth/signup',
      { method: 'POST', body: JSON.stringify(payload) },
      false
    );
  },

  localSignIn(payload: { email: string; password: string }) {
    return request<{ user: User; access_token: string }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
      false
    );
  },

  localLogout() {
    return request<{ ok: boolean }>('/auth/logout', { method: 'POST' }, true);
  },

  getMe() {
    return request<{ user: User; auth_mode: 'supabase' | 'local' }>('/auth/me');
  },

  listTrips() {
    return request<{ trips: TripWithSummary[]; totals: DashboardTotals }>('/trips');
  },

  createTrip(payload: TripFormValues) {
    return request<{ trip: Trip }>('/trips', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  loadSampleTrip() {
    return request<TripWorkspace>('/trips/sample', { method: 'POST' });
  },

  getTripWorkspace(tripId: string) {
    return request<TripWorkspace>(`/trips/${tripId}`);
  },

  updateTrip(tripId: string, payload: Partial<TripFormValues>) {
    return request<{ trip: Trip; dates_changed: boolean }>(`/trips/${tripId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteTrip(tripId: string) {
    return request<{ deleted: boolean; id: string }>(`/trips/${tripId}`, {
      method: 'DELETE',
    });
  },

  generateItinerary(tripId: string) {
    return request<TripWorkspace>(`/trips/${tripId}/generate`, {
      method: 'POST',
    });
  },

  regenerateDay(tripId: string, dayNumber: number, userNote: string) {
    return request<{ day: ItineraryDay; source: 'gemini' | 'mock'; summary: TripSummary }>(
      `/trips/${tripId}/days/${dayNumber}/regenerate`,
      {
        method: 'POST',
        body: JSON.stringify({ user_note: userNote }),
      }
    );
  },

  updateDay(
    tripId: string,
    dayNumber: number,
    payload: {
      theme: string;
      morning: ItinerarySlot;
      afternoon: ItinerarySlot;
      evening: ItinerarySlot;
    }
  ) {
    return request<{ day: ItineraryDay; summary: TripSummary }>(
      `/trips/${tripId}/days/${dayNumber}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  },

  addExpense(
    tripId: string,
    payload: { title: string; category: ExpenseCategory; amount: number; spent_on: string }
  ) {
    return request<{ expense: Expense; summary: TripSummary }>(`/trips/${tripId}/expenses`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteExpense(tripId: string, expenseId: string) {
    return request<{ deleted: boolean; id: string; summary: TripSummary }>(
      `/trips/${tripId}/expenses/${expenseId}`,
      { method: 'DELETE' }
    );
  },

  addPackingItem(tripId: string, payload: { category: PackingCategory; label: string }) {
    return request<{ item: PackingItem }>(`/trips/${tripId}/packing`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updatePackingItem(
    itemId: string,
    payload: Partial<{ checked: boolean; label: string; category: PackingCategory }>
  ) {
    return request<{ item: PackingItem }>(`/packing/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deletePackingItem(itemId: string) {
    return request<{ deleted: boolean; id: string }>(`/packing/${itemId}`, {
      method: 'DELETE',
    });
  },

  async downloadTripExport(tripId: string, format: 'md' | 'json', fallbackName: string) {
    const token = accessTokenGetter();
    const res = await fetch(`${API_BASE}/trips/${tripId}/export?format=${format}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new ApiError(res.status, `Export failed (${res.status})`);
    }
    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match?.[1] || `${fallbackName}.${format}`;

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
