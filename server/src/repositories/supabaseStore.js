import { createClient } from '@supabase/supabase-js';
import { config } from '../config.js';
import { AppError } from '../utils/errors.js';
import { roundMoney, todayIso } from '../utils/dates.js';

function anonClient() {
  return createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function userClient(accessToken) {
  return createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

function handleSbError(error, fallbackMessage) {
  if (!error) return;
  if (error.code === 'PGRST116') {
    throw new AppError(404, 'Resource not found');
  }
  throw new AppError(400, error.message || fallbackMessage);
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

export const supabaseStore = {
  async signUp({ email, password, full_name }) {
    const client = anonClient();
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { data: { full_name: full_name || email.split('@')[0] } },
    });
    if (error) {
      throw new AppError(error.status || 400, error.message);
    }
    return {
      user: data.user
        ? {
            id: data.user.id,
            email: data.user.email,
            full_name: data.user.user_metadata?.full_name || data.user.email?.split('@')[0],
            created_at: data.user.created_at,
          }
        : null,
      access_token: data.session?.access_token || null,
      email_confirmation_required: !data.session,
    };
  },

  async signIn({ email, password }) {
    const client = anonClient();
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) {
      throw new AppError(401, error.message || 'Invalid email or password');
    }
    return {
      user: {
        id: data.user.id,
        email: data.user.email,
        full_name: data.user.user_metadata?.full_name || data.user.email?.split('@')[0],
        created_at: data.user.created_at,
      },
      access_token: data.session.access_token,
    };
  },

  async getUserFromToken(token) {
    if (!token) return null;
    const client = anonClient();
    const { data, error } = await client.auth.getUser(token);
    if (error || !data?.user) return null;
    return {
      id: data.user.id,
      email: data.user.email,
      full_name: data.user.user_metadata?.full_name || data.user.email?.split('@')[0],
      created_at: data.user.created_at,
    };
  },

  async listTrips(userId, accessToken) {
    const sb = userClient(accessToken);
    const { data: trips, error } = await sb
      .from('trips')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });
    handleSbError(error, 'Failed to load trips');

    if (!trips?.length) return [];
    const tripIds = trips.map((t) => t.id);

    const [daysRes, expRes, packRes] = await Promise.all([
      sb.from('itinerary_days').select('*').in('trip_id', tripIds).order('day_number', { ascending: true }),
      sb.from('expenses').select('*').in('trip_id', tripIds),
      sb.from('packing_items').select('*').in('trip_id', tripIds),
    ]);

    handleSbError(daysRes.error, 'Failed to load itinerary days');
    handleSbError(expRes.error, 'Failed to load expenses');
    handleSbError(packRes.error, 'Failed to load packing items');

    return trips.map((trip) => ({
      trip: normalizeTrip(trip),
      days: (daysRes.data || []).filter((d) => d.trip_id === trip.id).map(normalizeDay),
      expenses: (expRes.data || []).filter((e) => e.trip_id === trip.id).map(normalizeExpense),
      packingItems: (packRes.data || []).filter((p) => p.trip_id === trip.id),
    }));
  },

  async createTrip(userId, payload, accessToken) {
    const sb = userClient(accessToken);
    const { data, error } = await sb
      .from('trips')
      .insert({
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
      })
      .select('*')
      .single();
    handleSbError(error, 'Failed to create trip');
    return normalizeTrip(data);
  },

  async getTripWorkspace(userId, tripId, accessToken) {
    const sb = userClient(accessToken);
    const { data: trip, error } = await sb
      .from('trips')
      .select('*')
      .eq('id', tripId)
      .eq('user_id', userId)
      .maybeSingle();
    handleSbError(error, 'Failed to load trip');
    if (!trip) throw new AppError(404, 'Trip not found');

    const [daysRes, expRes, packRes] = await Promise.all([
      sb.from('itinerary_days').select('*').eq('trip_id', tripId).order('day_number', { ascending: true }),
      sb.from('expenses').select('*').eq('trip_id', tripId).order('spent_on', { ascending: false }).order('created_at', { ascending: false }),
      sb.from('packing_items').select('*').eq('trip_id', tripId).order('created_at', { ascending: true }),
    ]);

    handleSbError(daysRes.error, 'Failed to load itinerary');
    handleSbError(expRes.error, 'Failed to load expenses');
    handleSbError(packRes.error, 'Failed to load packing list');

    return {
      trip: normalizeTrip(trip),
      days: (daysRes.data || []).map(normalizeDay),
      expenses: (expRes.data || []).map(normalizeExpense),
      packingItems: packRes.data || [],
    };
  },

  async updateTrip(userId, tripId, updates, accessToken) {
    const sb = userClient(accessToken);
    const clean = { ...updates };
    if (clean.budget_amount !== undefined) clean.budget_amount = roundMoney(clean.budget_amount);

    const { data, error } = await sb
      .from('trips')
      .update(clean)
      .eq('id', tripId)
      .eq('user_id', userId)
      .select('*')
      .maybeSingle();
    handleSbError(error, 'Failed to update trip');
    if (!data) throw new AppError(404, 'Trip not found');
    return normalizeTrip(data);
  },

  async deleteTrip(userId, tripId, accessToken) {
    const sb = userClient(accessToken);
    const { data, error } = await sb
      .from('trips')
      .delete()
      .eq('id', tripId)
      .eq('user_id', userId)
      .select('id')
      .maybeSingle();
    handleSbError(error, 'Failed to delete trip');
    if (!data) throw new AppError(404, 'Trip not found');
    return { deleted: true, id: tripId };
  },

  async replaceGeneratedContent(
    userId,
    tripId,
    { aiSource, days, packingItems, starterExpenses, replaceExpenses = false },
    accessToken
  ) {
    const sb = userClient(accessToken);
    const { data: trip, error: tripErr } = await sb
      .from('trips')
      .update({ ai_source: aiSource })
      .eq('id', tripId)
      .eq('user_id', userId)
      .select('*')
      .maybeSingle();
    handleSbError(tripErr, 'Failed to update trip AI source');
    if (!trip) throw new AppError(404, 'Trip not found');

    const { error: delDaysErr } = await sb
      .from('itinerary_days')
      .delete()
      .eq('trip_id', tripId)
      .eq('user_id', userId);
    handleSbError(delDaysErr, 'Failed to clear previous itinerary days');

    const { data: savedDays, error: insDaysErr } = await sb
      .from('itinerary_days')
      .insert(
        days.map((day) => ({
          trip_id: tripId,
          user_id: userId,
          day_number: day.day_number,
          day_date: day.day_date,
          theme: day.theme,
          morning: day.morning,
          afternoon: day.afternoon,
          evening: day.evening,
          estimated_daily_cost: roundMoney(day.estimated_daily_cost),
        }))
      )
      .select('*')
      .order('day_number', { ascending: true });
    handleSbError(insDaysErr, 'Failed to persist itinerary days');

    // Packing items (seed if none exist)
    const { data: existingPacking, error: existingPackErr } = await sb
      .from('packing_items')
      .select('*')
      .eq('trip_id', tripId)
      .eq('user_id', userId);
    handleSbError(existingPackErr, 'Failed to check existing packing items');

    let savedPacking = existingPacking || [];
    if (savedPacking.length === 0 && Array.isArray(packingItems) && packingItems.length > 0) {
      const { data: insPacking, error: packErr } = await sb
        .from('packing_items')
        .insert(
          packingItems.map((item) => ({
            trip_id: tripId,
            user_id: userId,
            category: item.category,
            label: item.label,
            checked: Boolean(item.checked),
          }))
        )
        .select('*');
      handleSbError(packErr, 'Failed to save packing items');
      savedPacking = insPacking || [];
    }

    // Starter expenses (seed if none exist or explicit replace)
    const { data: existingExpenses, error: existingExpErr } = await sb
      .from('expenses')
      .select('*')
      .eq('trip_id', tripId)
      .eq('user_id', userId);
    handleSbError(existingExpErr, 'Failed to check existing expenses');

    let savedExpenses = (existingExpenses || []).map(normalizeExpense);
    if ((replaceExpenses || savedExpenses.length === 0) && Array.isArray(starterExpenses) && starterExpenses.length > 0) {
      if (replaceExpenses) {
        const { error: delExpErr } = await sb
          .from('expenses')
          .delete()
          .eq('trip_id', tripId)
          .eq('user_id', userId);
        handleSbError(delExpErr, 'Failed to replace existing expenses');
      }
      const { data: insExp, error: expErr } = await sb
        .from('expenses')
        .insert(
          starterExpenses.map((exp) => ({
            trip_id: tripId,
            user_id: userId,
            title: exp.title,
            category: exp.category,
            amount: roundMoney(exp.amount),
            spent_on: exp.spent_on || todayIso(),
          }))
        )
        .select('*');
      handleSbError(expErr, 'Failed to save starter expenses');
      savedExpenses = (insExp || []).map(normalizeExpense);
    }

    return {
      trip: normalizeTrip(trip),
      days: (savedDays || []).map(normalizeDay),
      expenses: savedExpenses,
      packingItems: savedPacking,
    };
  },

  async upsertDay(userId, tripId, dayData, aiSource, accessToken) {
    const sb = userClient(accessToken);
    if (aiSource) {
      const { error: srcErr } = await sb
        .from('trips')
        .update({ ai_source: aiSource })
        .eq('id', tripId)
        .eq('user_id', userId);
      handleSbError(srcErr, 'Failed to update trip AI source');
    }

    const { data, error } = await sb
      .from('itinerary_days')
      .upsert(
        {
          trip_id: tripId,
          user_id: userId,
          day_number: dayData.day_number,
          day_date: dayData.day_date,
          theme: dayData.theme,
          morning: dayData.morning,
          afternoon: dayData.afternoon,
          evening: dayData.evening,
          estimated_daily_cost: roundMoney(dayData.estimated_daily_cost),
        },
        { onConflict: 'trip_id,day_number' }
      )
      .select('*')
      .single();
    handleSbError(error, 'Failed to save itinerary day');
    return normalizeDay(data);
  },

  async addExpense(userId, tripId, payload, accessToken) {
    const sb = userClient(accessToken);
    const { data, error } = await sb
      .from('expenses')
      .insert({
        trip_id: tripId,
        user_id: userId,
        title: payload.title,
        category: payload.category,
        amount: roundMoney(payload.amount),
        spent_on: payload.spent_on || todayIso(),
      })
      .select('*')
      .single();
    handleSbError(error, 'Failed to add expense');
    return normalizeExpense(data);
  },

  async deleteExpense(userId, tripId, expenseId, accessToken) {
    const sb = userClient(accessToken);
    let query = sb.from('expenses').delete().eq('id', expenseId).eq('user_id', userId);
    if (tripId) query = query.eq('trip_id', tripId);
    const { data, error } = await query.select('id').maybeSingle();
    handleSbError(error, 'Failed to delete expense');
    if (!data) throw new AppError(404, 'Expense not found');
    return { deleted: true, id: expenseId };
  },

  async addPackingItem(userId, tripId, payload, accessToken) {
    const sb = userClient(accessToken);
    const { data, error } = await sb
      .from('packing_items')
      .insert({
        trip_id: tripId,
        user_id: userId,
        category: payload.category,
        label: payload.label,
        checked: false,
      })
      .select('*')
      .single();
    handleSbError(error, 'Failed to add packing item');
    return data;
  },

  async updatePackingItem(userId, itemId, updates, accessToken) {
    const sb = userClient(accessToken);
    const { data, error } = await sb
      .from('packing_items')
      .update(updates)
      .eq('id', itemId)
      .eq('user_id', userId)
      .select('*')
      .maybeSingle();
    handleSbError(error, 'Failed to update packing item');
    if (!data) throw new AppError(404, 'Packing item not found');
    return data;
  },

  async deletePackingItem(userId, itemId, accessToken) {
    const sb = userClient(accessToken);
    const { data, error } = await sb
      .from('packing_items')
      .delete()
      .eq('id', itemId)
      .eq('user_id', userId)
      .select('id')
      .maybeSingle();
    handleSbError(error, 'Failed to delete packing item');
    if (!data) throw new AppError(404, 'Packing item not found');
    return { deleted: true, id: itemId };
  },
};
