# 01 — Product Requirements Document (PRD) & Scope Lock

> **Document Purpose:** Single source of truth for **WHAT** we are building, **WHO** it serves, and **WHAT IS STRICTLY EXCLUDED** in V1. Any AI coding agent reading this file must treat the "Explicitly Out of Scope" list as hard constraints.

---

## 1. Product Vision

Build an **Offline-First Progressive Web App (PWA)** for the Indian fitness market that serves two interconnected audiences on one unified platform:

1. **Solo Trainees (Men & Women):** Gym members who do not have a personal trainer and need a genuinely structured, science-backed workout plan, an Indian-reality meal blueprint, and fast gym-floor logging — including safe, non-medical programming adjustments for **PCOS/PCOD**, **Hypothyroidism**, **joint limitations**, and **powerlifting (SBD) fractional loading**.
2. **Personal Trainers / Coaches (B2B2C Ecosystem):** Fitness coaches who currently manage clients manually via WhatsApp, PDFs, and Excel. They register, receive a unique **Coach ID**, approve incoming client requests, review/override AI-drafted plans in 60 seconds, and monitor daily compliance on a single dashboard.

---

## 2. Critical Self-Critique (Challenging Our Own Decisions)

Before locking V1 requirements, every major product assumption was stress-tested:

| Assumption / Idea | Challenge (What Could Go Wrong?) | Final V1 Decision (Better Approach) |
| :--- | :--- | :--- |
| **"Build separate workout splits for PCOS/PCOD & Thyroid"** | Scientifically false and legally risky. PCOS/Thyroid do not require bizarre exercises; they require fatigue/cortisol management and insulin-friendly nutrition. Making medical claims creates severe liability. | **Modifier Engine + Legal Gate:** Keep proven strength splits, apply deterministic **volume/intensity/HIIT caps + Low-GI Indian meal rules** (non-stacking if both are present), and enforce a mandatory non-medical disclaimer. Hard-block severe medical flags (pregnancy, hyperthyroidism, cardiac issues) from aggressive plans. |
| **"Include Zumba, CrossFit, HIIT, Powerlifting, Hypertrophy all in V1"** | Each discipline needs a completely different UI and database schema (Zumba = long video classes; CrossFit = AMRAP/EMOM timers; Strength = sets/reps/weight). Building all 4 kills launch velocity. | **Lock V1 to Strength, Powerlifting (SBD), Hypertrophy, Fat Loss & Recomp.** All 5 run on one unified `sets × reps × weight + RPE` engine. Defer CrossFit timers to V2; permanently cut Zumba. |
| **"Full calorie tracking with real-time AI diet auto-adjust"** | 90% of Indian users abandon manual gram-by-gram food logging within 4 days. Naive auto-adjust after an unplanned biryani recommends absurd dinners like "14 boiled egg whites." | **Diet Lite System:** Deterministic macro math + structured Indian meal blueprint (with 2 swaps per meal) + **1-tap compliance (`Eaten / Swapped / Skipped`)** + practical **Unplanned Meal Smart Nudge** computed locally offline (1-line guidance, never robotic meal rewrites). |
| **"Bundle 500+ GitHub exercise animations in V1"** | Unverified GitHub repos often contain scraped copyrighted GIFs (DMCA risk). 500 uncurated movements bloat search UX and slow down mobile 4G networks. | **Defer media to V2; build schema ready for R2.** V1 ships with **80 curated core exercises** (clean text cues, primary/secondary muscles, form tips, nullable `media_url` for future Cloudflare R2 WebP/MP4 drop-in). |
| **"Let AI generate the entire workout and diet from a prompt"** | Smaller LLMs hallucinate calorie math, prescribe unsafe heavy drop sets to beginners, and suggest unaffordable Western foods (avocado, salmon). | **Deterministic Core + Constrained AI Wrapper:** 100% of TDEE math, split selection, method gating, medical modifiers, and progression run in **pure TypeScript**. AI only selects/assembles from our verified Indian Food DB & explains the plan in strict JSON, with an automatic deterministic fallback. |

---

## 3. Target User Personas

1. **Solo Male Trainee (General / Hypertrophy / Fat Loss):** Age 18–32, trains 3–6 days/week in an Indian commercial or basic gym, eats home food, hostel mess, or bachelor/PG meals (no fridge/mixer option). Wants clear progression without confusion.
2. **Solo Female Trainee (General / Recomp / PCOS-PCOD / Hypothyroid):** Age 18–38, needs safe strength training without bro-science overload, practical Indian home/working meals, cycle-aware low-energy day adjustments, and zero crash-dieting.
3. **Strength / Powerlifting Athlete (Men & Women):** Tracks Squat, Bench, Deadlift (SBD), needs fractional plate logging (`0.25 kg` / `0.5 kg` increments), RPE (`6.0–10.0`), Top Set + Back-off structure, and estimated 1RM tracking.
4. **Personal Trainer / Gym Coach:** Works in Tier-1, Tier-2, or Tier-3 gyms (or online). Manages 5–50 clients, hates rewriting plans on WhatsApp, wants fast plan approval + instant visibility into who is skipping workouts or meals.

---

## 4. Functional Requirements (V1 Complete Scope)

### 4.1 Authentication, Roles & Account Lifecycle
* Email + Password registration, login, and logged-in password change (`PUT /api/auth/change-password`).
* Three onboarding entry paths:
  * **Solo Trainee (`role: 'client'`):** Uses full app independently (`coach_id = null`).
  * **Trainee with Coach ID (`role: 'client'`):** Enters a valid `COACH-XXXXXX` code during or after onboarding → sends `pending` request to coach. **Strict Rule: A client can have at most ONE `active` coach at a time.** Both client and coach can trigger `Unlink` at any time.
  * **Coach / Trainer (`role: 'coach'`):** Registers as `coach`, receives auto-generated unique `coach_code` and default tier `coach_free`, accesses Coach Dashboard. Coaches **also have full access** to personal onboarding, workout logging, and diet tracking via a "Personal Mode" switcher in the UI.
* **Shared-Device Privacy:** Logging out MUST immediately wipe all local IndexedDB (`Dexie`) tables so private health/workout records never leak to another user on the same device.

### 4.2 Smart Onboarding Quiz (Max 6 Steps, Under 90 Seconds)
Branching quiz collecting only inputs that deterministically alter programming:
1. **Role & Coach Link:** Solo / Have Coach ID / Register as Coach.
2. **Basics & Gender:** Name, Gender (`male` | `female` | `other`), Age (`14–85`), Height (`cm`), Current Weight (`kg`).
3. **Health & Safety Screening:**
   * Health flags (multi-select): `none`, `pcos_pcod`, `hypothyroidism`, `hyperthyroidism`, `pregnancy`, `heart_hypertension`, `diabetes_insulin`.
   * Joint/Injury flags (multi-select): `none`, `lower_back`, `knee`, `shoulder`, `wrist`.
   * Mandatory non-medical disclaimer checkbox before proceeding if any health or injury flag is selected.
4. **Goal, Experience & Schedule:**
   * Primary Goal: `fat_loss`, `hypertrophy`, `recomp`, `powerlifting_sbd`, `general_strength`.
   * True Training Experience (Time + Consistency proxy):
     * `beginner`: under 6 months OR inconsistent / never tracked progressive overload.
     * `intermediate`: 6 months – 2 years consistent structured lifting.
     * `advanced`: 2+ years consistent structured lifting + solid compound technique.
   * Days per week: `3`, `4`, `5`, or `6`.
   * Session duration: `40_min` (time-crunched), `60_min` (standard), `80_min` (extended).
   * Equipment: `full_commercial_gym`, `basic_free_weights`, `home_dumbbells`.
   * Optional Priority Muscles (max 2): `upper_chest`, `back_width`, `glutes`, `arms`, `shoulders`, `quads`.
   * Optional SBD Working Weights (shown only for `powerlifting_sbd` or `advanced`).
5. **Tracking Mode Preference:**
   * `simple`: Exercise checklist (Done / Skipped) + optional single weight note.
   * `pro_fractional`: Set-by-set Weight (supports `0.25 kg` decimals), Reps, RPE, previous-session ghost values, and auto E1RM.
6. **Indian Diet Profile:**
   * Diet Type: `veg`, `eggetarian`, `non_veg`.
   * Kitchen Reality: `home_food`, `bachelor_no_fridge`, `hostel_mess`.
   * Meals per day preference: `3` or `4`.
   * Monthly diet budget tier: `budget` | `moderate` | `flexible`.

### 4.3 Deterministic Coaching Engine & Plan Generator
* Instantly computes BMR, TDEE, Target Calories, Protein, Carbs, Fats, and Fiber using hard-coded formulas (never LLM math).
* Selects optimal weekly training split, caps daily exercises at **4–6 exercises**, applies **experience-gated training methods**, substitutes injured-joint movements, and applies **PCOS/PCOD or Hypothyroid recovery modifiers** (non-stacking).
* Generates an Indian Meal Blueprint from the verified database with **2 swap options per meal slot**.
* If the client has an `active` coach, the generated plan is saved as `draft_pending_coach` (visible and usable immediately by client, highlighted for Coach review & 1-click **Approve**).

### 4.4 Offline-First Gym Workout Logger
* Must load today's workout and save logged sets **100% offline** via IndexedDB, auto-syncing when network returns.
* Displays previous session's weight/reps as greyed-out "Last Time" placeholders for instant progressive overload visibility.
* **Dual Mode UI:**
  * *Simple Mode:* Tap exercise card → view cues & target sets/reps → 1-tap `Mark Done`.
  * *Pro Fractional Mode:* Input weight in `0.25 kg` increments (`+0.25`, `+1.25`, `+2.5` quick-stepper buttons), reps, RPE (`6.0–10.0`), lightweight manual rest countdown timer, and method badges (`TOP SET`, `BACK-OFF`, `RPT`, `SUPERSET`, `DROP SET`).
* **Low-Energy / Cycle Recovery Toggle:** 1-tap toggle at the top of today's workout (labeled `"Cycle / Low Energy Mode"` for female profiles, `"Low Energy / Recovery Day"` for male/other profiles). Automatically reduces target RPE by `1.5` and target weight display by `12%` for that day without breaking adherence streaks or triggering false stall/deload alerts.
* **Auto-Progression & Deload Banner:** Displays next-session weight/rep targets or triggers a **Deload Week** banner when rules fire.

### 4.5 Diet Lite Tracker & Offline Smart Nudge
* Displays daily Calorie + Protein progress bar and today's 3–4 meal cards.
* Each meal card has 1-tap buttons: `Eaten`, `Swapped` (pick from 2 pre-matched swaps), `Skipped`.
* **"+ Log Unplanned Meal" (100% Offline-Capable):** Quick Indian presets (Biryani plate, 2 Samosas, 2 Pizza slices, Mithai, Heavy restaurant meal, Extra Protein Shake). Updates remaining Calorie/Protein bars locally and displays a deterministic **1-line Smart Nudge** computed client-side, then syncs via the standard batch sync queue.

### 4.6 Coach Ecosystem Dashboard
* **Unique Coach ID:** Copyable code + shareable invite link (`/join?coach=COACH-XYZ`).
* **Client Requests Queue:** Accept or Reject incoming client link requests (enforces tier cap and 1-active-coach rule).
* **Traffic-Light Compliance Board:** Sortable list of active clients with edge-case-safe status badges:
  * **New (Blue):** Linked less than 48 hours ago (prevents false Red alerts on Day 1).
  * **Green (On Track):** At least 75% of weekly planned workouts completed AND at least 70% meal check-ins over the trailing 7 days (or since join date if under 7 days).
  * **Yellow (Slipping):** Completed fewer than 50% of planned weekly workouts OR under 60% meal compliance.
  * **Red (Drop-off Risk):** Zero activity across workouts, diet logs, AND body check-ins for 4+ consecutive days (after the 48-hour new-client grace period) OR flagged an active stall/injury alert.
* **Client Inspector & 60-Second Plan Editor:** View client logs, SBD PR trends, bodyweight chart, health flags, edit exercises/methods/sets/reps/meals, click **Approve & Push Plan**, or **Unlink Client**.
* **Coach Branding:** Client home screen displays a clean banner: `Coached by [Coach Name]`.
* **WhatsApp Deep-Link:** 1-tap `Message on WhatsApp` button (`https://wa.me/91...`) with pre-filled context.

### 4.7 Progress & Body Check-in
* Weekly/daily bodyweight log with a 7-day rolling average chart (smooths out water/menstrual fluctuations).
* Key Lift PR tracker (Estimated 1RM line chart for Squat, Bench, Deadlift, and primary compounds).
* Weekly adherence streak counter (workouts + diet compliance %).

---

## 5. Pricing & Tier Gating Matrix (Built Into Schema, Beta Flag for Launch)

| Segment | Tier | Price (INR) | Capabilities & Hard Limits |
| :--- | :--- | :--- | :--- |
| **Solo User** | `free` | ₹0 | Basic workout logger (Simple + Pro), 80-exercise library, TDEE/macro calculator, 1 initial static plan. |
| **Solo User** | `pro_solo` | ₹99/mo or ₹249/3mo | Full adaptive workout engine, auto-progression & auto-deload, Indian Diet Lite blueprints + swaps + smart nudges, PR & bodyweight trend charts. |
| **Coach** | `coach_free` | ₹0 | Up to **5 active clients** (all linked clients get `pro_solo` features unlocked automatically). |
| **Coach** | `coach_pro` | ₹499/mo | Up to **30 active clients**, full Compliance Dashboard, custom plan edits, coach branding. |
| **Coach** | `coach_studio` | ₹999/mo | **Unlimited active clients**, priority plan regeneration. |

*(During initial beta / first 50 users, `BETA_FREE_UNLOCK="true"` unlocks all features without payment friction while keeping tier-gating middleware active and testable.)*

---

## 6. Explicitly Out of Scope for V1 (HARD BAN)

AI coding agents MUST NOT implement any of the following in V1:
* Video/GIF exercise animation player or scraping external GitHub media (keep `media_url` column nullable for V2).
* CrossFit WOD/AMRAP/EMOM timers, HIIT circuits, Zumba, or combat sports modules.
* Open-ended food search database (MyFitnessPal clone) or barcode scanning.
* In-app real-time chat / WebSockets / push notification servers (use WhatsApp deep-links).
* Email-based "Forgot Password" SMTP / Resend integration (deferred to V2; V1 includes logged-in password change only).
* Full menstrual cycle calendar / fertility prediction (only the 1-tap `Cycle / Low Energy Mode` toggle).
* Automated Razorpay subscription webhooks (deferred to V2; V1 uses `BETA_FREE_UNLOCK` / manual admin tier updates).

---

## 7. Non-Functional Requirements

* **Offline Resilience:** Workout logging, meal ticking, and unplanned meal logging must succeed with `navigator.onLine === false` and sync cleanly on reconnect with zero duplicate rows.
* **Speed:** Logger tap-to-save latency under 50ms (optimistic local IndexedDB write).
* **Mobile-First Ergonomics:** Minimum tap target `44px × 44px` (`h-11`) for sweaty hands in the gym; dark mode default with high-contrast typography.
* **Privacy & Health Data Safety:** Health flags (`pcos_pcod`, `hypothyroidism`, injuries) are strictly private between the user and their single `active` coach. Never expose health flags in URLs, public responses, console logs, or analytics.