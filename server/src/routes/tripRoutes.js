import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getStore } from '../repositories/index.js';
import {
  createExpenseSchema,
  createPackingItemSchema,
  createTripSchema,
  daysBetweenInclusive,
  regenerateDayInputSchema,
  updateDayInputSchema,
  updateTripSchema,
  uuidSchema,
} from '../schemas.js';
import { generateTripItinerary, regenerateSingleDay } from '../services/aiService.js';
import {
  buildTripSummary,
  exportTripAsJson,
  exportTripAsMarkdown,
  slugifyFilename,
} from '../services/exportService.js';
import { buildVizagArakuSamplePayload } from '../services/sampleTripService.js';
import { addDaysIso, roundMoney } from '../utils/dates.js';
import { AppError } from '../utils/errors.js';

const router = Router();

router.use(requireAuth);

function parseTripId(raw) {
  return uuidSchema.parse(raw);
}

router.get('/', async (req, res, next) => {
  try {
    const store = getStore();
    const entries = await store.listTrips(req.user.id, req.accessToken);
    const trips = entries.map(({ trip, days, expenses, packingItems }) => ({
      ...trip,
      summary: buildTripSummary(trip, days, expenses, packingItems),
    }));

    const totals = trips.reduce(
      (acc, t) => {
        acc.trip_count += 1;
        acc.total_days += t.summary.day_count;
        if (t.currency === 'USD') {
          acc.budget_usd += t.summary.budget_amount;
          acc.spent_usd += t.summary.actual_spent;
        } else {
          acc.budget_inr += t.summary.budget_amount;
          acc.spent_inr += t.summary.actual_spent;
        }
        return acc;
      },
      { trip_count: 0, total_days: 0, budget_inr: 0, spent_inr: 0, budget_usd: 0, spent_usd: 0 }
    );

    return res.json({ trips, totals });
  } catch (err) {
    return next(err);
  }
});

router.post('/sample', async (req, res, next) => {
  try {
    const store = getStore();
    const sample = buildVizagArakuSamplePayload();
    const createdTrip = await store.createTrip(req.user.id, sample.trip, req.accessToken);
    const workspace = await store.replaceGeneratedContent(
      req.user.id,
      createdTrip.id,
      {
        aiSource: 'mock',
        days: sample.days,
        packingItems: sample.packing_items,
        starterExpenses: sample.expenses,
        replaceExpenses: true,
      },
      req.accessToken
    );

    return res.status(201).json({
      ...workspace,
      source: 'mock',
      summary: buildTripSummary(
        workspace.trip,
        workspace.days,
        workspace.expenses,
        workspace.packingItems
      ),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const payload = createTripSchema.parse(req.body);
    const store = getStore();
    const trip = await store.createTrip(
      req.user.id,
      {
        ...payload,
        title: payload.title?.trim() || `${payload.destination} Escape`,
      },
      req.accessToken
    );
    return res.status(201).json({ trip });
  } catch (err) {
    return next(err);
  }
});

router.get('/:tripId', async (req, res, next) => {
  try {
    const tripId = parseTripId(req.params.tripId);
    const store = getStore();
    const workspace = await store.getTripWorkspace(req.user.id, tripId, req.accessToken);
    return res.json({
      ...workspace,
      summary: buildTripSummary(
        workspace.trip,
        workspace.days,
        workspace.expenses,
        workspace.packingItems
      ),
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:tripId', async (req, res, next) => {
  try {
    const tripId = parseTripId(req.params.tripId);
    const updates = updateTripSchema.parse(req.body);
    const store = getStore();

    const existing = await store.getTripWorkspace(req.user.id, tripId, req.accessToken);
    const nextStart = updates.start_date || existing.trip.start_date;
    const nextEnd = updates.end_date || existing.trip.end_date;
    const duration = daysBetweenInclusive(nextStart, nextEnd);
    if (duration < 1) {
      throw new AppError(400, 'End date must be on or after start date');
    }
    if (duration > 21) {
      throw new AppError(400, 'Trip duration cannot exceed 21 days');
    }

    const trip = await store.updateTrip(req.user.id, tripId, updates, req.accessToken);
    return res.json({
      trip,
      dates_changed: nextStart !== existing.trip.start_date || nextEnd !== existing.trip.end_date,
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:tripId', async (req, res, next) => {
  try {
    const tripId = parseTripId(req.params.tripId);
    const store = getStore();
    const result = await store.deleteTrip(req.user.id, tripId, req.accessToken);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

router.post('/:tripId/generate', async (req, res, next) => {
  try {
    const tripId = parseTripId(req.params.tripId);
    const store = getStore();
    const { trip } = await store.getTripWorkspace(req.user.id, tripId, req.accessToken);

    const generated = await generateTripItinerary(trip);
    const workspace = await store.replaceGeneratedContent(
      req.user.id,
      tripId,
      {
        aiSource: generated.source,
        days: generated.days,
        packingItems: generated.packing_items,
        starterExpenses: generated.starter_expenses,
        replaceExpenses: false,
      },
      req.accessToken
    );

    return res.status(201).json({
      ...workspace,
      source: generated.source,
      summary: buildTripSummary(
        workspace.trip,
        workspace.days,
        workspace.expenses,
        workspace.packingItems
      ),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:tripId/days/:dayNumber/regenerate', async (req, res, next) => {
  try {
    const tripId = parseTripId(req.params.tripId);
    const dayNumber = Number.parseInt(req.params.dayNumber, 10);
    if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 21) {
      throw new AppError(400, 'Day number must be an integer between 1 and 21');
    }
    const { user_note } = regenerateDayInputSchema.parse(req.body || {});
    const store = getStore();
    const { trip, days } = await store.getTripWorkspace(req.user.id, tripId, req.accessToken);

    const totalDays = daysBetweenInclusive(trip.start_date, trip.end_date);
    if (dayNumber > totalDays) {
      throw new AppError(400, `Day ${dayNumber} is outside this ${totalDays}-day trip`);
    }

    const existingDay = days.find((d) => Number(d.day_number) === dayNumber);
    const dayDate = existingDay?.day_date || addDaysIso(trip.start_date, dayNumber - 1);

    const regenerated = await regenerateSingleDay(trip, dayNumber, dayDate, user_note);
    const savedDay = await store.upsertDay(
      req.user.id,
      tripId,
      regenerated.day,
      regenerated.source,
      req.accessToken
    );

    const updatedWorkspace = await store.getTripWorkspace(req.user.id, tripId, req.accessToken);
    return res.json({
      day: savedDay,
      source: regenerated.source,
      summary: buildTripSummary(
        updatedWorkspace.trip,
        updatedWorkspace.days,
        updatedWorkspace.expenses,
        updatedWorkspace.packingItems
      ),
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:tripId/days/:dayNumber', async (req, res, next) => {
  try {
    const tripId = parseTripId(req.params.tripId);
    const dayNumber = Number.parseInt(req.params.dayNumber, 10);
    if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 21) {
      throw new AppError(400, 'Day number must be an integer between 1 and 21');
    }
    const body = updateDayInputSchema.parse(req.body);
    const store = getStore();
    const { trip, days } = await store.getTripWorkspace(req.user.id, tripId, req.accessToken);

    const totalDays = daysBetweenInclusive(trip.start_date, trip.end_date);
    if (dayNumber > totalDays) {
      throw new AppError(400, `Day ${dayNumber} is outside this ${totalDays}-day trip`);
    }

    const existingDay = days.find((d) => Number(d.day_number) === dayNumber);
    const dayDate = existingDay?.day_date || addDaysIso(trip.start_date, dayNumber - 1);

    const morning = { ...body.morning, estimated_cost: roundMoney(body.morning.estimated_cost) };
    const afternoon = { ...body.afternoon, estimated_cost: roundMoney(body.afternoon.estimated_cost) };
    const evening = { ...body.evening, estimated_cost: roundMoney(body.evening.estimated_cost) };

    const savedDay = await store.upsertDay(
      req.user.id,
      tripId,
      {
        day_number: dayNumber,
        day_date: dayDate,
        theme: body.theme,
        morning,
        afternoon,
        evening,
        estimated_daily_cost: roundMoney(
          morning.estimated_cost + afternoon.estimated_cost + evening.estimated_cost
        ),
      },
      null,
      req.accessToken
    );

    const updatedWorkspace = await store.getTripWorkspace(req.user.id, tripId, req.accessToken);
    return res.json({
      day: savedDay,
      summary: buildTripSummary(
        updatedWorkspace.trip,
        updatedWorkspace.days,
        updatedWorkspace.expenses,
        updatedWorkspace.packingItems
      ),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:tripId/expenses', async (req, res, next) => {
  try {
    const tripId = parseTripId(req.params.tripId);
    const body = createExpenseSchema.parse(req.body);
    const store = getStore();
    const expense = await store.addExpense(req.user.id, tripId, body, req.accessToken);
    const updated = await store.getTripWorkspace(req.user.id, tripId, req.accessToken);
    return res.status(201).json({
      expense,
      summary: buildTripSummary(updated.trip, updated.days, updated.expenses, updated.packingItems),
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:tripId/expenses/:expenseId', async (req, res, next) => {
  try {
    const tripId = parseTripId(req.params.tripId);
    const expenseId = uuidSchema.parse(req.params.expenseId);
    const store = getStore();
    await store.deleteExpense(req.user.id, tripId, expenseId, req.accessToken);
    const updated = await store.getTripWorkspace(req.user.id, tripId, req.accessToken);
    return res.json({
      deleted: true,
      id: expenseId,
      summary: buildTripSummary(updated.trip, updated.days, updated.expenses, updated.packingItems),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:tripId/packing', async (req, res, next) => {
  try {
    const tripId = parseTripId(req.params.tripId);
    const body = createPackingItemSchema.parse(req.body);
    const store = getStore();
    const item = await store.addPackingItem(req.user.id, tripId, body, req.accessToken);
    return res.status(201).json({ item });
  } catch (err) {
    return next(err);
  }
});

router.get('/:tripId/export', async (req, res, next) => {
  try {
    const tripId = parseTripId(req.params.tripId);
    const format = String(req.query.format || 'md').toLowerCase();
    if (!['md', 'json'].includes(format)) {
      throw new AppError(400, 'Export format must be "md" or "json"');
    }

    const store = getStore();
    const { trip, days, expenses, packingItems } = await store.getTripWorkspace(
      req.user.id,
      tripId,
      req.accessToken
    );

    const filenameBase = slugifyFilename(trip.title || trip.destination);
    if (format === 'json') {
      const json = exportTripAsJson(trip, days, expenses, packingItems);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.json"`);
      return res.send(json);
    }

    const md = exportTripAsMarkdown(trip, days, expenses, packingItems);
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.md"`);
    return res.send(md);
  } catch (err) {
    return next(err);
  }
});

export default router;
