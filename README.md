# TravelMate AI — Full-Stack AI Travel Planning & Budget Advisory Platform

TravelMate AI is an end-to-end full-stack travel planning workspace built for solo travelers, college group trips, budget adventurers, and families. Generate structured day-by-day itineraries with Gemini (or deterministic local fallback), regenerate individual days with custom notes, track planned vs actual spending with per-person splits, manage persistent categorized packing checklists, and export trips to Markdown (`.md`) or JSON (`.json`).

---

## Key Features

- **Authentication & User Isolation:** Email/password sign-up, login, logout, and protected API routes backed by **Supabase Auth** and PostgreSQL **Row Level Security (RLS)** (with an automatic salted-`scrypt` + HMAC-signed local fallback store when Supabase env vars are omitted for instant local exploration).
- **Trip Planner Form:** Destination, inclusive start/end dates (`1–21` days), group size (`1–50`), currency (`INR` | `USD`), budget guardrails, travel style (`budget` | `solo` | `college_trip` | `family` | `adventure`), and interests (`food`, `temples`, `beaches`, `hikes`, `nightlife`).
- **Day-by-Day Itinerary Generator:** Morning, Afternoon, and Evening slots per day with title, area/neighborhood, estimated cost, and practical notes. Powered by `@google/genai` server-side structured JSON output validated against **Zod**, plus automatic **deterministic mock fallback** (`ai_source: "mock"`) if `GEMINI_API_KEY` is missing, times out, or fails validation.
- **Per-Day Edit & Regenerate:** Regenerate any single day with an optional `user_note` (e.g. `"swap afternoon beach for less crowded viewpoint"`), or edit any slot directly with auto-recalculated daily costs.
- **Budget Tracker:** Planned vs actual progress bars, per-person group splits, category breakdown (`transport`, `stay`, `food`, `activities`, `misc`), quick add-expense and delete controls.
- **Packing Checklist:** Categorized checklists (`Documents`, `Clothes`, `Electronics`, `Health`) with server persistence, optimistic UI toggling with automatic rollback on error, and custom item add/delete.
- **Saved Trips Dashboard & Export:** Multi-trip dashboard with summary KPIs, instant **Load Sample Trip** (3-day Vizag & Araku Valley student escape), delete confirmation, and `.md` / `.json` export downloads.

---

## Architecture Overview

```text
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql   # Production PostgreSQL schema, indexes, trigger & RLS
├── server/                          # Node.js + Express (strict ESM JS)
│   ├── src/
│   │   ├── config.js                # Runtime env & mode detection (supabase/local, gemini/mock)
│   │   ├── schemas.js               # Zod validation for API inputs & AI JSON outputs
│   │   ├── middleware/              # Bearer JWT auth & centralized error handler
│   │   ├── repositories/            # supabaseStore (PostgreSQL + RLS) & localStore (JSON file)
│   │   ├── services/                # aiService (@google/genai + mock), exportService, sampleTrip
│   │   ├── routes/                  # authRoutes, tripRoutes, packingRoutes
│   │   ├── app.js                   # Express app (Helmet, CORS, rate limit, routes)
│   │   └── index.js                 # HTTP server entrypoint
│   └── tests/api.test.js            # End-to-end API integration & isolation tests
├── client/                          # React 18 + Vite + TypeScript + Tailwind CSS
│   └── src/
│       ├── context/                 # AuthContext & ToastContext
│       ├── lib/                     # api client, Zod schemas, Supabase client, formatters
│       ├── components/              # AppShell, ProtectedRoute, TripForm, BudgetTracker, PackingChecklist, DayModals
│       └── pages/                   # Login, Dashboard, NewTrip, TripWorkspace, EditTrip
└── scripts/dev.mjs                  # Runs API and Vite client concurrently
```

---

## Quick Start (Instant Local Demo Mode)

1. Install dependencies for both apps:
   ```bash
   npm run install:all
   ```
2. Start both the Express API (`http://localhost:4000`) and Vite client (`http://localhost:5173`):
   ```bash
   npm run dev
   ```
3. Open `http://localhost:5173`, create an account, and click **Load Sample Trip** to explore the 3-day **Vizag & Araku Valley College Escape** right away!

---

## Production Setup (Supabase + Gemini AI)

### 1. Apply Database Migration
Run [supabase/migrations/001_initial_schema.sql](supabase/migrations/001_initial_schema.sql) in your Supabase project's **SQL Editor**. This creates:
- `public.trips`
- `public.itinerary_days`
- `public.expenses`
- `public.packing_items`
- Foreign keys, check constraints, indexes, `updated_at` trigger, and strict `auth.uid() = user_id` **Row Level Security** policies on all tables.

### 2. Configure Environment Variables
Copy the example templates:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```
Fill in:
- **`server/.env`**:
  - `SUPABASE_URL`, `SUPABASE_ANON_KEY` (enables Supabase Auth + PostgreSQL RLS)
  - `GEMINI_API_KEY` (enables server-side `@google/genai` structured JSON generation; omit for deterministic mock mode)
  - `CORS_ORIGIN` (your deployed frontend origin)
- **`client/.env`**:
  - `VITE_API_BASE_URL` (e.g. `https://your-api.example.com/api`)
  - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`

> Never expose `GEMINI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` to `client/.env`.

---

## API Reference

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check + active `storage_mode`, `auth_mode`, `ai_mode` |
| `GET` | `/api/config` | Public | Safe runtime feature flags for the frontend |
| `POST` | `/api/auth/signup` | Public | Create account (Supabase or local mode) |
| `POST` | `/api/auth/login` | Public | Sign in and obtain Bearer token |
| `GET` | `/api/auth/me` | Bearer | Current authenticated user profile |
| `GET` | `/api/trips` | Bearer | List user's trips with rolled-up KPIs & summaries |
| `POST` | `/api/trips` | Bearer | Create a new trip (`201`) |
| `POST` | `/api/trips/sample` | Bearer | Load 3-day Vizag & Araku Valley student sample (`201`) |
| `GET` | `/api/trips/:tripId` | Bearer | Full workspace (`trip`, `days`, `expenses`, `packingItems`, `summary`) |
| `PATCH` | `/api/trips/:tripId` | Bearer | Update trip metadata, dates, budget, style, or interests |
| `DELETE` | `/api/trips/:tripId` | Bearer | Delete trip and cascaded children |
| `POST` | `/api/trips/:tripId/generate` | Bearer | Generate full itinerary (Gemini or mock fallback), persist days, starter expenses, and packing list (`201`) |
| `POST` | `/api/trips/:tripId/days/:dayNumber/regenerate` | Bearer | Regenerate a single day with optional `{ user_note }` |
| `PATCH` | `/api/trips/:tripId/days/:dayNumber` | Bearer | Manually edit a day's theme and time slots |
| `POST` | `/api/trips/:tripId/expenses` | Bearer | Add an expense (`201`) |
| `DELETE` | `/api/trips/:tripId/expenses/:expenseId` | Bearer | Delete an expense |
| `POST` | `/api/trips/:tripId/packing` | Bearer | Add a custom packing item (`201`) |
| `PATCH` | `/api/packing/:itemId` | Bearer | Toggle `checked`, rename, or recategorize a packing item |
| `DELETE` | `/api/packing/:itemId` | Bearer | Delete a packing item |
| `GET` | `/api/trips/:tripId/export?format=md\|json` | Bearer | Download trip as Markdown or JSON |

---

## Verification Commands

```bash
npm run test:server   # Runs Express API integration & cross-user isolation tests
npm run typecheck     # TypeScript strict check on client
npm run build         # Production Vite bundle build
```
