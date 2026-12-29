import { z } from 'zod';

export const CURRENCIES = ['INR', 'USD'];
export const TRAVEL_STYLES = ['budget', 'solo', 'college_trip', 'family', 'adventure'];
export const INTERESTS = ['food', 'temples', 'beaches', 'hikes', 'nightlife'];
export const EXPENSE_CATEGORIES = ['transport', 'stay', 'food', 'activities', 'misc'];
export const PACKING_CATEGORIES = ['Documents', 'Clothes', 'Electronics', 'Health'];
export const AI_SOURCES = ['gemini', 'mock'];

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(val) {
  if (!isoDateRegex.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export const isoDateSchema = z
  .string()
  .trim()
  .refine(isValidIsoDate, 'Date must be a valid YYYY-MM-DD value');

export function daysBetweenInclusive(startDate, endDate) {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  return Math.floor((end - start) / 86400000) + 1;
}

export const uuidSchema = z.string().uuid('Invalid identifier format');

export const authCredentialsSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').max(254),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(128, 'Password is too long'),
});

export const authSignUpSchema = authCredentialsSchema.extend({
  full_name: z.string().trim().min(1, 'Name is required').max(80).optional(),
});

const tripBaseFields = {
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(120).optional(),
  destination: z.string().trim().min(2, 'Destination must be at least 2 characters').max(120),
  start_date: isoDateSchema,
  end_date: isoDateSchema,
  travelers: z.coerce.number().int().min(1, 'At least 1 traveler is required').max(50, 'Maximum 50 travelers'),
  currency: z.enum(CURRENCIES).default('INR'),
  budget_amount: z.coerce
    .number()
    .finite('Budget must be a finite number')
    .positive('Budget must be greater than zero')
    .max(100000000, 'Budget exceeds allowed limit'),
  travel_style: z.enum(TRAVEL_STYLES),
  interests: z
    .array(z.enum(INTERESTS))
    .max(INTERESTS.length)
    .default([])
    .transform((list) => Array.from(new Set(list))),
};

function validateTripDates(data, ctx) {
  if (!data.start_date || !data.end_date) return;
  const days = daysBetweenInclusive(data.start_date, data.end_date);
  if (days < 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['end_date'],
      message: 'End date must be on or after start date',
    });
  } else if (days > 21) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['end_date'],
      message: 'Trip duration cannot exceed 21 days',
    });
  }
}

export const createTripSchema = z.object(tripBaseFields).superRefine(validateTripDates);

export const updateTripSchema = z
  .object({
    title: z.string().trim().min(2).max(120).optional(),
    destination: z.string().trim().min(2).max(120).optional(),
    start_date: isoDateSchema.optional(),
    end_date: isoDateSchema.optional(),
    travelers: z.coerce.number().int().min(1).max(50).optional(),
    currency: z.enum(CURRENCIES).optional(),
    budget_amount: z.coerce.number().finite().positive().max(100000000).optional(),
    travel_style: z.enum(TRAVEL_STYLES).optional(),
    interests: z
      .array(z.enum(INTERESTS))
      .max(INTERESTS.length)
      .transform((list) => Array.from(new Set(list)))
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

export const itinerarySlotSchema = z.object({
  title: z.string().trim().min(2).max(140),
  area: z.string().trim().min(2).max(120),
  estimated_cost: z.coerce.number().finite().min(0).max(50000000),
  notes: z.string().trim().min(2).max(500),
});

export const aiGeneratedDaySchema = z.object({
  day_number: z.coerce.number().int().min(1).max(21),
  theme: z.string().trim().min(2).max(120),
  morning: itinerarySlotSchema,
  afternoon: itinerarySlotSchema,
  evening: itinerarySlotSchema,
  estimated_daily_cost: z.coerce.number().finite().min(0).max(50000000).optional(),
});

export const aiPackingItemSchema = z.object({
  category: z.enum(PACKING_CATEGORIES),
  label: z.string().trim().min(2).max(120),
});

export const aiExpenseSuggestionSchema = z.object({
  title: z.string().trim().min(2).max(120),
  category: z.enum(EXPENSE_CATEGORIES),
  amount: z.coerce.number().finite().positive().max(50000000),
});

export const aiItineraryOutputSchema = z.object({
  days: z.array(aiGeneratedDaySchema).min(1).max(21),
  packing_items: z.array(aiPackingItemSchema).min(4).max(32).optional(),
  starter_expenses: z.array(aiExpenseSuggestionSchema).max(6).optional(),
});

export const regenerateDayInputSchema = z.object({
  user_note: z.string().trim().max(300).optional().default(''),
});

export const updateDayInputSchema = z.object({
  theme: z.string().trim().min(2).max(120),
  morning: itinerarySlotSchema,
  afternoon: itinerarySlotSchema,
  evening: itinerarySlotSchema,
});

export const createExpenseSchema = z.object({
  title: z.string().trim().min(2, 'Expense title is required').max(120),
  category: z.enum(EXPENSE_CATEGORIES),
  amount: z.coerce.number().finite().positive('Amount must be greater than 0').max(50000000),
  spent_on: isoDateSchema.optional(),
});

export const createPackingItemSchema = z.object({
  category: z.enum(PACKING_CATEGORIES),
  label: z.string().trim().min(2, 'Item label is required').max(120),
});

export const updatePackingItemSchema = z
  .object({
    checked: z.boolean().optional(),
    label: z.string().trim().min(2).max(120).optional(),
    category: z.enum(PACKING_CATEGORIES).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });
