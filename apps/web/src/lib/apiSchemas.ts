import { z } from 'zod';
import {
  DietPlanSchema,
  TrainingMethodSchema,
  WorkoutPlanSchema,
} from '@coachos/shared';

/**
 * Zod validation for every web → API response boundary.
 * Shapes must stay in sync with `apps/api/src/services/*View.ts`.
 */

const AuthUserSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email(),
  phoneWhatsapp: z.string().nullable(),
  role: z.enum(['client', 'coach']),
  coachCode: z.string().nullable(),
  tier: z.enum([
    'free',
    'pro_solo',
    'coach_free',
    'coach_pro',
    'coach_studio',
  ]),
  createdAt: z.string().min(1),
});

const ActiveCoachSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email(),
  coachCode: z.string().nullable(),
  phoneWhatsapp: z.string().nullable(),
});

export const AuthResponseSchema = z.object({
  token: z.string().min(1),
  user: AuthUserSchema,
});

export const MeResponseSchema = z.object({
  user: AuthUserSchema,
  activeCoach: ActiveCoachSchema.nullable(),
  hasProfile: z.boolean(),
  activeClientCount: z.number().int().nullable(),
  tierLimits: z.object({
    maxClients: z.number().int().nullable(),
    betaFreeUnlock: z.boolean(),
  }),
});

export const ProfileViewSchema = z.object({
  userId: z.string().min(1),
  gender: z.enum(['male', 'female', 'other']),
  age: z.number().int(),
  heightCm: z.number(),
  weightKg: z.number(),
  goal: z.enum([
    'fat_loss',
    'hypertrophy',
    'recomp',
    'powerlifting_sbd',
    'general_strength',
  ]),
  experienceLevel: z.enum(['beginner', 'intermediate', 'advanced']),
  daysPerWeek: z.number().int(),
  sessionMinutes: z.number().int(),
  equipment: z.enum([
    'full_commercial_gym',
    'basic_free_weights',
    'home_dumbbells',
  ]),
  trackingMode: z.enum(['simple', 'pro_fractional']),
  priorityMuscles: z.array(z.string()),
  healthConditions: z.array(z.string()),
  injuryFlags: z.array(z.string()),
  allergyFlags: z.array(
    z.enum(['milk', 'peanut', 'tree_nut', 'soy', 'gluten', 'egg', 'fish']),
  ),
  medicalDisclaimerAccepted: z.boolean(),
  medicalSafetyMode: z.enum([
    'standard',
    'modified_recovery',
    'restricted_general',
  ]),
  dietType: z.enum(['veg', 'eggetarian', 'non_veg']),
  jainDiet: z.boolean(),
  kitchenSetup: z.enum(['home_food', 'bachelor_no_fridge', 'hostel_mess']),
  mealsPerDay: z.number().int(),
  budgetTier: z.enum(['budget', 'moderate', 'flexible']),
  bmrKcal: z.number().int(),
  tdeeKcal: z.number().int(),
  targetCalories: z.number().int(),
  targetProteinG: z.number().int(),
  targetCarbsG: z.number().int(),
  targetFatsG: z.number().int(),
  targetFiberG: z.number().int(),
  updatedAt: z.string().min(1),
});

const GhostWeightSchema = z.object({
  weightKg: z.number(),
  reps: z.number().int(),
  loggedAt: z.string().min(1),
});

const WorkoutPlanEnvelopeSchema = z.object({
  id: z.string().min(1),
  version: z.number().int(),
  approvalStatus: z.string().min(1),
  splitName: z.string().min(1),
  currentWeek: z.number().int(),
  isDeloadWeek: z.boolean(),
  coachingNotes: z.string().nullable(),
  plan: WorkoutPlanSchema,
});

const DietPlanEnvelopeSchema = z.object({
  id: z.string().min(1),
  approvalStatus: z.string().min(1),
  lowGiMode: z.boolean(),
  plan: DietPlanSchema,
});

export const ActivePlansResponseSchema = z.object({
  profile: ProfileViewSchema.nullable(),
  workoutPlan: WorkoutPlanEnvelopeSchema.nullable(),
  dietPlan: DietPlanEnvelopeSchema.nullable(),
  activeCoach: ActiveCoachSchema.nullable(),
  lastWeightsByExercise: z.record(GhostWeightSchema),
});

export const OnboardingResponseSchema = z.object({
  profile: ProfileViewSchema.nullable(),
  workoutPlan: WorkoutPlanSchema,
  dietPlan: DietPlanSchema.nullable(),
  planIds: z.object({
    workoutPlanId: z.string().min(1),
    dietPlanId: z.string().min(1).nullable(),
  }),
  approvalStatus: z.enum(['auto_active', 'draft_pending_coach']),
  dietSource: z.string().min(1),
  dietFallbackReason: z.string().nullable(),
});

const HistorySetLogSchema = z.object({
  id: z.string().min(1),
  exerciseId: z.string().min(1),
  methodUsed: TrainingMethodSchema,
  setNumber: z.number().int(),
  weightKg: z.number().nullable(),
  reps: z.number().int().nullable(),
  rpe: z.number().nullable(),
  estimated1rm: z.number().nullable(),
  isCompleted: z.boolean(),
  loggedAt: z.string().min(1),
});

const HistorySessionSchema = z.object({
  id: z.string().min(1),
  logDate: z.string().min(1),
  dayIndex: z.number().int(),
  isLowEnergyMode: z.boolean(),
  status: z.enum(['in_progress', 'completed', 'skipped']),
  durationMinutes: z.number().int().nullable(),
  sessionNotes: z.string().nullable(),
  sets: z.array(HistorySetLogSchema),
});

export const HistoryResponseSchema = z.object({
  windowDays: z.number().int(),
  sessions: z.array(HistorySessionSchema),
  e1rmSeries: z.array(
    z.object({
      exerciseId: z.string().min(1),
      points: z.array(
        z.object({
          date: z.string().min(1),
          e1rm: z.number(),
        }),
      ),
    }),
  ),
  bodyweight: z.array(
    z.object({
      date: z.string().min(1),
      weightKg: z.number(),
      rolling7DayAvg: z.number(),
    }),
  ),
  adherence: z.object({
    windowDays: z.number().int(),
    workoutsCompleted: z.number().int(),
    workoutsPlanned: z.number().int(),
    workoutPercent: z.number().int().nullable(),
    mealsLogged: z.number().int(),
    mealsPlanned: z.number().int(),
    dietPercent: z.number().int().nullable(),
  }),
  serverTimestamp: z.string().min(1),
});

export const ProgressionResponseSchema = z.object({
  shouldDeload: z.boolean(),
  deloadActive: z.boolean(),
  calendarDeloadDue: z.boolean(),
  stallDetected: z.boolean(),
  stalledExerciseIds: z.array(z.string()),
  ignoredLowEnergySessions: z.number().int(),
  reasons: z.array(z.string()),
  targets: z.array(
    z.object({
      exerciseId: z.string().min(1),
      method: TrainingMethodSchema,
      action: z.enum(['increase', 'hold', 'deload']),
      currentWeightKg: z.number().nullable(),
      nextWeightKg: z.number().nullable(),
      incrementKg: z.number(),
      nextSets: z.number().int(),
      targetReps: z.number().int(),
      targetRpe: z.number(),
      reason: z.string(),
    }),
  ),
  deload: z.object({
    setsMultiplier: z.number(),
    rpeCap: z.number(),
    weightMultiplier: z.number(),
    note: z.string(),
  }),
  windowDays: z.number().int(),
  sessionsConsidered: z.number().int(),
});

export const CoachLinkResponseSchema = z.object({
  request: z.object({
    id: z.string().min(1),
    status: z.enum(['pending', 'active', 'rejected', 'removed']),
    requestedAt: z.string().min(1),
    updatedAt: z.string().min(1),
    coach: z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      coachCode: z.string().nullable(),
    }),
  }),
});
