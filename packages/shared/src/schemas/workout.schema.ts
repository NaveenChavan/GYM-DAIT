import { z } from 'zod';
import { SnakeCaseIdSchema } from './common.schema';

/**
 * `WorkoutPlanJSON` contract stored in `workout_plans.plan_json`.
 * Source of truth: docs/03_SYSTEM_ARCHITECTURE.md §4.1.
 */

export const TrainingMethodSchema = z.enum([
  'straight',
  'top_backoff',
  'rpt',
  'superset',
  'diamond_pyramid',
  'drop_set',
  'myo_reps',
  'giant_set',
]);

/** 1 = heavy axial compounds, 2 = secondary compounds, 3 = isolations. */
export const ExerciseTierSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
]);

const REP_RANGE_PATTERN = /^\d{1,2}(?:-\d{1,2})?$/;

/** Accepts `8` or `5-8` and rejects inverted ranges. */
export const RepRangeSchema = z
  .string()
  .regex(REP_RANGE_PATTERN, 'Expected reps such as "8" or "5-8"')
  .superRefine((value, ctx) => {
    const [minimum, maximum] = value.split('-');
    if (
      maximum !== undefined &&
      minimum !== undefined &&
      Number(minimum) > Number(maximum)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Rep range minimum cannot exceed maximum',
      });
    }
  });

export const WorkoutExerciseSchema = z
  .object({
    order: z.number().int().min(1).max(6),
    exerciseId: SnakeCaseIdSchema,
    name: z.string().trim().min(2).max(80),
    tier: ExerciseTierSchema,
    method: TrainingMethodSchema,
    supersetGroup: z.string().trim().min(1).max(40).nullable(),
    sets: z.number().int().min(1).max(10),
    repRange: RepRangeSchema,
    targetRpe: z.number().finite().min(5).max(10).multipleOf(0.5),
    restSeconds: z.number().int().min(0).max(600),
    progressionHint: z.string().trim().min(1).max(300),
    shortCue: z.string().trim().min(1).max(300),
  })
  .strict();

export const WorkoutDaySchema = z
  .object({
    dayIndex: z.number().int().min(1).max(6),
    dayTitle: z.string().trim().min(2).max(100),
    estimatedMinutes: z.number().int().min(20).max(180),
    // Hard session volume cap: 4–6 exercises per day (engineering rules A.3).
    exercises: z.array(WorkoutExerciseSchema).min(4).max(6),
  })
  .strict()
  .superRefine((day, ctx) => {
    const exerciseIds = day.exercises.map((exercise) => exercise.exerciseId);
    if (new Set(exerciseIds).size !== exerciseIds.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['exercises'],
        message: 'An exercise may appear only once per day',
      });
    }

    const orders = day.exercises.map((exercise) => exercise.order);
    if (new Set(orders).size !== orders.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['exercises'],
        message: 'Exercise order values must be unique within a day',
      });
    }
  });

export const WorkoutPlanSchema = z
  .object({
    splitName: z.string().trim().min(2).max(100),
    safetyBanner: z.string().trim().max(400).default(''),
    days: z.array(WorkoutDaySchema).min(3).max(6),
  })
  .strict()
  .superRefine((plan, ctx) => {
    const dayIndexes = plan.days.map((day) => day.dayIndex);
    if (new Set(dayIndexes).size !== dayIndexes.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['days'],
        message: 'Day indexes must be unique within a plan',
      });
    }
  });

export type TrainingMethod = z.infer<typeof TrainingMethodSchema>;
export type ExerciseTier = z.infer<typeof ExerciseTierSchema>;
export type RepRange = z.infer<typeof RepRangeSchema>;
export type WorkoutExercise = z.infer<typeof WorkoutExerciseSchema>;
export type WorkoutDay = z.infer<typeof WorkoutDaySchema>;
export type WorkoutPlanJSON = z.infer<typeof WorkoutPlanSchema>;
