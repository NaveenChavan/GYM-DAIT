import { useCallback, useEffect, useState } from 'react';
import type {
  WorkoutExercise,
  WorkoutSessionSync,
  WorkoutSetLogSync,
} from '@coachos/shared';
import {
  isExerciseComplete,
  localIsoDate,
  sortSetLogs,
  workoutErrorMessage,
  workoutSessionId,
} from '../lib/workout';
import {
  readSessionSnapshot,
  writeFinishedSession,
  writeSession,
  writeSetLog,
  writeSimpleCompletion,
  type WorkoutWriteContext,
} from '../lib/workoutWrites';

/**
 * Offline-first workout session state. Every write lands in Dexie first and
 * is queued by `localDb`; the API never sees a half-saved session.
 */
export interface LogSetInput {
  exercise: WorkoutExercise;
  setNumber: number;
  weightKg: number | null;
  reps: number | null;
  rpe: number | null;
}

export interface WorkoutSessionState {
  session: WorkoutSessionSync | null;
  logs: WorkoutSetLogSync[];
  loading: boolean;
  saving: boolean;
  error: string | null;
  isLowEnergy: boolean;
  logSet: (input: LogSetInput) => Promise<boolean>;
  toggleSimpleDone: (exercise: WorkoutExercise) => Promise<boolean>;
  toggleLowEnergy: () => Promise<void>;
  finish: () => Promise<void>;
}

export function useWorkoutSession({
  clientId,
  planId,
  dayIndex,
}: {
  clientId: string | null;
  planId: string | null;
  dayIndex: number;
}): WorkoutSessionState {
  const logDate = localIsoDate();
  const sessionId = clientId
    ? workoutSessionId(clientId, logDate, dayIndex)
    : null;

  const [session, setSession] = useState<WorkoutSessionSync | null>(null);
  const [logs, setLogs] = useState<WorkoutSetLogSync[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLowEnergy, setIsLowEnergy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!sessionId) {
        setSession(null);
        setLogs([]);
        setIsLowEnergy(false);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const snapshot = await readSessionSnapshot(sessionId);
        if (cancelled) {
          return;
        }
        setSession(snapshot.session);
        setIsLowEnergy(snapshot.session?.isLowEnergyMode ?? false);
        setLogs(snapshot.logs);
      } catch (caught) {
        if (!cancelled) {
          setError(workoutErrorMessage(caught));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  function context(): WorkoutWriteContext | null {
    if (!clientId || !sessionId) {
      return null;
    }
    return {
      clientId,
      sessionId,
      planId,
      logDate,
      dayIndex,
      durationMinutes: session?.durationMinutes ?? null,
    };
  }

  const logSet = useCallback(
    async (input: LogSetInput): Promise<boolean> => {
      const writeContext = context();
      if (!writeContext) {
        return false;
      }
      setSaving(true);
      setError(null);
      try {
        const row = await writeSetLog(
          writeContext,
          input,
          isLowEnergy,
          session?.status === 'completed' ? 'completed' : 'in_progress',
        );
        setSession((previous) =>
          previous
            ? { ...previous, updatedAt: row.loggedAt ?? previous.updatedAt }
            : previous,
        );
        setLogs((previous) =>
          sortSetLogs([...previous.filter((log) => log.id !== row.id), row]),
        );
        return true;
      } catch (caught) {
        setError(workoutErrorMessage(caught));
        return false;
      } finally {
        setSaving(false);
      }
    },
    [clientId, sessionId, planId, logDate, dayIndex, session, isLowEnergy],
  );

  const toggleSimpleDone = useCallback(
    async (exercise: WorkoutExercise): Promise<boolean> => {
      const writeContext = context();
      if (!writeContext) {
        return false;
      }
      setSaving(true);
      setError(null);
      try {
        const nextDone = !isExerciseComplete(
          logs,
          exercise.exerciseId,
          exercise.sets,
        );
        const updated = await writeSimpleCompletion(
          writeContext,
          exercise,
          logs,
          isLowEnergy,
          nextDone,
        );
        const updatedIds = new Set(updated.map((row) => row.id));
        setLogs((previous) =>
          sortSetLogs([
            ...previous.filter((log) => !updatedIds.has(log.id)),
            ...updated,
          ]),
        );
        return true;
      } catch (caught) {
        setError(workoutErrorMessage(caught));
        return false;
      } finally {
        setSaving(false);
      }
    },
    [clientId, sessionId, planId, logDate, dayIndex, session, logs, isLowEnergy],
  );

  const toggleLowEnergy = useCallback(async (): Promise<void> => {
    const writeContext = context();
    if (!writeContext) {
      return;
    }
    const next = !isLowEnergy;
    setIsLowEnergy(next);
    setError(null);
    try {
      const row = await writeSession(
        writeContext,
        session?.status ?? 'in_progress',
        next,
        session?.durationMinutes ?? undefined,
      );
      setSession(row);
    } catch (caught) {
      setIsLowEnergy(!next);
      setError(workoutErrorMessage(caught));
    }
  }, [clientId, sessionId, planId, logDate, dayIndex, session, isLowEnergy]);

  const finish = useCallback(async (): Promise<void> => {
    const writeContext = context();
    if (!writeContext || logs.length === 0) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const row = await writeFinishedSession(
        writeContext,
        logs,
        isLowEnergy,
      );
      setSession(row);
    } catch (caught) {
      setError(workoutErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  }, [clientId, sessionId, planId, logDate, dayIndex, session, logs, isLowEnergy]);

  return {
    session,
    logs,
    loading,
    saving,
    error,
    isLowEnergy,
    logSet,
    toggleSimpleDone,
    toggleLowEnergy,
    finish,
  };
}
