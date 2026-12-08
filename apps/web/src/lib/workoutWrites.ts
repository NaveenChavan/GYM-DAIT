import {
  calculateE1rm,
  type WorkoutExercise,
  type WorkoutSessionSync,
  type WorkoutSetLogSync,
} from '@coachos/shared';
import {
  localDb,
  saveWorkoutSession,
  saveWorkoutSetLog,
} from '../db/localDb';
import { sortSetLogs, workoutSetLogId } from './workout';

/**
 * Dexie-first write helpers shared by the workout logger. Each helper upserts
 * deterministic IDs and lets `localDb` enqueue the same payload for sync.
 */

export interface WorkoutWriteContext {
  clientId: string;
  sessionId: string;
  planId: string | null;
  logDate: string;
  dayIndex: number;
  durationMinutes: number | null;
}

export interface SetWriteInput {
  exercise: WorkoutExercise;
  setNumber: number;
  weightKg: number | null;
  reps: number | null;
  rpe: number | null;
}

export interface SessionSnapshot {
  session: WorkoutSessionSync | null;
  logs: WorkoutSetLogSync[];
}

/** Read today's session and its set logs in one IndexedDB round-trip. */
export async function readSessionSnapshot(
  sessionId: string,
): Promise<SessionSnapshot> {
  const [session, logs] = await Promise.all([
    localDb.workoutSessions.get(sessionId),
    localDb.workoutSetLogs.where('sessionId').equals(sessionId).toArray(),
  ]);
  return {
    session: session ?? null,
    logs: sortSetLogs(logs),
  };
}

export async function writeSession(
  context: WorkoutWriteContext,
  status: WorkoutSessionSync['status'],
  lowEnergy: boolean,
  durationMinutes?: number,
): Promise<WorkoutSessionSync> {
  const row: WorkoutSessionSync = {
    id: context.sessionId,
    clientId: context.clientId,
    planId: context.planId,
    logDate: context.logDate,
    dayIndex: context.dayIndex,
    isLowEnergyMode: lowEnergy,
    status,
    durationMinutes: durationMinutes ?? context.durationMinutes,
    sessionNotes: null,
    updatedAt: new Date().toISOString(),
  };
  await saveWorkoutSession(row);
  return row;
}

export async function writeSetLog(
  context: WorkoutWriteContext,
  input: SetWriteInput,
  lowEnergy: boolean,
  status: WorkoutSessionSync['status'],
): Promise<WorkoutSetLogSync> {
  await writeSession(context, status, lowEnergy);
  const row: WorkoutSetLogSync = {
    id: workoutSetLogId(
      context.sessionId,
      input.exercise.exerciseId,
      input.setNumber,
    ),
    clientId: context.clientId,
    sessionId: context.sessionId,
    exerciseId: input.exercise.exerciseId,
    methodUsed: input.exercise.method,
    setNumber: input.setNumber,
    weightKg: input.weightKg,
    reps: input.reps,
    rpe: input.rpe,
    estimated1rm:
      input.weightKg !== null && input.reps !== null
        ? calculateE1rm(input.weightKg, input.reps)
        : null,
    isCompleted: true,
    loggedAt: new Date().toISOString(),
  };
  await saveWorkoutSetLog(row);
  return row;
}

/** Mark a session complete, deriving duration from the earliest logged set. */
export async function writeFinishedSession(
  context: WorkoutWriteContext,
  logs: readonly WorkoutSetLogSync[],
  lowEnergy: boolean,
): Promise<WorkoutSessionSync> {
  const timestamps = logs
    .map((log) => (log.loggedAt ? Date.parse(log.loggedAt) : NaN))
    .filter((value) => Number.isFinite(value));
  const earliest =
    timestamps.length > 0 ? Math.min(...timestamps) : Date.now();
  const minutes = Math.max(
    1,
    Math.min(600, Math.round((Date.now() - earliest) / 60_000)),
  );
  return writeSession(context, 'completed', lowEnergy, minutes);
}

export async function writeSimpleCompletion(
  context: WorkoutWriteContext,
  exercise: WorkoutExercise,
  logs: readonly WorkoutSetLogSync[],
  lowEnergy: boolean,
  nextDone: boolean,
): Promise<WorkoutSetLogSync[]> {
  await writeSession(context, 'in_progress', lowEnergy);
  const now = new Date().toISOString();
  const rows: WorkoutSetLogSync[] = [];
  for (let setNumber = 1; setNumber <= exercise.sets; setNumber += 1) {
    const existing = logs.find(
      (log) =>
        log.exerciseId === exercise.exerciseId &&
        log.setNumber === setNumber,
    );
    const row: WorkoutSetLogSync = {
      id: workoutSetLogId(
        context.sessionId,
        exercise.exerciseId,
        setNumber,
      ),
      clientId: context.clientId,
      sessionId: context.sessionId,
      exerciseId: exercise.exerciseId,
      methodUsed: exercise.method,
      setNumber,
      weightKg: existing?.weightKg ?? null,
      reps: existing?.reps ?? null,
      rpe: existing?.rpe ?? null,
      estimated1rm: existing?.estimated1rm ?? null,
      isCompleted: nextDone,
      loggedAt: now,
    };
    await saveWorkoutSetLog(row);
    rows.push(row);
  }
  return rows;
}
