import { z } from 'zod';
import { IdSchema } from './common.schema';
import { DietPlanSchema } from './diet.schema';
import { WorkoutPlanSchema } from './workout.schema';

/**
 * Coach ecosystem contracts.
 * Source of truth: docs/03_SYSTEM_ARCHITECTURE.md §5.3 and docs/01_PRD.md §4.6.
 */

export const CoachCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^COACH-[A-Z0-9]{5,8}$/, 'Expected a coach code such as COACH-NV482');

export const CoachLinkRequestInputSchema = z
  .object({
    coachCode: CoachCodeSchema,
  })
  .strict();

export const CoachRequestActionSchema = z.enum(['accept', 'reject']);

export const CoachRequestResponseInputSchema = z
  .object({
    action: CoachRequestActionSchema,
  })
  .strict();

export const CoachUnlinkInputSchema = z
  .object({
    // Clients omit this (server uses the JWT user); coaches must supply it.
    clientId: IdSchema.optional(),
  })
  .strict();

export const CoachWorkoutPlanUpdateInputSchema = z
  .object({
    planType: z.literal('workout'),
    plan: WorkoutPlanSchema,
    coachingNotes: z.string().trim().max(2000).optional(),
  })
  .strict();

export const CoachDietPlanUpdateInputSchema = z
  .object({
    planType: z.literal('diet'),
    plan: DietPlanSchema,
    coachingNotes: z.string().trim().max(2000).optional(),
  })
  .strict();

/** Discriminated by `planType` so a coach can never submit the wrong plan shape. */
export const CoachPlanUpdateInputSchema = z.discriminatedUnion('planType', [
  CoachWorkoutPlanUpdateInputSchema,
  CoachDietPlanUpdateInputSchema,
]);

/** Traffic-light compliance badge computed by `compliance.ts`. */
export const CoachClientComplianceStatusSchema = z.enum([
  'new',
  'green',
  'yellow',
  'red',
]);

export type CoachCode = z.infer<typeof CoachCodeSchema>;
export type CoachLinkRequestInput = z.infer<typeof CoachLinkRequestInputSchema>;
export type CoachRequestAction = z.infer<typeof CoachRequestActionSchema>;
export type CoachRequestResponseInput = z.infer<
  typeof CoachRequestResponseInputSchema
>;
export type CoachUnlinkInput = z.infer<typeof CoachUnlinkInputSchema>;
export type CoachWorkoutPlanUpdateInput = z.infer<
  typeof CoachWorkoutPlanUpdateInputSchema
>;
export type CoachDietPlanUpdateInput = z.infer<
  typeof CoachDietPlanUpdateInputSchema
>;
export type CoachPlanUpdateInput = z.infer<typeof CoachPlanUpdateInputSchema>;
export type CoachClientComplianceStatus = z.infer<
  typeof CoachClientComplianceStatusSchema
>;
