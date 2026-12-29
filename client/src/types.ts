export type Currency = 'INR' | 'USD';
export type TravelStyle = 'budget' | 'solo' | 'college_trip' | 'family' | 'adventure';
export type Interest = 'food' | 'temples' | 'beaches' | 'hikes' | 'nightlife';
export type ExpenseCategory = 'transport' | 'stay' | 'food' | 'activities' | 'misc';
export type PackingCategory = 'Documents' | 'Clothes' | 'Electronics' | 'Health';
export type AiSource = 'gemini' | 'mock';

export interface User {
  id: string;
  email: string;
  full_name: string;
  created_at?: string;
}

export interface RuntimeConfig {
  auth_mode: 'supabase' | 'local';
  storage_mode: 'supabase' | 'local';
  ai_mode: 'gemini' | 'mock';
}

export interface ItinerarySlot {
  title: string;
  area: string;
  estimated_cost: number;
  notes: string;
}

export interface ItineraryDay {
  id: string;
  trip_id: string;
  user_id: string;
  day_number: number;
  day_date: string;
  theme: string;
  morning: ItinerarySlot;
  afternoon: ItinerarySlot;
  evening: ItinerarySlot;
  estimated_daily_cost: number;
  created_at?: string;
}

export interface Expense {
  id: string;
  trip_id: string;
  user_id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  spent_on: string;
  created_at?: string;
}

export interface PackingItem {
  id: string;
  trip_id: string;
  user_id: string;
  category: PackingCategory;
  label: string;
  checked: boolean;
  created_at?: string;
}

export interface TripSummary {
  day_count: number;
  budget_amount: number;
  budget_per_person: number;
  estimated_itinerary_cost: number;
  estimated_per_person: number;
  actual_spent: number;
  actual_per_person: number;
  remaining_budget: number;
  spend_percent: number;
  packing_total: number;
  packing_checked: number;
  expenses_by_category: Partial<Record<ExpenseCategory, number>>;
}

export interface Trip {
  id: string;
  user_id: string;
  title: string;
  destination: string;
  start_date: string;
  end_date: string;
  travelers: number;
  currency: Currency;
  budget_amount: number;
  travel_style: TravelStyle;
  interests: Interest[];
  ai_source: AiSource;
  created_at: string;
  updated_at: string;
}

export interface TripWithSummary extends Trip {
  summary: TripSummary;
}

export interface DashboardTotals {
  trip_count: number;
  total_days: number;
  budget_inr: number;
  spent_inr: number;
  budget_usd: number;
  spent_usd: number;
}

export interface TripWorkspace {
  trip: Trip;
  days: ItineraryDay[];
  expenses: Expense[];
  packingItems: PackingItem[];
  summary: TripSummary;
  source?: AiSource;
}
