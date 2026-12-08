import { z } from 'zod';
import { IdSchema, IsoDateSchema, IsoTimestampSchema, SnakeCaseIdSchema } from './common.schema';
import { DietLogMealSlotSchema, DietLogStatusSchema } from './diet.schema';
import { TrainingMethodSchema } from './workout.schema';

/**
 * Unified offline sync payload.
 * Source of truth: docs/03_SYSTEM_ARCHITECTURE.md §5.2 and §6.
 *
 * `clientId` is optional on incoming rows so clients can mirror local Dexie
 * rows, but the API MUST always overwrite it with the JWT user's ID.
 */

export const WorkoutSessionStatusSchema = z.enum([
  'in_progress',
  'completed',
  'skipped',
]);

export const WorkoutSessionSyncSchema = z
  .object({
    id: IdSchema,
    clientId: IdSchema.optional(),
    planId: IdSchema.nullable().optional(),
    logDate: IsoDateSchema,
    dayIndex: z.number().int().min(1).max(6),
    isLowEnergyMode: z.boolean().default(false),
    status: WorkoutSessionStatusSchema.default('in_progress'),
    durationMinutes: z.number().int().min(1).max(600).nullable().optional(),
    sessionNotes: z.string().trim().max(2000).nullable().optional(),
    updatedAt: IsoTimestampSchema.optional(),
  })
  .strict();

export const WorkoutSetLogSyncSchema = z
  .object({
    id: IdSchema,
    clientId: IdSchema.optional(),
    sessionId: IdSchema,
    exerciseId: SnakeCaseIdSchema,
    methodUsed: TrainingMethodSchema.default('straight'),
    setNumber: z.number().int().min(1).max(20),
    // Fractional SBD loading: weights are stored as 0.25 kg floats.
    weightKg: z
      .number()
      .finite()
      .nonnegative()
      .max(1000)
      .multipleOf(0.25)
      .nullable()
      .optional(),
    reps: z.number().int().min(1).max(100).nullable().optional(),
    rpe: z
      .number()
      .finite()
      .min(5)
      .max(10)
      .multipleOf(0.5)
      .nullable()
      .optional(),
    estimated1rm: z.number().finite().nonnegative().max(1000).nullable().optional(),
    isCompleted: z.boolean().default(true),
    loggedAt: IsoTimestampSchema.optional(),
  })
  .strict();

export const DietLogSyncSchema = z
  .object({
    id: IdSchema,
    clientId: IdSchema.optional(),
    logDate: IsoDateSchema,
    mealSlot: DietLogMealSlotSchema,
    status: DietLogStatusSchema,
    selectedLabel: z.string().trim().min(1).max(160),
    caloriesKcal: z.number().int().min(0).max(5000),
    proteinG: z.number().int().min(0).max(500),
    carbsG: z.number().int().min(0).max(800).default(0),
    fatsG: z.number().int().min(0).max(300).default(0),
    nudgeMessage: z.string().trim().max(300).nullable().optional(),
    updatedAt: IsoTimestampSchema.optional(),
  })
  .strict();

export const BodyCheckinSyncSchema = z
  .object({
    id: IdSchema,
    clientId: IdSchema.optional(),
    logDate: IsoDateSchema,
    weightKg: z.number().finite().min(20).max(400),
    waistCm: z.number().finite().min(20).max(300).nullable().optional(),
    energyScore: z.number().int().min(1).max(5).nullable().optional(),
    sleepHours: z.number().finite().min(0).max(24).nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    updatedAt: IsoTimestampSchema.optional(),
  })
  .strict();

export const SyncBatchInputSchema = z
  .object({
    sessions: z.array(WorkoutSessionSyncSchema).max(200).default([]),
    setLogs: z.array(WorkoutSetLogSyncSchema).max(1000).default([]),
    dietLogs: z.array(DietLogSyncSchema).max(200).default([]),
    checkins: z.array(BodyCheckinSyncSchema).max(200).default([]),
  })
  .strict();

export const SyncBatchResultSchema = z
  .object({
    syncedIds: z.array(IdSchema),
    serverTimestamp: IsoTimestampSchema,
  })
  .strict();

export type WorkoutSessionStatus = z.infer<typeof WorkoutSessionStatusSchema>;
export type WorkoutSessionSync = z.infer<typeof WorkoutSessionSyncSchema>;
export type WorkoutSetLogSync = z.infer<typeof WorkoutSetLogSyncSchema>;
export type DietLogSync = z.infer<typeof DietLogSyncSchema>;
export type BodyCheckinSync = z.infer<typeof BodyCheckinSyncSchema>;
export type SyncBatchInput = z.infer<typeof SyncBatchInputSchema>;
export type SyncBatchResult = z.infer<typeof SyncBatchResultSchema>;
