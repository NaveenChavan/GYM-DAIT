import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  real,
  sqliteTable,
  text,
  unique,
} from 'drizzle-orm/sqlite-core';

/**
 * Cloudflare D1 (SQLite) schema — 9 tables.
 * Source of truth: docs/03_SYSTEM_ARCHITECTURE.md §3.
 *
 * Conventions:
 * - IDs are deterministic TEXT keys built by the clients (see offline sync protocol).
 * - Timestamps/dates are ISO-ish TEXT (`YYYY-MM-DD` for log dates, `datetime('now')` for audit fields).
 * - Booleans are stored as INTEGER 0/1 to match the raw SQL contract exactly.
 */

// 1. USERS (Solo Trainees & Coaches)
export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    phoneWhatsapp: text('phone_whatsapp'),
    role: text('role', { enum: ['client', 'coach'] }).notNull(),
    coachCode: text('coach_code').unique(),
    tier: text('tier', {
      enum: ['free', 'pro_solo', 'coach_free', 'coach_pro', 'coach_studio'],
    })
      .notNull()
      .default('free'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => ({
    coachCodeIdx: index('idx_users_coach_code').on(t.coachCode),
    roleCheck: check('users_role_check', sql`${t.role} IN ('client', 'coach')`),
    tierCheck: check(
      'users_tier_check',
      sql`${t.tier} IN ('free', 'pro_solo', 'coach_free', 'coach_pro', 'coach_studio')`,
    ),
  }),
);

// 2. COACH-CLIENT ECOSYSTEM MAPPING (max 1 active coach per client enforced in API)
export const coachClients = sqliteTable(
  'coach_clients',
  {
    id: text('id').primaryKey(),
    coachId: text('coach_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    clientId: text('client_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: text('status', { enum: ['pending', 'active', 'rejected', 'removed'] })
      .notNull()
      .default('pending'),
    requestedAt: text('requested_at')
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => ({
    coachClientUnique: unique('coach_clients_coach_client_unique').on(
      t.coachId,
      t.clientId,
    ),
    coachStatusIdx: index('idx_coach_clients_coach').on(t.coachId, t.status),
    clientStatusIdx: index('idx_coach_clients_client').on(t.clientId, t.status),
    statusCheck: check(
      'coach_clients_status_check',
      sql`${t.status} IN ('pending', 'active', 'rejected', 'removed')`,
    ),
  }),
);

// 3. USER ONBOARDING PROFILE, HEALTH FLAGS & MACRO TARGETS
export const clientProfiles = sqliteTable(
  'client_profiles',
  {
    userId: text('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    gender: text('gender', { enum: ['male', 'female', 'other'] }).notNull(),
    age: integer('age').notNull(),
    heightCm: real('height_cm').notNull(),
    weightKg: real('weight_kg').notNull(),
    goal: text('goal', {
      enum: ['fat_loss', 'hypertrophy', 'recomp', 'powerlifting_sbd', 'general_strength'],
    }).notNull(),
    experienceLevel: text('experience_level', {
      enum: ['beginner', 'intermediate', 'advanced'],
    }).notNull(),
    daysPerWeek: integer('days_per_week').notNull(),
    sessionMinutes: integer('session_minutes').notNull(),
    equipment: text('equipment', {
      enum: ['full_commercial_gym', 'basic_free_weights', 'home_dumbbells'],
    }).notNull(),
    trackingMode: text('tracking_mode', { enum: ['simple', 'pro_fractional'] })
      .notNull()
      .default('simple'),
    priorityMusclesJson: text('priority_muscles_json').notNull().default('[]'),
    healthConditionsJson: text('health_conditions_json').notNull().default('[]'),
    injuryFlagsJson: text('injury_flags_json').notNull().default('[]'),
    allergyFlagsJson: text('allergy_flags_json').notNull().default('[]'),
    medicalDisclaimerAccepted: integer('medical_disclaimer_accepted')
      .notNull()
      .default(0),
    medicalSafetyMode: text('medical_safety_mode', {
      enum: ['standard', 'modified_recovery', 'restricted_general'],
    })
      .notNull()
      .default('standard'),
    dietType: text('diet_type', { enum: ['veg', 'eggetarian', 'non_veg'] }).notNull(),
    jainDiet: integer('jain_diet').notNull().default(0),
    kitchenSetup: text('kitchen_setup', {
      enum: ['home_food', 'bachelor_no_fridge', 'hostel_mess'],
    }).notNull(),
    mealsPerDay: integer('meals_per_day').notNull().default(4),
    budgetTier: text('budget_tier', { enum: ['budget', 'moderate', 'flexible'] })
      .notNull()
      .default('moderate'),
    bmrKcal: integer('bmr_kcal').notNull(),
    tdeeKcal: integer('tdee_kcal').notNull(),
    targetCalories: integer('target_calories').notNull(),
    targetProteinG: integer('target_protein_g').notNull(),
    targetCarbsG: integer('target_carbs_g').notNull(),
    targetFatsG: integer('target_fats_g').notNull(),
    targetFiberG: integer('target_fiber_g').notNull().default(28),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => ({
    genderCheck: check(
      'client_profiles_gender_check',
      sql`${t.gender} IN ('male', 'female', 'other')`,
    ),
    ageCheck: check(
      'client_profiles_age_check',
      sql`${t.age} BETWEEN 14 AND 85`,
    ),
    goalCheck: check(
      'client_profiles_goal_check',
      sql`${t.goal} IN ('fat_loss', 'hypertrophy', 'recomp', 'powerlifting_sbd', 'general_strength')`,
    ),
    experienceCheck: check(
      'client_profiles_experience_check',
      sql`${t.experienceLevel} IN ('beginner', 'intermediate', 'advanced')`,
    ),
    daysPerWeekCheck: check(
      'client_profiles_days_per_week_check',
      sql`${t.daysPerWeek} BETWEEN 3 AND 6`,
    ),
    sessionMinutesCheck: check(
      'client_profiles_session_minutes_check',
      sql`${t.sessionMinutes} IN (40, 60, 80)`,
    ),
    equipmentCheck: check(
      'client_profiles_equipment_check',
      sql`${t.equipment} IN ('full_commercial_gym', 'basic_free_weights', 'home_dumbbells')`,
    ),
    trackingModeCheck: check(
      'client_profiles_tracking_mode_check',
      sql`${t.trackingMode} IN ('simple', 'pro_fractional')`,
    ),
    safetyModeCheck: check(
      'client_profiles_safety_mode_check',
      sql`${t.medicalSafetyMode} IN ('standard', 'modified_recovery', 'restricted_general')`,
    ),
    dietTypeCheck: check(
      'client_profiles_diet_type_check',
      sql`${t.dietType} IN ('veg', 'eggetarian', 'non_veg')`,
    ),
    kitchenSetupCheck: check(
      'client_profiles_kitchen_setup_check',
      sql`${t.kitchenSetup} IN ('home_food', 'bachelor_no_fridge', 'hostel_mess')`,
    ),
    mealsPerDayCheck: check(
      'client_profiles_meals_per_day_check',
      sql`${t.mealsPerDay} IN (3, 4)`,
    ),
    budgetTierCheck: check(
      'client_profiles_budget_tier_check',
      sql`${t.budgetTier} IN ('budget', 'moderate', 'flexible')`,
    ),
  }),
);

// 4. WORKOUT PLANS (versioned, supports coach edits & approvals)
export const workoutPlans = sqliteTable(
  'workout_plans',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id),
    version: integer('version').notNull().default(1),
    isActive: integer('is_active').notNull().default(1),
    approvalStatus: text('approval_status', {
      enum: ['auto_active', 'draft_pending_coach', 'coach_approved'],
    })
      .notNull()
      .default('auto_active'),
    splitName: text('split_name').notNull(),
    currentWeek: integer('current_week').notNull().default(1),
    isDeloadWeek: integer('is_deload_week').notNull().default(0),
    planJson: text('plan_json').notNull(),
    coachingNotes: text('coaching_notes'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => ({
    activeIdx: index('idx_workout_plans_active').on(t.clientId, t.isActive),
    approvalStatusCheck: check(
      'workout_plans_approval_status_check',
      sql`${t.approvalStatus} IN ('auto_active', 'draft_pending_coach', 'coach_approved')`,
    ),
  }),
);

// 5. WORKOUT SESSIONS (deterministic ID: "${clientId}_${logDate}_d${dayIndex}")
export const workoutSessions = sqliteTable(
  'workout_sessions',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    planId: text('plan_id').references(() => workoutPlans.id),
    logDate: text('log_date').notNull(),
    dayIndex: integer('day_index').notNull(),
    isLowEnergyMode: integer('is_low_energy_mode').notNull().default(0),
    status: text('status', { enum: ['in_progress', 'completed', 'skipped'] })
      .notNull()
      .default('in_progress'),
    durationMinutes: integer('duration_minutes'),
    sessionNotes: text('session_notes'),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => ({
    clientDateIdx: index('idx_workout_sessions_client_date').on(
      t.clientId,
      sql`${t.logDate} DESC`,
    ),
    statusCheck: check(
      'workout_sessions_status_check',
      sql`${t.status} IN ('in_progress', 'completed', 'skipped')`,
    ),
  }),
);

// 6. WORKOUT SET LOGS (deterministic ID: "${sessionId}_${exerciseId}_s${setNumber}")
export const workoutSetLogs = sqliteTable(
  'workout_set_logs',
  {
    id: text('id').primaryKey(),
    sessionId: text('session_id')
      .notNull()
      .references(() => workoutSessions.id, { onDelete: 'cascade' }),
    clientId: text('client_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    exerciseId: text('exercise_id').notNull(),
    methodUsed: text('method_used').notNull().default('straight'),
    setNumber: integer('set_number').notNull(),
    weightKg: real('weight_kg'),
    reps: integer('reps'),
    rpe: real('rpe'),
    estimated1rm: real('estimated_1rm'),
    isCompleted: integer('is_completed').notNull().default(1),
    loggedAt: text('logged_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => ({
    clientExerciseIdx: index('idx_set_logs_client_exercise').on(
      t.clientId,
      t.exerciseId,
      sql`${t.loggedAt} DESC`,
    ),
    rpeCheck: check(
      'workout_set_logs_rpe_check',
      sql`${t.rpe} IS NULL OR (${t.rpe} >= 5.0 AND ${t.rpe} <= 10.0)`,
    ),
  }),
);

// 7. DIET LITE PLANS
export const dietPlans = sqliteTable(
  'diet_plans',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id),
    isActive: integer('is_active').notNull().default(1),
    approvalStatus: text('approval_status', {
      enum: ['auto_active', 'draft_pending_coach', 'coach_approved'],
    })
      .notNull()
      .default('auto_active'),
    mealsJson: text('meals_json').notNull(),
    lowGiMode: integer('low_gi_mode').notNull().default(0),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => ({
    activeIdx: index('idx_diet_plans_active').on(t.clientId, t.isActive),
    approvalStatusCheck: check(
      'diet_plans_approval_status_check',
      sql`${t.approvalStatus} IN ('auto_active', 'draft_pending_coach', 'coach_approved')`,
    ),
  }),
);

// 8. DAILY DIET LITE LOGS (planned slots deterministic; 'extra' uses UUID suffix)
export const dietLogs = sqliteTable(
  'diet_logs',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    logDate: text('log_date').notNull(),
    mealSlot: text('meal_slot').notNull(),
    status: text('status', { enum: ['eaten', 'swapped', 'skipped', 'extra'] }).notNull(),
    selectedLabel: text('selected_label').notNull(),
    caloriesKcal: integer('calories_kcal').notNull(),
    proteinG: integer('protein_g').notNull(),
    carbsG: integer('carbs_g').notNull().default(0),
    fatsG: integer('fats_g').notNull().default(0),
    nudgeMessage: text('nudge_message'),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => ({
    clientDateIdx: index('idx_diet_logs_client_date').on(
      t.clientId,
      sql`${t.logDate} DESC`,
    ),
    statusCheck: check(
      'diet_logs_status_check',
      sql`${t.status} IN ('eaten', 'swapped', 'skipped', 'extra')`,
    ),
  }),
);

// 9. BODYWEIGHT & PROGRESS CHECK-INS (deterministic ID: "${clientId}_${logDate}")
export const bodyCheckins = sqliteTable(
  'body_checkins',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    logDate: text('log_date').notNull(),
    weightKg: real('weight_kg').notNull(),
    waistCm: real('waist_cm'),
    energyScore: integer('energy_score'),
    sleepHours: real('sleep_hours'),
    notes: text('notes'),
  },
  (t) => ({
    clientDateIdx: index('idx_body_checkins_client_date').on(
      t.clientId,
      sql`${t.logDate} DESC`,
    ),
    energyScoreCheck: check(
      'body_checkins_energy_score_check',
      sql`${t.energyScore} IS NULL OR (${t.energyScore} BETWEEN 1 AND 5)`,
    ),
  }),
);

// Inferred row types for API/service layers.
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type CoachClient = typeof coachClients.$inferSelect;
export type ClientProfile = typeof clientProfiles.$inferSelect;
export type WorkoutPlan = typeof workoutPlans.$inferSelect;
export type WorkoutSession = typeof workoutSessions.$inferSelect;
export type WorkoutSetLog = typeof workoutSetLogs.$inferSelect;
export type DietPlan = typeof dietPlans.$inferSelect;
export type DietLog = typeof dietLogs.$inferSelect;
export type BodyCheckin = typeof bodyCheckins.$inferSelect;
