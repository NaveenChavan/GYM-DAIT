# 04 — Step-by-Step Implementation Roadmap (AI-Agent Execution Guide)

> **Document Purpose:** Atomic, sequential build instructions engineered specifically for mid-tier AI coding agents (OpenCode with DeepSeek V4 Flash / Nemotron 3 Ultra). Execute **strictly one task at a time**, run the verification command after every task, and NEVER jump ahead.

---

## 0. Operating Protocol for OpenCode / AI Coding Agents

1. Give the AI agent **ONLY the current Task ID** plus the relevant sections of `03_SYSTEM_ARCHITECTURE.md` and `05_COACHING_AND_ENGINEERING_RULES.md`.
2. Never ask the agent to "build the whole backend" or "build the whole frontend" in one shot.
3. After each task, run the listed **Verification Check**. Do not proceed until `npm run typecheck` returns 0 errors and unit/manual checks pass.

---

## Phase 0 — Monorepo & Cloudflare Bootstrap

### Task 0.1: Initialize npm Workspaces & TypeScript Config
* **Files:** `package.json`, `tsconfig.base.json`, `packages/shared/package.json`, `apps/api/package.json`, `apps/web/package.json`, `apps/web/tailwind.config.js`, `apps/web/postcss.config.js`
* **Steps:**
  1. Set up root workspace pointing to `packages/shared`, `apps/api`, `apps/web`.
  2. Enable `"strict": true`, `"noUncheckedIndexedAccess": true` in `tsconfig.base.json`.
  3. Install exact pinned packages listed in `02_TECH_STACK.md` (**React 18.3 + Tailwind v3.4**, zero unlisted libraries).
* **Verification:** `npm install` succeeds with zero peer-dependency errors; `npm run typecheck` passes across all 3 workspaces.

### Task 0.2: Configure Wrangler, D1 & Drizzle ORM
* **Files:** `apps/api/wrangler.toml`, `apps/api/drizzle.config.ts`, `apps/api/src/db/schema.ts`, `apps/api/src/db/client.ts`
* **Steps:**
  1. Translate all 9 tables from `03_SYSTEM_ARCHITECTURE.md` into Drizzle SQLite schema (`sqliteTable`).
  2. Run `npx drizzle-kit generate` to create the initial SQL migration.
  3. Apply locally via `npx wrangler d1 migrations apply coachos_db --local`.
* **Verification:** Local SQLite D1 database contains all 9 tables with zero migration errors.

---

## Phase 1 — Deterministic Coaching Core (`packages/shared`)

*Build and unit-test ALL fitness, nutrition, and safety logic BEFORE writing any API route or React page.*

### Task 1.1: Shared Zod Schemas & JSON Contracts
* **Files:** `packages/shared/src/schemas/*.ts`, `packages/shared/src/index.ts`
* **Steps:** Define strict Zod schemas matching Section 4 of `03_SYSTEM_ARCHITECTURE.md` (`RegisterInput`, `LoginInput`, `ChangePasswordInput`, `OnboardingInput`, `WorkoutPlanSchema`, `DietPlanSchema`, `SyncBatchInput`, `CoachPlanUpdateInput`).
* **Verification:** `npm run typecheck` passes; all schemas export inferred TypeScript types from `packages/shared/src/index.ts`.

### Task 1.2: Curated Seed Catalogs (80 Exercises + 35 Indian Foods)
* **Files:** `packages/shared/src/data/exercises.seed.ts`, `packages/shared/src/data/indianFoods.seed.ts`
* **Steps:**
  1. Populate **80 core exercises** (`id`, `name`, `tier` 1/2/3, `primaryMuscle`, `secondaryMuscles[]`, `equipment[]`, `contraindicatedInjuries[]`, `shortCue`, `mediaUrl: null`).
  2. Populate **35 verified Indian food items** (`id`, `name`, `servingLabel`, `kcal`, `proteinG`, `carbsG`, `fatsG`, `fiberG`, `dietTypes[]`, `kitchenTags[]`, `glycemicIndex`, `budgetTier`). Cover Indian staples: rolled oats, milk, paneer, curd, whole eggs, egg whites, chicken breast, soya chunks, moong/toor dal, chana, rajma, wheat roti, rice, peanut butter, banana, whey protein, ghee, roasted peanuts, sprouts, poha, idli, multigrain bread.
* **Verification:** Vitest suite confirms 80 unique exercise IDs, equipment coverage across all major muscle groups, and 35 valid food items.

### Task 1.3: Safety Gate & Macro Calculation Engine
* **Files:** `packages/shared/src/engine/safetyGate.ts`, `packages/shared/src/engine/macroEngine.ts`
* **Steps:**
  1. Implement Mifflin-St Jeor BMR + exact **BMI > 30 Adjusted Body Weight formula** + activity multiplier.
  2. Implement **Medical Safety Gate** + **Non-Stacking PCOS + Hypothyroid Rules** (strictest deficit cap = `300 kcal`, max volume cut = `20%`).
  3. Implement hard calorie floors (`1200 kcal` female, `1500 kcal` male), fat bounds (`45g–80g`), and **hard carbs floor (`80g/day`, never negative)**.
* **Verification:** Vitest suite covering 10 profiles (including **Female BMI 34 + PCOS + Hypothyroid combined**, Petite Female 48kg Fat Loss, Male Powerlifter, Pregnant Red-Flag). Confirm carbs are never below 80g and calorie floors never breached.

### Task 1.4: Split Selection, Method Gating & Exercise Builder Engine
* **Files:** `packages/shared/src/engine/splitEngine.ts`
* **Steps:**
  1. Implement Split Matrix (`daysPerWeek` × `experienceLevel` × `goal`) outputting valid `WorkoutPlanJSON`.
  2. Enforce hard **4–6 exercises/day cap**, experience-based method permission gates, injury substitutions, and non-stacking PCOS/Hypothyroid volume/RPE caps.
* **Verification:** Vitest assertions proving: (a) Beginners NEVER get Drop Sets/RPT/Giant Sets, (b) Lower-back injury NEVER gets conventional barbell deadlifts, (c) PCOS + Hypothyroid combined cuts volume by max 15–20% (not 30%) and blocks Giant Sets/Drop Sets, (d) Output passes `WorkoutPlanSchema.parse()`.

### Task 1.5: Auto-Progression, Deload, Offline Diet Nudge & Diet Fallback
* **Files:** `packages/shared/src/engine/progression.ts`, `packages/shared/src/engine/dietNudge.ts`, `packages/shared/src/engine/dietFallback.ts`
* **Steps:**
  1. Implement Double Progression, RPT Top-Set progression, SBD fractional increments (`+0.5 / +1.25 / +2.5 kg`), and **Auto-Deload trigger** (excluding `is_low_energy_mode = 1` sessions from stall math).
  2. Implement `dietFallback.ts` outputting valid `DietPlanJSON` within ±8% of calorie/protein targets for every `(dietType × kitchenSetup × lowGiMode)` combination.
  3. Implement `dietNudge.ts` returning humane 1-line adjustments for unplanned Indian meals.
* **Verification:** Vitest tests pass for all 18 diet combinations, fractional increments, deload triggers, and Low-Energy day exclusion.

---

## Phase 2 — Cloudflare Workers API (`apps/api`)

### Task 2.1: Auth Service, PBKDF2 Crypto & Middleware
* **Files:** `apps/api/src/services/crypto.ts`, `apps/api/src/middleware/auth.ts`, `apps/api/src/routes/auth.routes.ts`
* **Steps:** Implement Web Crypto `PBKDF2-SHA256` (100k iterations, random 16-byte salt), `jose` JWT (7-day expiry), `/register` (setting `tier = 'coach_free'` + `COACH-XXXXX` when `role === 'coach'`), `/login`, `/me`, and `PUT /api/auth/change-password`.
* **Verification:** `curl` tests against `wrangler dev`: register client (`tier: free`), register coach (`tier: coach_free`, has `coachCode`), change password, verify invalid token returns `401`.

### Task 2.2: AI Assembler Service + Onboarding & Plan Routes
* **Files:** `apps/api/src/services/aiAssembler.ts`, `apps/api/src/routes/profile.routes.ts`, `apps/api/src/routes/plan.routes.ts`
* **Steps:**
  1. Build `aiAssembler.ts` with 12-second timeout, strict JSON + Zod + `foodId` whitelist + ±10% macro check, and silent fallback to `dietFallback.ts`.
  2. Build `POST /api/profile/onboarding`, `GET /api/plans/active`, and `POST /api/plans/check-progression` accessible by **both** `client` and `coach` roles.
* **Verification:** `curl` test onboarding for both a client and a coach (Personal Mode), AND test with `AI_API_KEY="invalid"` — fallback must seamlessly return HTTP 200 with a valid plan.

### Task 2.3: Unified Idempotent Offline Sync & History Routes
* **Files:** `apps/api/src/routes/sync.routes.ts`, `apps/api/src/routes/logs.routes.ts`
* **Steps:**
  1. Build `POST /api/sync/batch`: enforce `client_id = jwtUser.id` server-side, execute ordered D1 `db.batch()` (`workout_sessions` → `workout_set_logs` → `diet_logs` → `body_checkins`) using `ON CONFLICT(id) DO UPDATE`.
  2. Build `GET /api/logs/history?days=30` returning E1RM series, 7-day rolling bodyweight average, and adherence %.
* **Verification:** Submit the exact same batch payload twice (including deterministic session/set/meal IDs + an unplanned extra meal) — confirm HTTP 200 and zero duplicate rows in local D1.

### Task 2.4: Coach Ecosystem Routes, 1-Coach Rule & Compliance Engine
* **Files:** `apps/api/src/services/compliance.ts`, `apps/api/src/middleware/tierGate.ts`, `apps/api/src/routes/coach.routes.ts`
* **Steps:**
  1. Implement `link-request`, `unlink`, `clients`, `requests/:id/respond`, `clients/:clientId`, and `PUT` workout/diet override routes.
  2. Enforce: (a) max 1 `active` coach per client, (b) active-link ownership check on every `/clients/:clientId` read/write, (c) tier client cap (`5` / `30`) when `BETA_FREE_UNLOCK="false"`.
  3. Implement compliance engine with **48-hour `new` grace status** + Green/Yellow/Red calculation across all log tables.
* **Verification:** Test: (a) unauthorized coach gets `403`, (b) Day-1 linked client shows `new` (not `red`), (c) client with active Coach A cannot link Coach B until unlinked, (d) coach plan edit increments `version` and sets `coach_approved`.

---

## Phase 3 — Offline-First Client PWA (`apps/web`)

### Task 3.1: App Shell, PWA Manifest, Dexie DB & Logout Wipe
* **Files:** `apps/web/vite.config.ts`, `apps/web/src/db/localDb.ts`, `apps/web/src/store/useAppStore.ts`, `apps/web/src/lib/apiClient.ts`
* **Steps:** Configure `vite-plugin-pwa`, dark-mode Tailwind shell, bottom nav (`Today`, `Workout`, `Diet`, `Progress`), Coach-to-Personal mode switcher (visible only if `role === 'coach'`), Dexie tables, background sync queue, and `wipeAllTables()` invoked strictly inside `logout()`.
* **Verification:** Build app → DevTools Offline → reload page → app shell loads cleanly. Test logout → confirm IndexedDB tables are 100% empty.

### Task 3.2: Auth & 6-Step Branching Onboarding UI
* **Files:** `apps/web/src/pages/AuthPage.tsx`, `apps/web/src/pages/OnboardingPage.tsx`
* **Steps:** Build 6-step mobile wizard with conditional medical disclaimer, conditional SBD input step, and instant plan reveal screen.
* **Verification:** Complete onboarding as (1) Solo Male Powerlifter and (2) Solo Female with PCOS + Hypothyroid + Home Food; verify plans render immediately.

### Task 3.3: Dual Workout Logger (Simple + Pro Fractional + Cycle/Recovery Toggle)
* **Files:** `apps/web/src/pages/WorkoutLoggerPage.tsx`, `apps/web/src/components/FractionalWeightInput.tsx`, `apps/web/src/components/LowEnergyBanner.tsx`, `apps/web/src/components/MethodBadge.tsx`
* **Steps:**
  1. Build day switcher + gender-appropriate Recovery toggle (`Cycle / Low Energy Mode` vs `Low Energy / Recovery Day`, scaling displayed weight targets `-12%` and RPE `-1.5`).
  2. Build Simple Mode (`Mark Done` card) and Pro Fractional Mode (`+0.25 / +1.25 / +2.5 kg` buttons, `h-11` min tap height, ghost last-session weights, RPE picker, manual rest countdown).
  3. Save using deterministic session/set IDs into Dexie + `syncQueue`.
* **Verification:** Go Offline → log 5 exercises with `71.25 kg` fractional weight → refresh page → data persists → go Online → verify clean sync in D1 with zero duplicates.

### Task 3.4: Diet Lite Tracker, Offline Unplanned Meal & SVG Progress Charts
* **Files:** `apps/web/src/pages/DietTrackerPage.tsx`, `apps/web/src/components/UnplannedMealModal.tsx`, `apps/web/src/components/SimpleLineChart.tsx`, `apps/web/src/pages/ProgressPage.tsx`
* **Steps:**
  1. Build Calorie & Protein progress bars + meal cards (`Eaten / Swapped / Skipped`) using deterministic `${clientId}_${logDate}_${mealSlot}` IDs.
  2. Build `+ Log Unplanned Meal` modal running `dietNudge.ts` locally offline and queuing sync.
  3. Build zero-dependency `<SimpleLineChart />` and `ProgressPage` (bodyweight 7-day rolling trend, SBD/compound E1RM trend, Auto-Deload banner).
* **Verification:** Go Offline → tick 2 meals + log unplanned Biryani → confirm instant 1-line Smart Nudge and updated bar → reconnect → confirm D1 sync.

---

## Phase 4 — Coach Dashboard UI (`apps/web`)

### Task 4.1: Coach Compliance Dashboard & Request Queue
* **Files:** `apps/web/src/pages/CoachDashboardPage.tsx`, `apps/web/src/components/ComplianceBadge.tsx`
* **Steps:** Build Coach ID copy card, Pending Requests (Accept / Reject), filterable Traffic-Light list (`New / Green / Yellow / Red`), and 1-tap `WhatsApp` follow-up deep-link.
* **Verification:** Link test client via Coach ID → accept → verify client shows `"Coached by [Coach Name]"` banner and status starts as `New`.

### Task 4.2: 60-Second Client Inspector & Plan Editor
* **Files:** `apps/web/src/pages/CoachClientDetailPage.tsx`, `apps/web/src/components/PlanEditorDrawer.tsx`
* **Steps:** Display client health badges, logs, SVG charts, fast edit drawer (swap exercises, God-Mode method override, edit sets/reps/meals), **Approve & Push Plan**, and **Unlink Client** button.
* **Verification:** Edit Day 1 exercise & Approve → reload client app → new version loads without erasing historical logs.

---

## Phase 5 — QA Hardening & Production Deployment

### Task 5.1: End-to-End Verification & Cloudflare Deploy
* **Steps:**
  1. Run `vitest` across `packages/shared` (100% pass) and `npm run typecheck` (0 errors).
  2. Create production D1 DB (`wrangler d1 create coachos_db`), apply migrations (`--remote`), set `JWT_SECRET`, `AI_API_KEY`, and production `CORS_ORIGIN`.
  3. Deploy `apps/api` via `wrangler deploy`.
  4. Deploy `apps/web` to Cloudflare Pages with `VITE_API_BASE_URL` pointing to production Worker.
  5. Install PWA on real Android + iOS phones and verify airplane-mode workout + diet logging.