# 05 — Coaching Science, Medical Safety & AI Engineering Rules

> **Document Purpose:** Non-negotiable domain regulations (exercise science, women's health, Indian nutrition) and strict software engineering guardrails for AI coding agents. Violating ANY rule in this document is a bug.

---

## PART A — Deterministic Exercise Science & Workout Rules

### A.1 Experience Level Classification (Never Use "Time Alone")
* **`beginner`:** Under 6 months training OR does not consistently track/increase weights.
* **`intermediate`:** 6 months – 2 years consistent structured lifting with progressive overload.
* **`advanced`:** 2+ years consistent lifting AND comfortable with RPE/heavy compound technique.

### A.2 Weekly Split Selection Matrix

| Days / Week | Beginner (All Goals) | Intermediate (Hypertrophy / Fat Loss / Recomp) | Powerlifting (SBD) / Advanced Strength |
| :--- | :--- | :--- | :--- |
| **3 Days** | Full Body A / B / C | Full Body A / B / C | SBD Full Body (Squat 2x, Bench 3x, Deadlift 1x) |
| **4 Days** | Upper / Lower × 2 | Upper / Lower × 2 | SBD Upper / Lower (Primary + Secondary SBD days) |
| **5 Days** | Upper / Lower / Full Body + 2 Light Conditioning/Weak-Point Days | Upper / Lower / Push / Pull / Legs (ULPPL) | 4-Day SBD Core + 1 Weak-Point / Hypertrophy Accessory Day |
| **6 Days** | Auto-suggest 4–5 days; if forced, Low-Volume PPL × 2 (max 4 exercises/day) | Push / Pull / Legs × 2 (5 exercises/day cap) | High-Frequency SBD + Accessories (strict fatigue cap) |

### A.3 Hard Session Volume & Exercise Cap
* **Hard Exercise Cap:** Every single workout day MUST contain **minimum 4, maximum 6 exercises** (default: **5 exercises**).
* **Weekly Hard Sets per Muscle Group:**
  * Beginner: `8–10 sets/week`
  * Intermediate: `12–16 sets/week` (Priority muscle up to `18 sets`)
  * Advanced: `14–18 sets/week` (fatigue-managed)
  * **PCOS / Hypothyroid Modifier (Non-Stacking):** Reduce baseline sets by `15%` (if BOTH `pcos_pcod` and `hypothyroidism` are selected, cap total volume reduction at **`20%` max** — NEVER stack `-15%` twice into `-30%`).

### A.4 Exercise Tiering & Training Method Permission Matrix

Exercises in `exercises.seed.ts` are tagged:
* **Tier 1:** Heavy Axial/Barbell Compounds (Squat, Deadlift, Bench Press, OHP).
* **Tier 2:** Secondary Compounds (Incline DB Press, Rows, Pull-ups, Dips, RDL, Leg Press, Lunges).
* **Tier 3:** Isolations & Cables/Machines (Lateral Raises, Curls, Pushdowns, Flyes, Leg Extensions, Hip Thrust Machine/Glute Kickbacks).

| Method | Min Experience | Allowed Tiers | Max Per Session | Exact Rule / Ban Condition |
| :--- | :--- | :--- | :--- | :--- |
| **Straight Sets (`straight`)** | Beginner+ | 1, 2, 3 | Unlimited (Base) | Default for 70%+ of all exercises. |
| **Top Set + Back-off (`top_backoff`)** | Intermediate+ | Tier 1 only | 1 exercise | 1 top set at RPE 8–8.5, followed by 2–3 sets at `-15%` weight. Primary SBD method. |
| **Reverse Pyramid (`rpt`)** | Intermediate+ | Tier 1, 2 | 1 exercise | Heaviest set first (post warm-up), drop `10%` weight and add `+2 reps` per set. |
| **Antagonist Supersets (`superset`)** | Intermediate+ | Tier 2, 3 | 1–2 pairs | Triggered ONLY if `sessionMinutes === 40` OR Fat Loss/Recomp time optimization. Pair opposite muscles. |
| **Diamond Pyramid (`diamond_pyramid`)** | Intermediate+ | Tier 2 only | 1 exercise | **BANNED** on Tier 1 SBD lifts and Beginners. |
| **Drop Sets (`drop_set`)** | Intermediate+ | Tier 3 only | 1 exercise | **STRICTLY BANNED** on Tier 1 compounds, Beginners, `pcos_pcod`, `hypothyroidism`, and `restricted_general`. Last set of priority isolation only. |
| **Myo-Reps (`myo_reps`)** | Advanced only | Tier 3 only | 1 exercise | **BANNED** for Beginners, Intermediates, and medical-modified profiles. |
| **Giant Sets (`giant_set`)** | Intermediate+ | Tier 3 only | 1 block | **BANNED** for Strength/Powerlifting, Beginners, PCOS/PCOD, and Hypothyroidism. Allowed ONLY for healthy Fat Loss users with `40 min` session cap. |

### A.5 Progressive Overload, Fractional SBD & Auto-Deload Math
* **Estimated 1RM (Epley Formula):**
  $$\text{E1RM} = \text{Weight} \times \left(1 + \frac{\text{Reps}}{30}\right)$$
* **Double Progression Rule:** When ALL working sets hit the top of the rep range with RPE $\le 8.5$:
  * Upper body / Isolations: `+1.25 kg` to `+2.5 kg` (`+0.5 kg` fractional for powerlifters).
  * Lower body compounds: `+2.5 kg` to `+5.0 kg` (`+1.25 kg` fractional for advanced SBD).
* **Auto-Deload Trigger:**
  * Trigger `shouldDeload = true` if EITHER:
    1. `current_week >= 6` (Advanced/Powerlifting: Week 5) without a deload, OR
    2. Primary Tier-1 lift `E1RM` stalls or drops across **2 consecutive non-recovery sessions** (strictly ignore sessions where `is_low_energy_mode = 1`).
  * **Deload Prescription:** Maintain weight (or `-10%`), cut total working sets by **40–50%**, cap RPE at `6.5`.

---

## PART B — Women's Health, Medical Conditions & Clinical Safety Regulations

### B.1 Mandatory Legal & Non-Medical Disclaimer
* Non-dismissible checkbox during onboarding whenever any health/injury flag is selected, plus permanent footer/settings notice:
  > *"This app provides general fitness and nutrition guidance only. It is NOT medical advice, diagnosis, or treatment. Consult your doctor or registered dietitian before starting any exercise or nutrition program, especially if you have PCOS/PCOD, thyroid disorders, injuries, or chronic conditions."*
* **Zero Medical Claims:** UI copy and AI notes MUST NEVER claim to *"cure PCOS"*, *"fix thyroid"*, *"reverse diabetes"*, or prescribe a *"medical diet"*.

### B.2 Condition-Specific Deterministic Modifiers

| Condition Flag | System Mode | Workout Engine Modifications | Diet Lite Modifications |
| :--- | :--- | :--- | :--- |
| **`pcos_pcod`** | `modified_recovery` | Prioritize resistance training. **BAN** Giant Sets, Drop Sets, Myo-Reps. Cap RPE at `8.0`. Volume `-15%`. Recommend daily 7,000–8,000 steps (low-cortisol NEAT). | Enable `lowGiMode = true`. Cap deficit at **max `350 kcal/day`**. Protein floor `1.6 g/kg` (of `calcWeightKg`). |
| **`hypothyroidism`** | `modified_recovery` | **BAN** Giant Sets, Drop Sets, Myo-Reps. Cap RPE at `8.0`. Volume `-15%`. | Apply `-7%` conservative TDEE adjustment. Cap deficit at **max `300 kcal/day`**. |
| **BOTH `pcos_pcod` + `hypothyroidism`** | `modified_recovery` | **Non-Stacking Rule:** Total volume cut capped at **`20%` max** (NOT 30%). RPE cap `8.0`. Same method bans. | **Take Strictest Cap:** Apply `-7%` TDEE adjustment, `lowGiMode = true`, and deficit cap = `min(350, 300) = 300 kcal/day`. |
| **Recovery / Cycle Day Toggle** | Per-session (`is_low_energy_mode = 1`) | Scales displayed target weights down by **12%** and target RPE down by **1.5**. Excluded from stall/deload math. Preserves streak. Label: `"Cycle / Low Energy Mode"` (female) / `"Low Energy / Recovery Day"` (male/other). | Zero guilt alerts; gentle reminder for hydration and protein-rich comfort meals. |
| **Joint Injuries (`lower_back`, `knee`, `shoulder`, `wrist`)** | Substitution filter | Exclude all exercises whose `contraindicatedInjuries` contains user's flag and replace with safe same-muscle substitute. | None. |
| **RED-FLAG CONDITIONS:** `pregnancy`, `hyperthyroidism`, `heart_hypertension`, `diabetes_insulin` | `restricted_general` (**HARD GATE**) | **BLOCK** Powerlifting SBD maxing, heavy Valsalva loading, RPE > 7.0, Drop Sets, RPT, Giant Sets. Lock to light-moderate controlled training (`RPE 6–7`) + prominent *"Consult Your Doctor Before Starting"* banner. | **BLOCK** calorie deficits and bulks. Lock strictly to **Maintenance TDEE** and advise clinical dietitian consultation. |

---

## PART C — Indian Diet Lite Rules & Exact Nutrition Math

### C.1 Deterministic Nutrition Formulas (NEVER Computed by AI)

1. **BMI & Adjusted Body Weight (Prevents Unrealistic Macros When BMI > 30):**
   $$\text{height\_m} = \frac{\text{height\_cm}}{100}, \quad \text{BMI} = \frac{\text{weight\_kg}}{(\text{height\_m})^2}$$
   * If $\text{BMI} > 30$:
     $$\text{ideal\_weight\_kg} = 24 \times (\text{height\_m})^2$$
     $$\text{calc\_weight\_kg} = \text{ideal\_weight\_kg} + 0.25 \times (\text{weight\_kg} - \text{ideal\_weight\_kg})$$
   * Otherwise: $\text{calc\_weight\_kg} = \text{weight\_kg}$

2. **BMR (Mifflin-St Jeor — Always Uses Actual `weight_kg`):**
   * Male: $\text{BMR} = 10 \times \text{weight\_kg} + 6.25 \times \text{height\_cm} - 5 \times \text{age} + 5$
   * Female / Other: $\text{BMR} = 10 \times \text{weight\_kg} + 6.25 \times \text{height\_cm} - 5 \times \text{age} - 161$

3. **Activity Multiplier (Based on `days_per_week`):**
   * 3 days: `1.375` | 4 days: `1.45` | 5 days: `1.525` | 6 days: `1.6`
   * If `hypothyroidism` is flagged: $\text{TDEE} = \text{round}(\text{TDEE} \times 0.93)$

4. **Goal Calorie Adjustment & Safety Floors:**
   * `fat_loss`: `-450 kcal` (clamped to `-350` if `pcos_pcod`, `-300` if `hypothyroidism` or both)
   * `recomp` / `general_strength`: `-150 kcal`
   * `hypertrophy` / `powerlifting_sbd`: `+250 kcal`
   * `restricted_general`: `0 kcal` (strict maintenance)
   * **Hard Floors:** Female `target_calories >= 1200`; Male `target_calories >= 1500`.

5. **Macro Split (Guaranteed Non-Negative Carbs):**
   * **Protein (`g`):** $\text{round}(1.7 \times \text{calc\_weight\_kg})$ (if `diet_type === 'veg'` AND `budget_tier === 'budget'`, use $1.45 \times \text{calc\_weight\_kg}$; if `pcos_pcod`, minimum $1.6 \times \text{calc\_weight\_kg}$).
   * **Fats (`g`):** $\text{clamp}(\text{round}(0.7 \times \text{calc\_weight\_kg}),\ 45,\ 80)$.
   * **Carbs (`g`):** $\text{floor}((\text{target\_calories} - (\text{protein} \times 4) - (\text{fats} \times 9)) / 4)$.
   * **Hard Carbs Floor (`>= 80g`):** If `carbs < 80`, reduce `fats` toward minimum `45g` and recompute `carbs`. If `carbs` is STILL under `80g`, set `carbs = 80` and adjust `target_calories = protein*4 + fats*9 + carbs*4`.

### C.2 Kitchen Setup Realism Filters
* **`bachelor_no_fridge`:** Zero-refrigeration staples only (oats, daily/tetrapak milk, eggs, peanut butter, banana, whey, roasted chana, bread, soya chunks, freshly cooked single-pack paneer). Never prescribe 3-day stored cooked chicken.
* **`hostel_mess`:** Mess carbs base (roti, rice, dal, sabzi) + portable protein add-ons (boiled eggs, whey, roasted soya/chana, milk, curd).
* **`home_food`:** Full Indian home kitchen options (roti, rice, dal, paneer/egg bhurji, chicken curry/grill, poha, sprouts, curd, ghee).

### C.3 Unplanned Meal Smart Nudge Rules (Computed Offline in `dietNudge.ts`)
* Never rewrite remaining meals into absurd quantities (e.g., "0 roti, 12 egg whites").
* Excess `<= 250 kcal`: *"Small bump — stick to your normal next meal, zero stress."*
* Excess `251–600 kcal`: *"Calories are up by ~X kcal: trim 1–2 rotis or half a bowl of rice at your next meal, and keep your protein source unchanged."*
* Excess `> 600 kcal`: *"Enjoyed a heavy meal — do NOT skip dinner or starve. Have a light protein-focused next meal (dal/paneer/eggs/whey + salad) and return to normal tomorrow."*

---

## PART D — Coach Compliance Rules & Strict AI Engineering Guardrails

### D.1 Traffic-Light Compliance Logic (`compliance.ts`)
* **`new` (Blue):** Client linked `< 48 hours` ago. (Never mark Day-1 clients Red).
* **`red` (Drop-off Risk):** Zero rows across ALL three tables (`workout_sessions`, `diet_logs`, `body_checkins`) in the last 4 full days (after 48h grace period) OR active unresolved stall/injury alert.
* **`green` (On Track):** At least `75%` of expected workouts completed in the trailing window (`min(7, daysSinceLinked)`) AND at least `70%` meal check-ins.
* **`yellow` (Slipping):** All other active clients (between Red and Green thresholds).

### D.2 14 Strict AI Coding Agent Engineering Guardrails

Any AI model (DeepSeek V4 Flash, Nemotron 3 Ultra) writing code for this repo MUST obey these 14 laws:

1. **Zero LLM Math:** Never ask the AI API to compute BMR, TDEE, macros, E1RM, or deload math. Always import from `packages/shared/src/engine/`.
2. **Zero `any` Types:** TypeScript `any` is strictly banned. Use explicit types or `unknown` narrowed via Zod.
3. **Validate Every Boundary:** Every Hono route MUST validate inputs with Zod. Every AI API response MUST pass `DietPlanSchema.safeParse()` + foodId whitelist check before saving.
4. **Always Keep Fallback Alive:** `aiAssembler.ts` MUST catch all network/timeout/JSON/Zod errors and return `dietFallback.ts` seamlessly. Never return HTTP 500 because the LLM failed.
5. **Enforce Coach Ownership & 1-Active-Coach Limit:** Every `/api/coach/clients/:clientId/*` route MUST verify `status = 'active'` for `(coach_id, client_id)`. Accepting a request MUST verify the client has no other active coach.
6. **Server-Side Identity Binding:** In `/api/sync/batch` and all personal routes, ALWAYS overwrite `client_id = jwtUser.id` on the server. Never trust `client_id` sent in JSON payloads.
7. **Deterministic Offline IDs & Ordered Batching:** Use deterministic composite IDs for `workout_sessions`, `workout_set_logs`, planned `diet_logs`, and `body_checkins`. Always upsert in strict FK order (`sessions` → `setLogs` → `dietLogs` → `checkins`) inside `db.batch()`.
8. **Mandatory Logout Wipe:** Logging out MUST call `await localDb.wipeAllTables()` to protect sensitive health flags on shared phones.
9. **Health Privacy:** Never log `health_conditions_json` or `injury_flags_json` to `console.log` in production Workers.
10. **Edge-Native Crypto Only:** Never import `node:crypto` or `bcrypt`. Use `globalThis.crypto.subtle` (PBKDF2) and `jose` exclusively.
11. **Fractional Weight Precision:** Store and render `weight_kg` as floats supporting `0.25 kg` (`step="0.25"`). Never call `Math.round()` or `parseInt()` on weights.
12. **Small, Focused Files:** Keep every React component and Worker route file under **250 lines**.
13. **Zero Unlisted Dependencies:** Do not install Recharts, MUI, Chakra, AntD, Redux, Axios, Prisma, or LangChain. Stick strictly to `02_TECH_STACK.md`.
14. **Mobile Gym Touch Ergonomics:** Every primary button in the workout logger (`+0.25`, `+2.5`, `Set Done`, `Meal Eaten`) MUST be at least `h-11` (`44px`) tall.