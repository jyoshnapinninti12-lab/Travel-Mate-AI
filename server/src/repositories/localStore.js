import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { AppError } from '../utils/errors.js';
import { roundMoney, todayIso } from '../utils/dates.js';

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input) {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, key] = String(storedHash || '').split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function signToken(payload) {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const nowSec = Math.floor(Date.now() / 1000);
  const body = base64UrlEncode(
    JSON.stringify({ ...payload, iat: nowSec, exp: nowSec + TOKEN_TTL_SECONDS })
  );
  const sig = crypto
    .createHmac('sha256', config.localAuthSecret)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', config.localAuthSecret)
    .update(`${header}.${body}`)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(base64UrlDecode(body));
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function emptyDb() {
  return {
    users: [],
    trips: [],
    itinerary_days: [],
    expenses: [],
    packing_items: [],
  };
}

let writeQueue = Promise.resolve();

async function readDb() {
  try {
    const raw = await fs.readFile(config.localStorePath, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      trips: Array.isArray(parsed.trips) ? parsed.trips : [],
      itinerary_days: Array.isArray(parsed.itinerary_days) ? parsed.itinerary_days : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      packing_items: Array.isArray(parsed.packing_items) ? parsed.packing_items : [],
    };
  } catch (err) {
    if (err.code === 'ENOENT') {
      return emptyDb();
    }
    throw err;
  }
}

async function mutateDb(mutator) {
  const next = writeQueue.then(async () => {
    const db = await readDb();
    const result = await mutator(db);
    await fs.mkdir(path.dirname(config.localStorePath), { recursive: true });
    const tmpPath = `${config.localStorePath}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(db, null, 2), 'utf8');
    await fs.rename(tmpPath, config.localStorePath);
    return result;
  });
  writeQueue = next.catch(() => {});
  return next;
}

function sanitizeUser(user) {
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name || user.email.split('@')[0],
    created_at: user.created_at,
  };
}

function normalizeTrip(trip) {
  return {
    ...trip,
    travelers: Number(trip.travelers),
    budget_amount: roundMoney(trip.budget_amount),
    interests: Array.isArray(trip.interests) ? trip.interests : [],
  };
}

function normalizeDay(day) {
  return {
    ...day,
    day_number: Number(day.day_number),
    estimated_daily_cost: roundMoney(day.estimated_daily_cost),
  };
}

function normalizeExpense(exp) {
  return {
    ...exp,
    amount: roundMoney(exp.amount),
  };
}

export const localStore = {
  async signUp({ email, password, full_name }) {
    const normalizedEmail = email.toLowerCase();
    return mutateDb((db) => {
      const existing = db.users.find((u) => u.email === normalizedEmail);
      if (existing) {
        throw new AppError(409, 'An account with this email already exists');
      }
      const user = {
        id: crypto.randomUUID(),
        email: normalizedEmail,
        full_name: full_name?.trim() || normalizedEmail.split('@')[0],
        password_hash: hashPassword(password),
        created_at: new Date().toISOString(),
      };
      db.users.push(user);
      const token = signToken({ sub: user.id, email: user.email });
      return { user: sanitizeUser(user), access_token: token };
    });
  },

  async signIn({ email, password }) {
    const normalizedEmail = email.toLowerCase();
    const db = await readDb();
    const user = db.users.find((u) => u.email === normalizedEmail);
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw new AppError(401, 'Invalid email or password');
    }
    const token = signToken({ sub: user.id, email: user.email });
    return { user: sanitizeUser(user), access_token: token };
  },

  async getUserFromToken(token) {
    const payload = verifyToken(token);
    if (!payload?.sub) return null;
    const db = await readDb();
    const user = db.users.find((u) => u.id === payload.sub);
    return user ? sanitizeUser(user) : null;
  },

  async listTrips(userId) {
    const db = await readDb();
    const trips = db.trips
      .filter((t) => t.user_id === userId)
      .sort((a, b) => (b.updated_at || b.created_at).localeCompare(a.updated_at || a.created_at));

    return trips.map((trip) => {
      const days = db.itinerary_days.filter((d) => d.trip_id === trip.id && d.user_id === userId);
      const expenses = db.expenses.filter((e) => e.trip_id === trip.id && e.user_id === userId);
      const packingItems = db.packing_items.filter((p) => p.trip_id === trip.id && p.user_id === userId);
      return {
        trip: normalizeTrip(trip),
        days: days.map(normalizeDay).sort((a, b) => a.day_number - b.day_number),
        expenses: expenses.map(normalizeExpense),
        packingItems,
      };
    });
  },

  async createTrip(userId, payload) {
    return mutateDb((db) => {
      const now = new Date().toISOString();
      const trip = {
        id: crypto.randomUUID(),
        user_id: userId,
        title: payload.title || `${payload.destination} Trip`,
        destination: payload.destination,
        start_date: payload.start_date,
        end_date: payload.end_date,
        travelers: payload.travelers,
        currency: payload.currency,
        budget_amount: roundMoney(payload.budget_amount),
        travel_style: payload.travel_style,
        interests: payload.interests || [],
        ai_source: payload.ai_source || 'mock',
        created_at: now,
        updated_at: now,
      };
      db.trips.push(trip);
      return normalizeTrip(trip);
    });
  },

  async getTripWorkspace(userId, tripId) {
    const db = await readDb();
    const trip = db.trips.find((t) => t.id === tripId && t.user_id === userId);
    if (!trip) {
      throw new AppError(404, 'Trip not found');
    }
    const days = db.itinerary_days
      .filter((d) => d.trip_id === tripId && d.user_id === userId)
      .sort((a, b) => a.day_number - b.day_number)
      .map(normalizeDay);
    const expenses = db.expenses
      .filter((e) => e.trip_id === tripId && e.user_id === userId)
      .sort((a, b) => b.spent_on.localeCompare(a.spent_on) || b.created_at.localeCompare(a.created_at))
      .map(normalizeExpense);
    const packingItems = db.packing_items
      .filter((p) => p.trip_id === tripId && p.user_id === userId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));

    return { trip: normalizeTrip(trip), days, expenses, packingItems };
  },

  async updateTrip(userId, tripId, updates) {
    return mutateDb((db) => {
      const idx = db.trips.findIndex((t) => t.id === tripId && t.user_id === userId);
      if (idx === -1) throw new AppError(404, 'Trip not found');
      const current = db.trips[idx];
      const merged = {
        ...current,
        ...updates,
        budget_amount:
          updates.budget_amount !== undefined
            ? roundMoney(updates.budget_amount)
            : current.budget_amount,
        updated_at: new Date().toISOString(),
      };
      db.trips[idx] = merged;
      return normalizeTrip(merged);
    });
  },

  async deleteTrip(userId, tripId) {
    return mutateDb((db) => {
      const idx = db.trips.findIndex((t) => t.id === tripId && t.user_id === userId);
      if (idx === -1) throw new AppError(404, 'Trip not found');
      db.trips.splice(idx, 1);
      db.itinerary_days = db.itinerary_days.filter((d) => !(d.trip_id === tripId && d.user_id === userId));
      db.expenses = db.expenses.filter((e) => !(e.trip_id === tripId && e.user_id === userId));
      db.packing_items = db.packing_items.filter((p) => !(p.trip_id === tripId && p.user_id === userId));
      return { deleted: true, id: tripId };
    });
  },

  async replaceGeneratedContent(userId, tripId, { aiSource, days, packingItems, starterExpenses, replaceExpenses = false }) {
    return mutateDb((db) => {
      const tripIdx = db.trips.findIndex((t) => t.id === tripId && t.user_id === userId);
      if (tripIdx === -1) throw new AppError(404, 'Trip not found');

      const now = new Date().toISOString();
      db.trips[tripIdx] = {
        ...db.trips[tripIdx],
        ai_source: aiSource,
        updated_at: now,
      };

      // Replace itinerary days cleanly
      db.itinerary_days = db.itinerary_days.filter(
        (d) => !(d.trip_id === tripId && d.user_id === userId)
      );
      const savedDays = days.map((day) => {
        const record = {
          id: crypto.randomUUID(),
          trip_id: tripId,
          user_id: userId,
          day_number: day.day_number,
          day_date: day.day_date,
          theme: day.theme,
          morning: day.morning,
          afternoon: day.afternoon,
          evening: day.evening,
          estimated_daily_cost: roundMoney(day.estimated_daily_cost),
          created_at: now,
        };
        db.itinerary_days.push(record);
        return normalizeDay(record);
      });

      // Seed default packing items if none exist yet (or when regenerating sample)
      const existingPacking = db.packing_items.filter(
        (p) => p.trip_id === tripId && p.user_id === userId
      );
      let savedPacking = existingPacking;
      if (existingPacking.length === 0 && Array.isArray(packingItems) && packingItems.length > 0) {
        savedPacking = packingItems.map((item) => {
          const record = {
            id: crypto.randomUUID(),
            trip_id: tripId,
            user_id: userId,
            category: item.category,
            label: item.label,
            checked: Boolean(item.checked),
            created_at: now,
          };
          db.packing_items.push(record);
          return record;
        });
      }

      // Seed starter expenses only if empty or explicitly requested
      const existingExpenses = db.expenses.filter(
        (e) => e.trip_id === tripId && e.user_id === userId
      );
      let savedExpenses = existingExpenses;
      if ((replaceExpenses || existingExpenses.length === 0) && Array.isArray(starterExpenses) && starterExpenses.length > 0) {
        if (replaceExpenses) {
          db.expenses = db.expenses.filter((e) => !(e.trip_id === tripId && e.user_id === userId));
        }
        savedExpenses = starterExpenses.map((exp) => {
          const record = {
            id: crypto.randomUUID(),
            trip_id: tripId,
            user_id: userId,
            title: exp.title,
            category: exp.category,
            amount: roundMoney(exp.amount),
            spent_on: exp.spent_on || todayIso(),
            created_at: now,
          };
          db.expenses.push(record);
          return normalizeExpense(record);
        });
      }

      return {
        trip: normalizeTrip(db.trips[tripIdx]),
        days: savedDays,
        expenses: savedExpenses,
        packingItems: savedPacking,
      };
    });
  },

  async upsertDay(userId, tripId, dayData, aiSource) {
    return mutateDb((db) => {
      const tripIdx = db.trips.findIndex((t) => t.id === tripId && t.user_id === userId);
      if (tripIdx === -1) throw new AppError(404, 'Trip not found');
      const now = new Date().toISOString();

      if (aiSource) {
        db.trips[tripIdx] = { ...db.trips[tripIdx], ai_source: aiSource, updated_at: now };
      } else {
        db.trips[tripIdx] = { ...db.trips[tripIdx], updated_at: now };
      }

      const existingIdx = db.itinerary_days.findIndex(
        (d) => d.trip_id === tripId && d.user_id === userId && Number(d.day_number) === Number(dayData.day_number)
      );

      if (existingIdx !== -1) {
        const updated = {
          ...db.itinerary_days[existingIdx],
          theme: dayData.theme,
          morning: dayData.morning,
          afternoon: dayData.afternoon,
          evening: dayData.evening,
          estimated_daily_cost: roundMoney(dayData.estimated_daily_cost),
        };
        db.itinerary_days[existingIdx] = updated;
        return normalizeDay(updated);
      }

      const created = {
        id: crypto.randomUUID(),
        trip_id: tripId,
        user_id: userId,
        day_number: dayData.day_number,
        day_date: dayData.day_date,
        theme: dayData.theme,
        morning: dayData.morning,
        afternoon: dayData.afternoon,
        evening: dayData.evening,
        estimated_daily_cost: roundMoney(dayData.estimated_daily_cost),
        created_at: now,
      };
      db.itinerary_days.push(created);
      return normalizeDay(created);
    });
  },

  async addExpense(userId, tripId, payload) {
    return mutateDb((db) => {
      const trip = db.trips.find((t) => t.id === tripId && t.user_id === userId);
      if (!trip) throw new AppError(404, 'Trip not found');
      const record = {
        id: crypto.randomUUID(),
        trip_id: tripId,
        user_id: userId,
        title: payload.title,
        category: payload.category,
        amount: roundMoney(payload.amount),
        spent_on: payload.spent_on || todayIso(),
        created_at: new Date().toISOString(),
      };
      db.expenses.push(record);
      return normalizeExpense(record);
    });
  },

  async deleteExpense(userId, tripId, expenseId) {
    return mutateDb((db) => {
      const idx = db.expenses.findIndex(
        (e) => e.id === expenseId && e.user_id === userId && (!tripId || e.trip_id === tripId)
      );
      if (idx === -1) throw new AppError(404, 'Expense not found');
      db.expenses.splice(idx, 1);
      return { deleted: true, id: expenseId };
    });
  },

  async addPackingItem(userId, tripId, payload) {
    return mutateDb((db) => {
      const trip = db.trips.find((t) => t.id === tripId && t.user_id === userId);
      if (!trip) throw new AppError(404, 'Trip not found');
      const record = {
        id: crypto.randomUUID(),
        trip_id: tripId,
        user_id: userId,
        category: payload.category,
        label: payload.label,
        checked: false,
        created_at: new Date().toISOString(),
      };
      db.packing_items.push(record);
      return record;
    });
  },

  async updatePackingItem(userId, itemId, updates) {
    return mutateDb((db) => {
      const idx = db.packing_items.findIndex((p) => p.id === itemId && p.user_id === userId);
      if (idx === -1) throw new AppError(404, 'Packing item not found');
      const updated = { ...db.packing_items[idx], ...updates };
      db.packing_items[idx] = updated;
      return updated;
    });
  },

  async deletePackingItem(userId, itemId) {
    return mutateDb((db) => {
      const idx = db.packing_items.findIndex((p) => p.id === itemId && p.user_id === userId);
      if (idx === -1) throw new AppError(404, 'Packing item not found');
      db.packing_items.splice(idx, 1);
      return { deleted: true, id: itemId };
    });
  },
};
