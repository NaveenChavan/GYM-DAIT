import { and, desc, eq } from 'drizzle-orm';
import {
  DietPlanSchema,
  WorkoutPlanSchema,
  type DietPlanJSON,
  type ExerciseTier,
  type ProgressionExerciseInput,
  type ProgressionSessionInput,
  type TrainingMethod,
  type WorkoutPlanJSON,
} from '@coachos/shared';
import type { Database } from '../db/client';
import { workoutSetLogs } from '../db/schema';

/**
 * Read-side helpers shared by the plan and history routes.
 * Plans are validated on the way out so a corrupted JSON column can never
 * reach the client or the progression engine.
 */

type SetLogRow = typeof workoutSetLogs.$inferSelect;
type SessionRow = {
  id: string;
  logDate: string;
  isLowEnergyMode: number;
};

export interface ExerciseMeta {
  tier: ExerciseTier;
  method: TrainingMethod;
  repRangeMin: number;
  repRangeMax: number;
}

export interface GhostWeight {
  weightKg: number;
  reps: number;
  loggedAt: string;
}

export function parseWorkoutPlan(json: string): WorkoutPlanJSON | null {
  try {
    const parsed = WorkoutPlanSchema.safeParse(JSON.parse(json) as unknown);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function parseDietPlan(json: string): DietPlanJSON | null {
  try {
    const parsed = DietPlanSchema.safeParse(JSON.parse(json) as unknown);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function parseRepRange(value: string): {
  repRangeMin: number;
  repRangeMax: number;
} {
  const [minimumRaw, maximumRaw] = value.split('-');
  const minimum = Number(minimumRaw);
  const maximum = maximumRaw === undefined ? minimum : Number(maximumRaw);
  if (!Number.isFinite(minimum) || !Number.isFinite(maximum)) {
    return { repRangeMin: 8, repRangeMax: 8 };
  }
  return {
    repRangeMin: Math.max(1, Math.round(minimum)),
    repRangeMax: Math.max(1, Math.round(maximum)),
  };
}

export function buildExerciseMeta(
  plan: WorkoutPlanJSON,
): Map<string, ExerciseMeta> {
  const meta = new Map<string, ExerciseMeta>();
  for (const day of plan.days) {
    for (const exercise of day.exercises) {
      if (meta.has(exercise.exerciseId)) {
        continue;
      }
      meta.set(exercise.exerciseId, {
        tier: exercise.tier,
        method: exercise.method,
        ...parseRepRange(exercise.repRange),
      });
    }
  }
  return meta;
}

function groupLogsBySession(
  logs: readonly SetLogRow[],
): Map<string, SetLogRow[]> {
  const grouped = new Map<string, SetLogRow[]>();
  for (const log of logs) {
    const bucket = grouped.get(log.sessionId);
    if (bucket) {
      bucket.push(log);
    } else {
      grouped.set(log.sessionId, [log]);
    }
  }
  return grouped;
}

/** Convert persisted rows into the deterministic progression engine input. */
export function buildSessionInputs(
  sessionRows: readonly SessionRow[],
  logs: readonly SetLogRow[],
  meta: ReadonlyMap<string, ExerciseMeta>,
): readonly ProgressionSessionInput[] {
  const logsBySession = groupLogsBySession(logs);
  const sessions: ProgressionSessionInput[] = [];

  for (const sessionRow of sessionRows) {
    const sessionLogs = logsBySession.get(sessionRow.id);
    if (!sessionLogs || sessionLogs.length === 0) {
      continue;
    }

    const logsByExercise = new Map<string, SetLogRow[]>();
    for (const log of sessionLogs) {
      const bucket = logsByExercise.get(log.exerciseId);
      if (bucket) {
        bucket.push(log);
      } else {
        logsByExercise.set(log.exerciseId, [log]);
      }
    }

    const exercises: ProgressionExerciseInput[] = [];
    for (const [exerciseId, exerciseLogs] of logsByExercise) {
      const exerciseMeta = meta.get(exerciseId);
      if (!exerciseMeta) {
        continue;
      }
      exercises.push({
        exerciseId,
        tier: exerciseMeta.tier,
        method: exerciseMeta.method,
        repRangeMin: exerciseMeta.repRangeMin,
        repRangeMax: exerciseMeta.repRangeMax,
        sets: [...exerciseLogs]
          .sort((left, right) => left.setNumber - right.setNumber)
          .map((log) => ({
            weightKg: log.weightKg,
            reps: log.reps,
            rpe: log.rpe,
            isCompleted: log.isCompleted === 1,
          })),
      });
    }

    if (exercises.length === 0) {
      continue;
    }

    sessions.push({
      sessionDate: sessionRow.logDate,
      isLowEnergyMode: sessionRow.isLowEnergyMode === 1,
      exercises,
    });
  }

  return sessions.sort((left, right) =>
    left.sessionDate.localeCompare(right.sessionDate),
  );
}

/** Latest completed set per exercise, used for ghost-weight placeholders. */
export async function loadLastWeights(
  db: Database,
  clientId: string,
): Promise<Record<string, GhostWeight>> {
  const rows = await db
    .select({
      exerciseId: workoutSetLogs.exerciseId,
      weightKg: workoutSetLogs.weightKg,
      reps: workoutSetLogs.reps,
      loggedAt: workoutSetLogs.loggedAt,
    })
    .from(workoutSetLogs)
    .where(
      and(
        eq(workoutSetLogs.clientId, clientId),
        eq(workoutSetLogs.isCompleted, 1),
      ),
    )
    .orderBy(desc(workoutSetLogs.loggedAt))
    .limit(500)
    .all();

  const lastWeights: Record<string, GhostWeight> = {};
  for (const row of rows) {
    if (
      row.weightKg === null ||
      row.reps === null ||
      lastWeights[row.exerciseId]
    ) {
      continue;
    }
    lastWeights[row.exerciseId] = {
      weightKg: row.weightKg,
      reps: row.reps,
      loggedAt: row.loggedAt,
    };
  }
  return lastWeights;
}
