import { z } from 'zod';
import {
  DietPlanSchema,
  ExperienceLevelSchema,
  GoalSchema,
  UserTierSchema,
  WorkoutPlanSchema,
} from '@coachos/shared';
import { HistoryResponseSchema, ProfileViewSchema } from './apiSchemas';

/** Zod validation for coach dashboard responses. */

const ComplianceSchema = z.object({
  status: z.enum(['new', 'green', 'yellow', 'red']),
  reason: z.string(),
  linkedAt: z.string().min(1),
  hoursSinceLinked: z.number(),
  windowDays: z.number().int(),
  workoutsCompleted: z.number().int(),
  workoutsExpected: z.number().int(),
  workoutPercent: z.number().int(),
  mealsLogged: z.number().int(),
  mealsExpected: z.number().int(),
  mealPercent: z.number().int(),
  lastActivityDate: z.string().nullable(),
});

const CoachClientSchema = z.object({
  linkId: z.string().min(1),
  linkedAt: z.string().min(1),
  client: z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    email: z.string().email(),
    phoneWhatsapp: z.string().nullable(),
  }),
  profile: z
    .object({
      goal: GoalSchema,
      experienceLevel: ExperienceLevelSchema,
      daysPerWeek: z.number().int(),
      sessionMinutes: z.number().int(),
      mealsPerDay: z.number().int(),
      healthConditions: z.array(z.string()),
      injuryFlags: z.array(z.string()),
    })
    .nullable(),
  compliance: ComplianceSchema,
  whatsappUrl: z.string().nullable(),
});

const PendingRequestSchema = z.object({
  id: z.string().min(1),
  requestedAt: z.string().min(1),
  hasProfile: z.boolean(),
  client: z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    email: z.string().email(),
    phoneWhatsapp: z.string().nullable(),
  }),
});

export const CoachDashboardResponseSchema = z.object({
  coach: z.object({
    id: z.string().min(1),
    tier: UserTierSchema,
    maxClients: z.number().int().nullable(),
    activeClientCount: z.number().int(),
    betaFreeUnlock: z.boolean(),
  }),
  pendingRequests: z.array(PendingRequestSchema),
  activeClients: z.array(CoachClientSchema),
});

export const CoachRequestResponseSchema = z.object({
  request: z.object({
    id: z.string().min(1),
    status: z.enum(['active', 'rejected']),
    clientId: z.string().min(1),
  }),
});

const InspectorWorkoutSchema = z.object({
  id: z.string().min(1),
  version: z.number().int(),
  approvalStatus: z.string().min(1),
  splitName: z.string().min(1),
  currentWeek: z.number().int(),
  isDeloadWeek: z.boolean(),
  coachingNotes: z.string().nullable(),
  plan: WorkoutPlanSchema,
});

const InspectorDietSchema = z.object({
  id: z.string().min(1),
  approvalStatus: z.string().min(1),
  lowGiMode: z.boolean(),
  plan: DietPlanSchema,
});

export const ClientInspectorResponseSchema = z.object({
  linkId: z.string().min(1),
  linkedAt: z.string().min(1),
  client: z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    email: z.string().email(),
    phoneWhatsapp: z.string().nullable(),
  }),
  profile: ProfileViewSchema.nullable(),
  compliance: ComplianceSchema,
  workoutPlan: InspectorWorkoutSchema.nullable(),
  dietPlan: InspectorDietSchema.nullable(),
  history: HistoryResponseSchema,
  whatsappUrl: z.string().nullable(),
});

export const WorkoutPlanPushResponseSchema = z.object({
  workoutPlan: z.object({
    id: z.string().min(1),
    version: z.number().int(),
    approvalStatus: z.string().min(1),
  }),
});

export const DietPlanPushResponseSchema = z.object({
  dietPlan: z.object({
    id: z.string().min(1),
    approvalStatus: z.string().min(1),
  }),
});

export const UnlinkClientResponseSchema = z.object({
  unlinked: z.literal(true),
  clientId: z.string().min(1),
  coachId: z.string().min(1),
});
