import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'travelmate-test-'));
process.env.LOCAL_STORE_PATH = path.join(tempDir, 'store.json');
process.env.SUPABASE_URL = '';
process.env.SUPABASE_ANON_KEY = '';
process.env.GEMINI_API_KEY = '';
process.env.NODE_ENV = 'test';

const { createApp } = await import('../src/app.js');

const app = createApp();
const server = app.listen(0);
await new Promise((resolve) => server.once('listening', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}/api`;

async function request(pathname, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, headers: res.headers, data };
}

test.after(async () => {
  server.close();
  await fs.rm(tempDir, { recursive: true, force: true });
});

test('health endpoint reports local & mock fallback modes cleanly', async () => {
  const res = await request('/health');
  assert.equal(res.status, 200);
  assert.equal(res.data.status, 'ok');
  assert.equal(res.data.storage_mode, 'local');
  assert.equal(res.data.ai_mode, 'mock');
});

test('protected routes reject unauthenticated access with 401', async () => {
  const res = await request('/trips');
  assert.equal(res.status, 401);
});

test('full authenticated multi-trip workflow with isolation and exports', async () => {
  // User A signs up
  const signupA = await request('/auth/signup', {
    method: 'POST',
    body: { email: 'alice@example.com', password: 'password123', full_name: 'Alice' },
  });
  assert.equal(signupA.status, 201);
  const tokenA = signupA.data.access_token;
  assert.ok(tokenA);

  // User B signs up (for isolation check)
  const signupB = await request('/auth/signup', {
    method: 'POST',
    body: { email: 'bob@example.com', password: 'password123', full_name: 'Bob' },
  });
  assert.equal(signupB.status, 201);
  const tokenB = signupB.data.access_token;

  // Reject invalid trip date span (> 21 days)
  const invalidTrip = await request('/trips', {
    method: 'POST',
    token: tokenA,
    body: {
      destination: 'Goa',
      start_date: '2026-05-01',
      end_date: '2026-06-15',
      travelers: 2,
      currency: 'INR',
      budget_amount: 20000,
      travel_style: 'budget',
      interests: ['beaches'],
    },
  });
  assert.equal(invalidTrip.status, 400);

  // Load sample Vizag & Araku Valley trip for Alice
  const sampleRes = await request('/trips/sample', { method: 'POST', token: tokenA });
  assert.equal(sampleRes.status, 201);
  assert.equal(sampleRes.data.source, 'mock');
  assert.equal(sampleRes.data.days.length, 3);
  assert.ok(sampleRes.data.packingItems.length >= 12);
  const tripId = sampleRes.data.trip.id;

  // User B cannot access User A's trip
  const crossAccess = await request(`/trips/${tripId}`, { token: tokenB });
  assert.equal(crossAccess.status, 404);

  // Create a custom trip & generate mock itinerary
  const createRes = await request('/trips', {
    method: 'POST',
    token: tokenA,
    body: {
      title: 'Coorg Coffee Weekend',
      destination: 'Coorg',
      start_date: '2026-08-14',
      end_date: '2026-08-16',
      travelers: 3,
      currency: 'INR',
      budget_amount: 18000,
      travel_style: 'college_trip',
      interests: ['hikes', 'food'],
    },
  });
  assert.equal(createRes.status, 201);
  const customId = createRes.data.trip.id;

  const genRes = await request(`/trips/${customId}/generate`, {
    method: 'POST',
    token: tokenA,
  });
  assert.equal(genRes.status, 201);
  assert.equal(genRes.data.source, 'mock');
  assert.equal(genRes.data.days.length, 3);
  assert.ok(genRes.data.expenses.length >= 1);

  // Regenerate Day 2 with user_note
  const regenRes = await request(`/trips/${customId}/days/2/regenerate`, {
    method: 'POST',
    token: tokenA,
    body: { user_note: 'swap afternoon beach for less crowded viewpoint' },
  });
  assert.equal(regenRes.status, 200);
  assert.equal(regenRes.data.source, 'mock');
  assert.match(regenRes.data.day.afternoon.title, /Viewpoint/i);

  // Edit Day 1 manually
  const editDayRes = await request(`/trips/${customId}/days/1`, {
    method: 'PATCH',
    token: tokenA,
    body: {
      theme: 'Custom Day One Theme',
      morning: { title: 'Morning Estate Walk', area: 'Madikeri', estimated_cost: 500, notes: 'Grab coffee first.' },
      afternoon: { title: 'Lunch & Falls', area: 'Abbey Falls', estimated_cost: 900, notes: 'Reach before 2 PM.' },
      evening: { title: 'Raja Seat Sunset', area: 'Madikeri Town', estimated_cost: 600, notes: 'Bring light jacket.' },
    },
  });
  assert.equal(editDayRes.status, 200);
  assert.equal(editDayRes.data.day.estimated_daily_cost, 2000);

  // Add & delete expense
  const expRes = await request(`/trips/${customId}/expenses`, {
    method: 'POST',
    token: tokenA,
    body: { title: 'Coffee beans pack', category: 'misc', amount: 450, spent_on: '2026-08-15' },
  });
  assert.equal(expRes.status, 201);
  const delExp = await request(`/trips/${customId}/expenses/${expRes.data.expense.id}`, {
    method: 'DELETE',
    token: tokenA,
  });
  assert.equal(delExp.status, 200);

  // Toggle packing item
  const firstPackId = genRes.data.packingItems[0].id;
  const packPatch = await request(`/packing/${firstPackId}`, {
    method: 'PATCH',
    token: tokenA,
    body: { checked: true },
  });
  assert.equal(packPatch.status, 200);
  assert.equal(packPatch.data.item.checked, true);

  // User B cannot toggle User A's packing item
  const crossPackPatch = await request(`/packing/${firstPackId}`, {
    method: 'PATCH',
    token: tokenB,
    body: { checked: false },
  });
  assert.equal(crossPackPatch.status, 404);

  // Add and delete custom packing item
  const addPackRes = await request(`/trips/${customId}/packing`, {
    method: 'POST',
    token: tokenA,
    body: { category: 'Health', label: 'Motion sickness tablets' },
  });
  assert.equal(addPackRes.status, 201);
  const delPackRes = await request(`/packing/${addPackRes.data.item.id}`, {
    method: 'DELETE',
    token: tokenA,
  });
  assert.equal(delPackRes.status, 200);

  // Escape pipe characters in Markdown export
  const pipeExp = await request(`/trips/${tripId}/expenses`, {
    method: 'POST',
    token: tokenA,
    body: { title: 'Ferry | Boat Ticket', category: 'transport', amount: 250, spent_on: '2026-08-15' },
  });
  assert.equal(pipeExp.status, 201);

  // Export Markdown & JSON (plus invalid format rejection)
  const badExport = await request(`/trips/${tripId}/export?format=csv`, { token: tokenA });
  assert.equal(badExport.status, 400);

  const mdRes = await request(`/trips/${tripId}/export?format=md`, { token: tokenA });
  assert.equal(mdRes.status, 200);
  assert.match(mdRes.data, /# Vizag & Araku Valley College Escape/);
  assert.match(mdRes.data, /Ferry \\\| Boat Ticket/);

  const jsonRes = await request(`/trips/${tripId}/export?format=json`, { token: tokenA });
  assert.equal(jsonRes.status, 200);
  assert.equal(jsonRes.data.generator, 'TravelMate AI');
  assert.equal(jsonRes.data.itinerary_days.length, 3);

  // Edit trip metadata
  const patchTrip = await request(`/trips/${customId}`, {
    method: 'PATCH',
    token: tokenA,
    body: { title: 'Coorg Coffee & Mist Retreat', travelers: 4 },
  });
  assert.equal(patchTrip.status, 200);
  assert.equal(patchTrip.data.trip.travelers, 4);

  // Delete trip
  const delTrip = await request(`/trips/${customId}`, { method: 'DELETE', token: tokenA });
  assert.equal(delTrip.status, 200);
  const listAfter = await request('/trips', { token: tokenA });
  assert.equal(listAfter.data.trips.length, 1);
});
