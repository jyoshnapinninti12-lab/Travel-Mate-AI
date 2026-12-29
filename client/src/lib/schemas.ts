import { z } from 'zod';

export const CURRENCIES = ['INR', 'USD'] as const;
export const TRAVEL_STYLES = ['budget', 'solo', 'college_trip', 'family', 'adventure'] as const;
export const INTERESTS = ['food', 'temples', 'beaches', 'hikes', 'nightlife'] as const;
export const EXPENSE_CATEGORIES = ['transport', 'stay', 'food', 'activities', 'misc'] as const;
export const PACKING_CATEGORIES = ['Documents', 'Clothes', 'Electronics', 'Health'] as const;

export function daysBetweenInclusive(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.floor((end - start) / 86400000) + 1;
}

export const authSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  full_name: z.string().trim().max(80).optional(),
});

export const tripFormSchema = z
  .object({
    title: z.string().trim().max(120).optional(),
    destination: z.string().trim().min(2, 'Enter a destination (at least 2 characters)').max(120),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a valid start date'),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a valid end date'),
    travelers: z.coerce.number().int().min(1, 'At least 1 traveler').max(50, 'Up to 50 travelers'),
    currency: z.enum(CURRENCIES),
    budget_amount: z.coerce
      .number()
      .finite('Enter a valid number')
      .positive('Budget must be greater than 0'),
    travel_style: z.enum(TRAVEL_STYLES),
    interests: z.array(z.enum(INTERESTS)),
  })
  .superRefine((val, ctx) => {
    const days = daysBetweenInclusive(val.start_date, val.end_date);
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
        message: 'Trips can be up to 21 days long',
      });
    }
  });

export const expenseFormSchema = z.object({
  title: z.string().trim().min(2, 'Enter an expense title').max(120),
  category: z.enum(EXPENSE_CATEGORIES),
  amount: z.coerce.number().finite().positive('Amount must be greater than 0'),
  spent_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a valid date'),
});

export const slotSchema = z.object({
  title: z.string().trim().min(2, 'Title required').max(140),
  area: z.string().trim().min(2, 'Area required').max(120),
  estimated_cost: z.coerce.number().finite().min(0, 'Cannot be negative'),
  notes: z.string().trim().min(2, 'Notes required').max(500),
});

export const editDaySchema = z.object({
  theme: z.string().trim().min(2, 'Theme required').max(120),
  morning: slotSchema,
  afternoon: slotSchema,
  evening: slotSchema,
});

export type TripFormValues = z.infer<typeof tripFormSchema>;
export type ExpenseFormValues = z.infer<typeof expenseFormSchema>;
export type EditDayValues = z.infer<typeof editDaySchema>;
