# 03 — System Architecture, D1 Schema, JSON Contracts & API Specs

> **Document Purpose:** Exact folder structure, system data-flow, complete Cloudflare D1 SQLite schema, **concrete JSON contracts for `plan_json` and `meals_json`**, REST API specifications, and idempotent offline sync protocol. Follow exact table, column, JSON key, and endpoint names.

---

## 1. High-Level System Architecture

~~~text
+-------------------------------------------------------------------+
|                   CLIENT DEVICE (Mobile / Desktop)                |
|  React 18 + Tailwind v3 Offline-First PWA (Cloudflare Pages)      |
|  +---------------------------+    +----------------------------+  |
|  | UI Layer (Solo & Coach)   |    | Shared Coaching Engine     |  |
|  | - 6-Step Onboarding       |<-->| (@coachos/shared)          |  |
|  | - Dual Workout Logger     |    | - TDEE/Macro Calculator    |  |
|  | - Diet Lite + Smart Nudge |    | - Diet Nudge (Offline)     |  |
|  | - Coach Compliance Board  |    | - Zod Schema Validators    |  |
|  +------------+--------------+    +----------------------------+  |
|               | Optimistic Write (<50ms)                          |
|               v                                                   |
|  +---------------------------+                                    |
|  | Dexie.js (IndexedDB)      |  (Wiped completely on Logout!)     |
|  | - activePlan cache        |                                    |
|  | - workout/diet/checkins   |                                    |
|  | - syncQueue (idempotent)  |                                    |
|  +------------+--------------+                                    |
+---------------|---------------------------------------------------+
                | HTTPS JSON (Unified POST /api/sync/batch)
                v
+-------------------------------------------------------------------+
|               CLOUDFLARE WORKERS API (Hono + Drizzle)             |
|  +------------------+  +-------------------+  +----------------+  |
|  | Auth Middleware  |->| Core REST Routes  |->| Plan Generator |  |
|  | (JWT + RoleGate) |  | /profile /plans   |  | 1. Math Engine |  |
|  +------------------+  | /sync /coach      |  | 2. Split Rules |  |
|                        +---------+---------+  | 3. Med Filters |  |
|                                  |            | 4. AI Wrapper  |  |
|                                  v            +-------+--------+  |
|                        +-------------------+          | Optional  |
|                        | Cloudflare D1     |          | Constrain |
|                        | (SQLite Primary)  |          v           |
|                        +-------------------+  +----------------+  |
|                                               | DeepSeek /     |  |
|                        +-------------------+  | Nemotron API   |  |
|                        | Cloudflare R2     |  | (Fallback Safe)|  |
|                        | (V2 Media Stub)   |  +----------------+  |
|                        +-------------------+                      |
+-------------------------------------------------------------------+
~~~

---

## 2. Monorepo Folder Structure (Strict Layout)

~~~text
coachos/
├── package.json                      # Root npm workspaces
├── tsconfig.base.json
├── packages/
│   └── shared/
│       ├── package.json
│       └── src/
│           ├── index.ts
│           ├── schemas/              # Zod schemas shared by web & api
│           │   ├── auth.schema.ts
│           │   ├── onboarding.schema.ts
│           │   ├── workout.schema.ts
│           │   ├── diet.schema.ts
│           │   └── coach.schema.ts
│           ├── engine/               # 100% Pure TypeScript Deterministic Core
│           │   ├── macroEngine.ts    # BMR, Adjusted Weight, TDEE, Floors, PCOS/Thyroid
│           │   ├── safetyGate.ts     # Medical red-flags & injury substitutions
│           │   ├── splitEngine.ts    # Split matrix, 4-6 exercise cap, method gates
│           │   ├── progression.ts    # Double progression, RPT, SBD fractional, Auto-Deload
│           │   ├── dietNudge.ts      # Offline-capable unplanned meal 1-line smart nudge
│           │   └── dietFallback.ts   # Deterministic Indian meal assembler (if AI fails)
│           └── data/
│               ├── exercises.seed.ts # 80 curated exercises (tier, muscle, injury flags)
│               └── indianFoods.seed.ts # 35 verified Indian food blocks (kitchen tags, GI)
├── apps/
│   ├── api/
│   │   ├── wrangler.toml
│   │   ├── drizzle.config.ts
│   │   ├── drizzle/                  # Auto-generated SQL migrations
│   │   └── src/
│   │       ├── index.ts              # Hono app entry + CORS + global error handler
│   │       ├── db/
│   │       │   ├── schema.ts         # Drizzle D1 table definitions
│   │       │   └── client.ts
│   │       ├── middleware/
│   │       │   ├── auth.ts           # JWT verification + ctx user attach
│   │       │   └── tierGate.ts       # Enforces free/pro/coach client limits
│   │       ├── services/
│   │       │   ├── crypto.ts         # Web Crypto PBKDF2 hashing + jose JWT sign/verify
│   │       │   ├── aiAssembler.ts    # Constrained LLM call + Zod parse + fallback
│   │       │   └── compliance.ts     # Computes New/Green/Yellow/Red coach statuses
│   │       └── routes/
│   │           ├── auth.routes.ts
│   │           ├── profile.routes.ts
│   │           ├── plan.routes.ts
│   │           ├── logs.routes.ts
│   │           ├── sync.routes.ts
│   │           └── coach.routes.ts
│   └── web/
│       ├── index.html
│       ├── tailwind.config.js
│       ├── postcss.config.js
│       ├── vite.config.ts            # Includes vite-plugin-pwa manifest & Workbox
│       └── src/
│           ├── main.tsx
│           ├── App.tsx
│           ├── db/
│           │   └── localDb.ts        # Dexie.js IndexedDB tables + sync worker + wipeOnLogout()
│           ├── store/
│           │   └── useAppStore.ts    # Zustand auth, online status, active day, mode switcher
│           ├── lib/
│           │   └── apiClient.ts      # Fetch wrapper with JWT + offline fallback
│           ├── pages/
│           │   ├── AuthPage.tsx
│           │   ├── OnboardingPage.tsx
│           │   ├── DashboardPage.tsx # Today's Workout + Diet Lite overview
│           │   ├── WorkoutLoggerPage.tsx
│           │   ├── DietTrackerPage.tsx
│           │   ├── ProgressPage.tsx
│           │   ├── CoachDashboardPage.tsx
│           │   └── CoachClientDetailPage.tsx
│           └── components/
│               ├── MethodBadge.tsx
│               ├── FractionalWeightInput.tsx
│               ├── LowEnergyBanner.tsx
│               ├── UnplannedMealModal.tsx
│               ├── ComplianceBadge.tsx
│               ├── PlanEditorDrawer.tsx
│               └── SimpleLineChart.tsx # Zero-dependency responsive SVG chart
~~~

---

## 3. Complete Cloudflare D1 SQLite Schema

**CRITICAL IDEMPOTENCY DESIGN:** To prevent SQLite `UNIQUE` constraint collisions during offline sync across sessions or devices, primary keys use **deterministic composite IDs** for naturally unique rows:
* `workout_sessions.id` = `${clientId}_${logDate}_d${dayIndex}`
* `workout_set_logs.id` = `${sessionId}_${exerciseId}_s${setNumber}`
* `diet_logs.id` (planned slots `meal_1`..`meal_4`) = `${clientId}_${logDate}_${mealSlot}`
* `diet_logs.id` (unplanned `extra`) = `${clientId}_${logDate}_extra_${crypto.randomUUID()}`
* `body_checkins.id` = `${clientId}_${logDate}`

~~~sql
-- 1. USERS (Solo Trainees & Coaches)
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,            -- format: "pbkdf2:100000:salt_hex:hash_hex"
  phone_whatsapp TEXT,                    -- Optional 10-digit Indian mobile for coach deep-link
  role TEXT NOT NULL CHECK(role IN ('client', 'coach')),
  coach_code TEXT UNIQUE,                 -- Non-null only for coaches, e.g. 'COACH-NV482'
  tier TEXT NOT NULL DEFAULT 'free' CHECK(tier IN ('free', 'pro_solo', 'coach_free', 'coach_pro', 'coach_studio')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_users_coach_code ON users(coach_code);

-- 2. COACH-CLIENT ECOSYSTEM MAPPING (Enforce max 1 'active' coach per client in API)
CREATE TABLE coach_clients (
  id TEXT PRIMARY KEY,
  coach_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'active', 'rejected', 'removed')),
  requested_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(coach_id, client_id)
);
CREATE INDEX idx_coach_clients_coach ON coach_clients(coach_id, status);
CREATE INDEX idx_coach_clients_client ON coach_clients(client_id, status);

-- 3. USER ONBOARDING PROFILE, HEALTH FLAGS & MACRO TARGETS (Accessible by BOTH client & coach for personal training)
CREATE TABLE client_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  gender TEXT NOT NULL CHECK(gender IN ('male', 'female', 'other')),
  age INTEGER NOT NULL CHECK(age BETWEEN 14 AND 85),
  height_cm REAL NOT NULL,
  weight_kg REAL NOT NULL,
  goal TEXT NOT NULL CHECK(goal IN ('fat_loss', 'hypertrophy', 'recomp', 'powerlifting_sbd', 'general_strength')),
  experience_level TEXT NOT NULL CHECK(experience_level IN ('beginner', 'intermediate', 'advanced')),
  days_per_week INTEGER NOT NULL CHECK(days_per_week BETWEEN 3 AND 6),
  session_minutes INTEGER NOT NULL CHECK(session_minutes IN (40, 60, 80)),
  equipment TEXT NOT NULL CHECK(equipment IN ('full_commercial_gym', 'basic_free_weights', 'home_dumbbells')),
  tracking_mode TEXT NOT NULL DEFAULT 'simple' CHECK(tracking_mode IN ('simple', 'pro_fractional')),
  priority_muscles_json TEXT NOT NULL DEFAULT '[]',
  health_conditions_json TEXT NOT NULL DEFAULT '[]',
  injury_flags_json TEXT NOT NULL DEFAULT '[]',
  medical_disclaimer_accepted INTEGER NOT NULL DEFAULT 0,
  medical_safety_mode TEXT NOT NULL DEFAULT 'standard' CHECK(medical_safety_mode IN ('standard', 'modified_recovery', 'restricted_general')),
  diet_type TEXT NOT NULL CHECK(diet_type IN ('veg', 'eggetarian', 'non_veg')),
  kitchen_setup TEXT NOT NULL CHECK(kitchen_setup IN ('home_food', 'bachelor_no_fridge', 'hostel_mess')),
  meals_per_day INTEGER NOT NULL DEFAULT 4 CHECK(meals_per_day IN (3, 4)),
  budget_tier TEXT NOT NULL DEFAULT 'moderate' CHECK(budget_tier IN ('budget', 'moderate', 'flexible')),
  bmr_kcal INTEGER NOT NULL,
  tdee_kcal INTEGER NOT NULL,
  target_calories INTEGER NOT NULL,
  target_protein_g INTEGER NOT NULL,
  target_carbs_g INTEGER NOT NULL,
  target_fats_g INTEGER NOT NULL,
  target_fiber_g INTEGER NOT NULL DEFAULT 28,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 4. WORKOUT PLANS (Versioned, Supports Coach Edits & Approvals)
CREATE TABLE workout_plans (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by TEXT NOT NULL REFERENCES users(id),
  version INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  approval_status TEXT NOT NULL DEFAULT 'auto_active' CHECK(approval_status IN ('auto_active', 'draft_pending_coach', 'coach_approved')),
  split_name TEXT NOT NULL,
  current_week INTEGER NOT NULL DEFAULT 1,
  is_deload_week INTEGER NOT NULL DEFAULT 0,
  plan_json TEXT NOT NULL,                 -- Must strictly match WorkoutPlanJSON contract below
  coaching_notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_workout_plans_active ON workout_plans(client_id, is_active);

-- 5. WORKOUT SESSIONS (Deterministic ID: "${clientId}_${logDate}_d${dayIndex}")
CREATE TABLE workout_sessions (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id TEXT REFERENCES workout_plans(id),
  log_date TEXT NOT NULL,                  -- 'YYYY-MM-DD'
  day_index INTEGER NOT NULL,              -- 1..6
  is_low_energy_mode INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK(status IN ('in_progress', 'completed', 'skipped')),
  duration_minutes INTEGER,
  session_notes TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_workout_sessions_client_date ON workout_sessions(client_id, log_date DESC);

-- 6. WORKOUT SET LOGS (Deterministic ID: "${sessionId}_${exerciseId}_s${setNumber}")
CREATE TABLE workout_set_logs (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exercise_id TEXT NOT NULL,
  method_used TEXT NOT NULL DEFAULT 'straight',
  set_number INTEGER NOT NULL,
  weight_kg REAL,                          -- Exact float supporting 0.25 kg fractional plates
  reps INTEGER,
  rpe REAL CHECK(rpe IS NULL OR (rpe >= 5.0 AND rpe <= 10.0)),
  estimated_1rm REAL,
  is_completed INTEGER NOT NULL DEFAULT 1,
  logged_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_set_logs_client_exercise ON workout_set_logs(client_id, exercise_id, logged_at DESC);

-- 7. DIET LITE PLANS
CREATE TABLE diet_plans (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by TEXT NOT NULL REFERENCES users(id),
  is_active INTEGER NOT NULL DEFAULT 1,
  approval_status TEXT NOT NULL DEFAULT 'auto_active' CHECK(approval_status IN ('auto_active', 'draft_pending_coach', 'coach_approved')),
  meals_json TEXT NOT NULL,                -- Must strictly match DietPlanJSON contract below
  low_gi_mode INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_diet_plans_active ON diet_plans(client_id, is_active);

-- 8. DAILY DIET LITE LOGS (Planned slots use deterministic ID; 'extra' uses UUID suffix)
CREATE TABLE diet_logs (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date TEXT NOT NULL,                  -- 'YYYY-MM-DD'
  meal_slot TEXT NOT NULL,                 -- 'meal_1'..'meal_4' or 'unplanned'
  status TEXT NOT NULL CHECK(status IN ('eaten', 'swapped', 'skipped', 'extra')),
  selected_label TEXT NOT NULL,
  calories_kcal INTEGER NOT NULL,
  protein_g INTEGER NOT NULL,
  carbs_g INTEGER NOT NULL DEFAULT 0,
  fats_g INTEGER NOT NULL DEFAULT 0,
  nudge_message TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_diet_logs_client_date ON diet_logs(client_id, log_date DESC);

-- 9. BODYWEIGHT & PROGRESS CHECK-INS (Deterministic ID: "${clientId}_${logDate}")
CREATE TABLE body_checkins (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date TEXT NOT NULL,                  -- 'YYYY-MM-DD'
  weight_kg REAL NOT NULL,
  waist_cm REAL,
  energy_score INTEGER CHECK(energy_score BETWEEN 1 AND 5),
  sleep_hours REAL,
  notes TEXT
);
CREATE INDEX idx_body_checkins_client_date ON body_checkins(client_id, log_date DESC);
~~~

---

## 4. Concrete JSON Contracts (Exact Field Names for Frontend & Backend)

AI coding agents MUST use these exact shapes inside `packages/shared/src/schemas/` so `apps/api` and `apps/web` never drift:

### 4.1 `WorkoutPlanJSON` (`workout_plans.plan_json`)
~~~json
{
  "splitName": "Upper / Lower (4-Day Hypertrophy)",
  "safetyBanner": "Recovery-buffered plan (PCOS modifier active: RPE capped at 8.0).",
  "days": [
    {
      "dayIndex": 1,
      "dayTitle": "Upper Body A (Strength Focus)",
      "estimatedMinutes": 55,
      "exercises": [
        {
          "order": 1,
          "exerciseId": "barbell_bench_press",
          "name": "Barbell Bench Press",
          "tier": 1,
          "method": "top_backoff",
          "supersetGroup": null,
          "sets": 3,
          "repRange": "5-8",
          "targetRpe": 8.0,
          "restSeconds": 150,
          "progressionHint": "Top set 1x5 @ RPE 8, then 2x8 @ -15% weight.",
          "shortCue": "Retract shoulder blades, touch lower chest, drive feet."
        }
      ]
    }
  ]
}
~~~
*(Allowed `method` values: `"straight"`, `"top_backoff"`, `"rpt"`, `"superset"`, `"diamond_pyramid"`, `"drop_set"`, `"myo_reps"`, `"giant_set"`.)*

### 4.2 `DietPlanJSON` (`diet_plans.meals_json`)
~~~json
{
  "dailyTarget": {
    "calories": 2150,
    "proteinG": 135,
    "carbsG": 240,
    "fatsG": 65,
    "fiberG": 30
  },
  "lowGiMode": false,
  "coachingSummary": "High-protein bachelor-friendly blueprint with zero fridge dependency.",
  "meals": [
    {
      "mealSlot": "meal_1",
      "slotLabel": "Breakfast",
      "primary": {
        "label": "Oats + Milk + Peanut Butter + Banana",
        "items": [
          { "foodId": "rolled_oats", "gramsOrUnits": "80g" },
          { "foodId": "toned_milk", "gramsOrUnits": "300ml" },
          { "foodId": "peanut_butter", "gramsOrUnits": "1 tbsp" },
          { "foodId": "banana", "gramsOrUnits": "1 medium" }
        ],
        "calories": 620,
        "proteinG": 24,
        "carbsG": 88,
        "fatsG": 18
      },
      "swaps": [
        {
          "label": "4 Boiled Eggs + 2 Multigrain Toast + Banana",
          "items": [
            { "foodId": "whole_egg", "gramsOrUnits": "4 eggs" },
            { "foodId": "wheat_roti", "gramsOrUnits": "2 rotis" }
          ],
          "calories": 590,
          "proteinG": 30,
          "carbsG": 62,
          "fatsG": 22
        },
        {
          "label": "Soya Chunks Bhurji + 2 Rotis + Curd",
          "items": [
            { "foodId": "soya_chunks", "gramsOrUnits": "50g dry" },
            { "foodId": "wheat_roti", "gramsOrUnits": "2 rotis" }
          ],
          "calories": 580,
          "proteinG": 32,
          "carbsG": 78,
          "fatsG": 10
        }
      ]
    }
  ]
}
~~~

---

## 5. REST API Contract

All protected endpoints require `Authorization: Bearer <jwt>`. Response envelope:
* Success: `{ "ok": true, "data": ... }`
* Error: `{ "ok": false, "error": { "code": "ERROR_CODE", "message": "Human readable message" } }`

### 5.1 Auth Routes (`/api/auth`)
| Method | Endpoint | Access | Behavior |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | `{ name, email, password, role, phoneWhatsapp? }` → Creates user; if `role === 'coach'`, sets `tier = 'coach_free'` and generates unique `COACH-XXXXX`; if `role === 'client'`, sets `tier = 'free'`. Returns `{ token, user }`. |
| `POST` | `/api/auth/login` | Public | `{ email, password }` → Verifies PBKDF2 hash, returns `{ token, user }`. |
| `GET` | `/api/auth/me` | Auth | Returns current user, active coach link (if any), personal profile existence flag, and tier limits. |
| `PUT` | `/api/auth/change-password` | Auth | `{ currentPassword, newPassword }` → Verifies old password, updates PBKDF2 hash. |

### 5.2 Personal Onboarding, Plans & Logging (`/api/profile`, `/api/plans`, `/api/sync`, `/api/logs`)
*(Access = **Any Authenticated User** — BOTH `client` and `coach` in Personal Mode can use these routes. Server ALWAYS binds `client_id = jwtUser.id`.)*

| Method | Endpoint | Access | Behavior |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/profile/onboarding` | Auth | Validates 6-step quiz → runs deterministic engines → calls `aiAssembler` (with fallback) → saves `client_profiles`, `workout_plans`, `diet_plans` in one D1 `db.batch()`. Sets `approval_status = 'draft_pending_coach'` if user has an `active` coach, else `'auto_active'`. |
| `GET` | `/api/plans/active` | Auth | Returns active `workout_plan`, `diet_plan`, `client_profile`, active coach banner info, and last-session ghost weights per exercise. |
| `POST` | `/api/plans/check-progression` | Auth | Evaluates trailing 14 days of `workout_set_logs` → returns next-week targets + `shouldDeload: boolean` + explanation. |
| `POST` | `/api/sync/batch` | Auth | **Unified Offline Sync Endpoint.** Accepts `{ sessions[], setLogs[], dietLogs[], checkins[] }`. Server overrides `client_id = jwtUser.id` on every item and executes one ordered D1 `db.batch()` (`sessions` → `setLogs` → `dietLogs` → `checkins`) using `ON CONFLICT(id) DO UPDATE`. Returns `{ syncedIds[], serverTimestamp }`. |
| `GET` | `/api/logs/history?days=30` | Auth | Returns workout sessions, E1RM progression per primary lift, bodyweight 7-day rolling averages, and 7-day workout/diet adherence %. |

### 5.3 Coach Ecosystem Routes (`/api/coach`)
| Method | Endpoint | Access | Behavior |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/coach/link-request` | Auth | `{ coachCode }` → Verifies requester does NOT already have an `active` coach → looks up coach → inserts/updates `coach_clients` with `status = 'pending'`. |
| `POST` | `/api/coach/unlink` | Auth | `{ clientId? }` → Allows a client to unlink their active coach, OR a coach to unlink a specified active client (`status = 'removed'`). |
| `GET` | `/api/coach/clients` | Coach | Returns `pending` requests + `active` clients with computed status (`new` | `green` | `yellow` | `red`), 7-day adherence %, health flag badges, and WhatsApp link. |
| `POST` | `/api/coach/requests/:id/respond` | Coach | `{ action: 'accept' | 'reject' }` → On `accept`, verifies client has no other `active` coach AND enforces coach tier cap (`5` for `coach_free`, `30` for `coach_pro`, unless `BETA_FREE_UNLOCK === 'true'`). |
| `GET` | `/api/coach/clients/:clientId` | Coach* | (*Must verify active link*) Returns client profile, health flags, active workout & diet plans, recent logs, and PR trends. |
| `PUT` | `/api/coach/clients/:clientId/workout-plan` | Coach* | Validates `WorkoutPlanSchema`, saves edited `plan_json`, sets `approval_status = 'coach_approved'`, increments `version`. |
| `PUT` | `/api/coach/clients/:clientId/diet-plan` | Coach* | Validates `DietPlanSchema`, saves edited `meals_json`, sets `approval_status = 'coach_approved'`. |

---

## 6. Offline-First Sync Protocol (Zero Data Loss, Zero Duplicates)

1. **Hydration on Open:** `GET /api/plans/active` writes `activeWorkoutPlan`, `activeDietPlan`, `profile`, and `lastWeightsByExercise` into Dexie.js (`localDb.ts`).
2. **Offline Write:** Every set tick, fractional weight change, Low-Energy toggle, meal checkbox, **and unplanned meal (with locally computed Smart Nudge)** writes IMMEDIATELY to Dexie with its deterministic ID (or UUID suffix for `extra`) AND appends to `syncQueue`.
3. **Background Flush:** `flushSyncQueue()` sends `POST /api/sync/batch` on:
   * `window.addEventListener('online', ...)`
   * Tapping **"Finish Workout"** or **"Sync Now"**
   * Every 30 seconds while online and `syncQueue.count() > 0`
4. **Conflict Resolution:**
   * **Logs:** Deterministic IDs + `ON CONFLICT(id) DO UPDATE` guarantee retries never fail or duplicate rows.
   * **Plans:** **Server always wins.** Next online fetch pulls any higher `version` pushed by a Coach without touching historical logs.
5. **Logout Wipe:** `logout()` MUST execute `await localDb.wipeAllTables()` before clearing the JWT token.

---

## 7. AI Plan Assembler Contract (Strict Containment)

The AI model NEVER computes macros or workouts. Its ONLY job is:
1. Receive pre-computed `dailyTarget`, `lowGiMode`, `kitchenSetup`, `dietType`, and our **exact array of allowed Indian Food IDs** from `indianFoods.seed.ts`.
2. Return strict JSON conforming to `DietPlanJSON` (Section 4.2).
3. **Mandatory Verification & Fallback:** If `fetch()` times out (>12s), fails HTTP, fails `JSON.parse`, fails `DietPlanSchema.safeParse()`, uses an unlisted `foodId`, or deviates by more than ±10% from `dailyTarget.calories` or `dailyTarget.proteinG` → silently discard AI output and return `dietFallback.ts` output. User ALWAYS receives a valid, accurate Indian plan.