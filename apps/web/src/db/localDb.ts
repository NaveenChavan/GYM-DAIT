import Dexie, { type Table } from 'dexie';
import type {
  BodyCheckinSync,
  DietLogSync,
  SyncBatchInput,
  WorkoutSessionSync,
  WorkoutSetLogSync,
} from '@coachos/shared';
import {
  getAuthToken,
  sendSyncBatch,
} from '../lib/apiClient';

/**
 * Offline-first IndexedDB store.
 * Source of truth: docs/03_SYSTEM_ARCHITECTURE.md §5–§6 and
 * docs/04_STEP_BY_STEP_IMPLEMENTATION_ROADMAP.md Task 3.1.
 *
 * Logs use the same deterministic IDs as D1. The sync queue keeps only the
 * latest payload per entity, so replays remain idempotent. Logout wipes every
 * table before the JWT is cleared.
 */

export type PlanCacheKey =
  | 'profile'
  | 'workoutPlan'
  | 'dietPlan'
  | 'lastWeightsByExercise'
  | 'history'
  | 'progression';

export interface PlanCacheRow {
  key: PlanCacheKey;
  value: unknown;
  updatedAt: string;
}

interface QueueBase {
  id?: number;
  entityId: string;
  queuedAt: string;
}

export type SyncQueueRow =
  | (QueueBase & {
      entity: 'workout_session';
      payload: WorkoutSessionSync;
    })
  | (QueueBase & {
      entity: 'workout_set_log';
      payload: WorkoutSetLogSync;
    })
  | (QueueBase & { entity: 'diet_log'; payload: DietLogSync })
  | (QueueBase & { entity: 'body_checkin'; payload: BodyCheckinSync });

export type SyncQueueInput =
  | {
      entity: 'workout_session';
      entityId: string;
      payload: WorkoutSessionSync;
    }
  | {
      entity: 'workout_set_log';
      entityId: string;
      payload: WorkoutSetLogSync;
    }
  | { entity: 'diet_log'; entityId: string; payload: DietLogSync }
  | { entity: 'body_checkin'; entityId: string; payload: BodyCheckinSync };

class CoachOsDatabase extends Dexie {
  planCache!: Table<PlanCacheRow, PlanCacheKey>;
  workoutSessions!: Table<WorkoutSessionSync, string>;
  workoutSetLogs!: Table<WorkoutSetLogSync, string>;
  dietLogs!: Table<DietLogSync, string>;
  bodyCheckins!: Table<BodyCheckinSync, string>;
  syncQueue!: Table<SyncQueueRow, number>;

  constructor() {
    super('coachos-db');
    this.version(1).stores({
      planCache: 'key, updatedAt',
      workoutSessions: 'id, logDate, status',
      workoutSetLogs: 'id, sessionId, exerciseId, loggedAt',
      dietLogs: 'id, logDate, mealSlot, status',
      bodyCheckins: 'id, logDate',
      syncQueue: '++id, &[entity+entityId], entity, queuedAt',
    });
  }
}

export const localDb = new CoachOsDatabase();

export interface PlanCacheInput {
  profile: unknown;
  workoutPlan: unknown;
  dietPlan: unknown;
  lastWeightsByExercise: unknown;
}

/** Replace the cached hydration snapshot from `GET /api/plans/active`. */
export async function cacheActivePlans(
  input: PlanCacheInput,
): Promise<void> {
  const updatedAt = new Date().toISOString();
  await localDb.planCache.bulkPut([
    { key: 'profile', value: input.profile, updatedAt },
    { key: 'workoutPlan', value: input.workoutPlan, updatedAt },
    { key: 'dietPlan', value: input.dietPlan, updatedAt },
    {
      key: 'lastWeightsByExercise',
      value: input.lastWeightsByExercise,
      updatedAt,
    },
  ]);
}

export async function readCachedValue<T>(
  key: PlanCacheKey,
): Promise<T | null> {
  const row = await localDb.planCache.get(key);
  return row ? (row.value as T) : null;
}

/** Cache a non-plan snapshot such as progress history or deload status. */
export async function cacheValue(
  key: PlanCacheKey,
  value: unknown,
): Promise<void> {
  await localDb.planCache.put({
    key,
    value,
    updatedAt: new Date().toISOString(),
  });
}

async function enqueueSync(input: SyncQueueInput): Promise<void> {
  await localDb.transaction('rw', localDb.syncQueue, async () => {
    await localDb.syncQueue
      .where('[entity+entityId]')
      .equals([input.entity, input.entityId])
      .delete();
    await localDb.syncQueue.add({
      ...input,
      queuedAt: new Date().toISOString(),
    });
  });
}

export async function saveWorkoutSession(
  row: WorkoutSessionSync,
): Promise<void> {
  await localDb.workoutSessions.put(row);
  await enqueueSync({
    entity: 'workout_session',
    entityId: row.id,
    payload: row,
  });
}

export async function saveWorkoutSetLog(
  row: WorkoutSetLogSync,
): Promise<void> {
  await localDb.workoutSetLogs.put(row);
  await enqueueSync({
    entity: 'workout_set_log',
    entityId: row.id,
    payload: row,
  });
}

export async function saveDietLog(row: DietLogSync): Promise<void> {
  await localDb.dietLogs.put(row);
  await enqueueSync({
    entity: 'diet_log',
    entityId: row.id,
    payload: row,
  });
}

export async function saveBodyCheckin(
  row: BodyCheckinSync,
): Promise<void> {
  await localDb.bodyCheckins.put(row);
  await enqueueSync({
    entity: 'body_checkin',
    entityId: row.id,
    payload: row,
  });
}

export interface FlushResult {
  synced: number;
  pending: number;
  error: string | null;
}

let flushing = false;

/** Send every queued row as one ordered batch, then clear the sent rows. */
export async function flushSyncQueue(): Promise<FlushResult> {
  const pendingBefore = await localDb.syncQueue.count();
  if (flushing) {
    return { synced: 0, pending: pendingBefore, error: null };
  }
  if (!getAuthToken()) {
    return { synced: 0, pending: pendingBefore, error: null };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { synced: 0, pending: pendingBefore, error: null };
  }

  flushing = true;
  try {
    const rows = await localDb.syncQueue.orderBy('id').toArray();
    if (rows.length === 0) {
      return { synced: 0, pending: 0, error: null };
    }

    const batch: SyncBatchInput = {
      sessions: [],
      setLogs: [],
      dietLogs: [],
      checkins: [],
    };
    for (const row of rows) {
      switch (row.entity) {
        case 'workout_session':
          batch.sessions.push(row.payload);
          break;
        case 'workout_set_log':
          batch.setLogs.push(row.payload);
          break;
        case 'diet_log':
          batch.dietLogs.push(row.payload);
          break;
        case 'body_checkin':
          batch.checkins.push(row.payload);
          break;
      }
    }

    await sendSyncBatch(batch);
    const sentIds = rows
      .map((row) => row.id)
      .filter((id): id is number => typeof id === 'number');
    await localDb.syncQueue.bulkDelete(sentIds);
    const pending = await localDb.syncQueue.count();
    return { synced: sentIds.length, pending, error: null };
  } catch (error) {
    return {
      synced: 0,
      pending: await localDb.syncQueue.count(),
      error:
        error instanceof Error ? error.message : 'Could not sync changes.',
    };
  } finally {
    flushing = false;
  }
}

let workerStarted = false;

/**
 * Flush every 30 seconds while online, plus immediately on reconnect.
 * Returns a cleanup function for React StrictMode.
 */
export function startSyncWorker(): () => void {
  if (workerStarted) {
    return () => undefined;
  }
  workerStarted = true;
  let stopped = false;

  const run = () => {
    if (!stopped) {
      void flushSyncQueue();
    }
  };
  const interval = window.setInterval(run, 30_000);
  window.addEventListener('online', run);
  run();

  return () => {
    stopped = true;
    window.clearInterval(interval);
    window.removeEventListener('online', run);
    workerStarted = false;
  };
}

/** Clear every table. Must only be called from `logout()`. */
export async function wipeAllTables(): Promise<void> {
  await localDb.transaction('rw', localDb.tables, async () => {
    for (const table of localDb.tables) {
      await table.clear();
    }
  });
}
