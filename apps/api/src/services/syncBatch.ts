import { inArray, sql } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import { calculateE1rm, type SyncBatchInput } from '@coachos/shared';
import type { Database } from '../db/client';
import {
  bodyCheckins,
  dietLogs,
  workoutPlans,
  workoutSessions,
  workoutSetLogs,
} from '../db/schema';

/**
 * Idempotent offline-sync writer.
 * Source of truth: docs/03_SYSTEM_ARCHITECTURE.md §5.2 and §6.
 *
 * Every row is written with `ON CONFLICT(id) DO UPDATE`, so replaying the
 * exact same batch (or retrying after a partial network failure) never
 * creates duplicates. `client_id` is always the JWT user, never the payload.
 */

const BATCH_CHUNK_SIZE = 50;

export interface SyncValidationError {
  status: 400 | 409;
  code: string;
  message: string;
}

export interface SyncWritePlan {
  queries: readonly BatchItem<'sqlite'>[];
  syncedIds: readonly string[];
}

function dedupeById<T extends { id: string }>(rows: readonly T[]): T[] {
  const byId = new Map<string, T>();
  for (const row of rows) {
    byId.set(row.id, row);
  }
  return [...byId.values()];
}

/**
 * D1 accepts a bounded number of statements per batch. Chunks still run in
 * strict FK order and every write is an idempotent upsert, so a retry after
 * a partial failure is always safe.
 */
async function executeOrdered(
  db: Database,
  queries: readonly BatchItem<'sqlite'>[],
): Promise<void> {
  for (let start = 0; start < queries.length; start += BATCH_CHUNK_SIZE) {
    const chunk = queries.slice(start, start + BATCH_CHUNK_SIZE);
    if (chunk.length === 0) {
      continue;
    }
    await db.batch(
      chunk as [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]],
    );
  }
}

/** Reject cross-account IDs and dangling session/plan references. */
export async function validateSyncOwnership(
  db: Database,
  userId: string,
  input: SyncBatchInput,
): Promise<SyncValidationError | null> {
  const sessions = dedupeById(input.sessions);
  const setLogs = dedupeById(input.setLogs);
  const dietLogRows = dedupeById(input.dietLogs);
  const checkins = dedupeById(input.checkins);

  const sessionIds = sessions.map((row) => row.id);
  const setLogIds = setLogs.map((row) => row.id);
  const dietIds = dietLogRows.map((row) => row.id);
  const checkinIds = checkins.map((row) => row.id);
  const referencedSessionIds = [
    ...new Set(setLogs.map((row) => row.sessionId)),
  ];
  const planIds = [
    ...new Set(
      sessions
        .map((row) => row.planId)
        .filter((id): id is string => typeof id === 'string'),
    ),
  ];

  // 1. Deterministic IDs must never collide with another account.
  const foreignIdChecks: readonly {
    table:
      | typeof workoutSessions
      | typeof workoutSetLogs
      | typeof dietLogs
      | typeof bodyCheckins;
    ids: readonly string[];
  }[] = [
    { table: workoutSessions, ids: sessionIds },
    { table: workoutSetLogs, ids: setLogIds },
    { table: dietLogs, ids: dietIds },
    { table: bodyCheckins, ids: checkinIds },
  ];

  for (const check of foreignIdChecks) {
    if (check.ids.length === 0) {
      continue;
    }
    const rows = await db
      .select({ id: check.table.id, clientId: check.table.clientId })
      .from(check.table)
      .where(inArray(check.table.id, [...check.ids]))
      .all();
    if (rows.some((row) => row.clientId !== userId)) {
      return {
        status: 409,
        code: 'ID_CONFLICT',
        message: 'One or more IDs already belong to another account.',
      };
    }
  }

  // 2. Every set log must point at this user's session.
  const existingSessions =
    referencedSessionIds.length === 0
      ? []
      : await db
          .select({
            id: workoutSessions.id,
            clientId: workoutSessions.clientId,
          })
          .from(workoutSessions)
          .where(inArray(workoutSessions.id, referencedSessionIds))
          .all();
  if (existingSessions.some((row) => row.clientId !== userId)) {
    return {
      status: 400,
      code: 'INVALID_SESSION_REFERENCE',
      message: 'Invalid session reference.',
    };
  }
  const knownSessionIds = new Set([
    ...sessionIds,
    ...existingSessions.map((row) => row.id),
  ]);
  if (setLogs.some((row) => !knownSessionIds.has(row.sessionId))) {
    return {
      status: 400,
      code: 'INVALID_SESSION_REFERENCE',
      message:
        'Every set log must reference a session in this batch or your account.',
    };
  }

  // 3. Optional plan references must belong to this user.
  if (planIds.length > 0) {
    const ownedPlans = await db
      .select({ id: workoutPlans.id, clientId: workoutPlans.clientId })
      .from(workoutPlans)
      .where(inArray(workoutPlans.id, planIds))
      .all();
    const ownedPlanIds = new Set(
      ownedPlans
        .filter((row) => row.clientId === userId)
        .map((row) => row.id),
    );
    if (planIds.some((id) => !ownedPlanIds.has(id))) {
      return {
        status: 400,
        code: 'INVALID_PLAN_REFERENCE',
        message: 'Invalid plan reference.',
      };
    }
  }

  return null;
}

/** Build FK-ordered upserts: sessions -> setLogs -> dietLogs -> checkins. */
export function buildSyncWritePlan(
  db: Database,
  userId: string,
  input: SyncBatchInput,
): SyncWritePlan {
  const sessions = dedupeById(input.sessions);
  const setLogs = dedupeById(input.setLogs);
  const dietLogRows = dedupeById(input.dietLogs);
  const checkins = dedupeById(input.checkins);
  const queries: BatchItem<'sqlite'>[] = [];

  for (const row of sessions) {
    queries.push(
      db
        .insert(workoutSessions)
        .values({
          id: row.id,
          clientId: userId,
          planId: row.planId ?? null,
          logDate: row.logDate,
          dayIndex: row.dayIndex,
          isLowEnergyMode: row.isLowEnergyMode ? 1 : 0,
          status: row.status,
          durationMinutes: row.durationMinutes ?? null,
          sessionNotes: row.sessionNotes ?? null,
          updatedAt: row.updatedAt ?? sql`(datetime('now'))`,
        })
        .onConflictDoUpdate({
          target: workoutSessions.id,
          set: {
            planId: row.planId ?? null,
            logDate: row.logDate,
            dayIndex: row.dayIndex,
            isLowEnergyMode: row.isLowEnergyMode ? 1 : 0,
            status: row.status,
            durationMinutes: row.durationMinutes ?? null,
            sessionNotes: row.sessionNotes ?? null,
            updatedAt: row.updatedAt ?? sql`(datetime('now'))`,
          },
        }),
    );
  }

  for (const row of setLogs) {
    const estimated1rm =
      row.estimated1rm ??
      (row.weightKg !== null &&
      row.weightKg !== undefined &&
      row.reps !== null &&
      row.reps !== undefined
        ? calculateE1rm(row.weightKg, row.reps)
        : null);
    queries.push(
      db
        .insert(workoutSetLogs)
        .values({
          id: row.id,
          sessionId: row.sessionId,
          clientId: userId,
          exerciseId: row.exerciseId,
          methodUsed: row.methodUsed,
          setNumber: row.setNumber,
          weightKg: row.weightKg ?? null,
          reps: row.reps ?? null,
          rpe: row.rpe ?? null,
          estimated1rm,
          isCompleted: row.isCompleted ? 1 : 0,
          loggedAt: row.loggedAt ?? sql`(datetime('now'))`,
        })
        .onConflictDoUpdate({
          target: workoutSetLogs.id,
          set: {
            sessionId: row.sessionId,
            exerciseId: row.exerciseId,
            methodUsed: row.methodUsed,
            setNumber: row.setNumber,
            weightKg: row.weightKg ?? null,
            reps: row.reps ?? null,
            rpe: row.rpe ?? null,
            estimated1rm,
            isCompleted: row.isCompleted ? 1 : 0,
            loggedAt: row.loggedAt ?? sql`(datetime('now'))`,
          },
        }),
    );
  }

  for (const row of dietLogRows) {
    queries.push(
      db
        .insert(dietLogs)
        .values({
          id: row.id,
          clientId: userId,
          logDate: row.logDate,
          mealSlot: row.mealSlot,
          status: row.status,
          selectedLabel: row.selectedLabel,
          caloriesKcal: row.caloriesKcal,
          proteinG: row.proteinG,
          carbsG: row.carbsG,
          fatsG: row.fatsG,
          nudgeMessage: row.nudgeMessage ?? null,
          updatedAt: row.updatedAt ?? sql`(datetime('now'))`,
        })
        .onConflictDoUpdate({
          target: dietLogs.id,
          set: {
            logDate: row.logDate,
            mealSlot: row.mealSlot,
            status: row.status,
            selectedLabel: row.selectedLabel,
            caloriesKcal: row.caloriesKcal,
            proteinG: row.proteinG,
            carbsG: row.carbsG,
            fatsG: row.fatsG,
            nudgeMessage: row.nudgeMessage ?? null,
            updatedAt: row.updatedAt ?? sql`(datetime('now'))`,
          },
        }),
    );
  }

  for (const row of checkins) {
    queries.push(
      db
        .insert(bodyCheckins)
        .values({
          id: row.id,
          clientId: userId,
          logDate: row.logDate,
          weightKg: row.weightKg,
          waistCm: row.waistCm ?? null,
          energyScore: row.energyScore ?? null,
          sleepHours: row.sleepHours ?? null,
          notes: row.notes ?? null,
        })
        .onConflictDoUpdate({
          target: bodyCheckins.id,
          set: {
            logDate: row.logDate,
            weightKg: row.weightKg,
            waistCm: row.waistCm ?? null,
            energyScore: row.energyScore ?? null,
            sleepHours: row.sleepHours ?? null,
            notes: row.notes ?? null,
          },
        }),
    );
  }

  return {
    queries,
    syncedIds: [
      ...sessions.map((row) => row.id),
      ...setLogs.map((row) => row.id),
      ...dietLogRows.map((row) => row.id),
      ...checkins.map((row) => row.id),
    ],
  };
}

export async function writeSyncBatch(
  db: Database,
  plan: SyncWritePlan,
): Promise<void> {
  await executeOrdered(db, plan.queries);
}
