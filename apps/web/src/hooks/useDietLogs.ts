import { useCallback, useEffect, useState } from 'react';
import {
  buildDietNudge,
  type DailyNutritionTarget,
  type DietLogSync,
  type DietMeal,
  type MealOption,
  type UnplannedMealPreset,
} from '@coachos/shared';
import { localDb, saveDietLog } from '../db/localDb';
import { workoutErrorMessage } from '../lib/workout';

/**
 * Dexie-first Diet Lite state. Planned meal IDs are deterministic
 * `${clientId}_${logDate}_${mealSlot}`; unplanned extras use a UUID suffix.
 */

export interface ConsumedMacros {
  calories: number;
  proteinG: number;
}

export function consumedMacros(logs: readonly DietLogSync[]): ConsumedMacros {
  return logs.reduce<ConsumedMacros>(
    (total, log) =>
      log.status === 'skipped'
        ? total
        : {
            calories: total.calories + log.caloriesKcal,
            proteinG: total.proteinG + log.proteinG,
          },
    { calories: 0, proteinG: 0 },
  );
}

function sortLogs(logs: DietLogSync[]): DietLogSync[] {
  return [...logs].sort((left, right) => left.id.localeCompare(right.id));
}

function unplannedId(clientId: string, logDate: string): string {
  const suffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  return `${clientId}_${logDate}_unplanned_${suffix}`;
}

export function useDietLogs({
  clientId,
  logDate,
}: {
  clientId: string | null;
  logDate: string;
}) {
  const [logs, setLogs] = useState<DietLogSync[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingSlot, setSavingSlot] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!clientId) {
        setLogs([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const rows = await localDb.dietLogs
          .where('logDate')
          .equals(logDate)
          .toArray();
        if (!cancelled) {
          setLogs(sortLogs(rows.filter((row) => row.clientId === clientId)));
        }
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
  }, [clientId, logDate]);

  const saveMeal = useCallback(
    async (
      meal: DietMeal,
      status: 'eaten' | 'swapped' | 'skipped',
      option?: MealOption,
    ): Promise<boolean> => {
      if (!clientId) {
        return false;
      }
      const selected = option ?? meal.primary;
      const skipped = status === 'skipped';
      setSavingSlot(meal.mealSlot);
      setError(null);
      try {
        const row: DietLogSync = {
          id: `${clientId}_${logDate}_${meal.mealSlot}`,
          clientId,
          logDate,
          mealSlot: meal.mealSlot,
          status,
          selectedLabel: selected.label,
          caloriesKcal: skipped ? 0 : selected.calories,
          proteinG: skipped ? 0 : selected.proteinG,
          carbsG: skipped ? 0 : selected.carbsG,
          fatsG: skipped ? 0 : selected.fatsG,
          nudgeMessage: null,
          updatedAt: new Date().toISOString(),
        };
        await saveDietLog(row);
        setLogs((previous) =>
          sortLogs([...previous.filter((log) => log.id !== row.id), row]),
        );
        return true;
      } catch (caught) {
        setError(workoutErrorMessage(caught));
        return false;
      } finally {
        setSavingSlot(null);
      }
    },
    [clientId, logDate],
  );

  const logUnplanned = useCallback(
    async (
      preset: UnplannedMealPreset,
      target: DailyNutritionTarget,
    ) => {
      if (!clientId) {
        return null;
      }
      setSavingSlot('unplanned');
      setError(null);
      try {
        const consumed = consumedMacros(logs);
        const nudge = buildDietNudge({
          unplannedCalories: preset.calories,
          unplannedProteinG: preset.proteinG,
          remainingCaloriesBeforeMeal: Math.max(
            0,
            target.calories - consumed.calories,
          ),
          remainingProteinG: Math.max(
            0,
            target.proteinG - consumed.proteinG,
          ),
          presetId: preset.id,
        });
        const row: DietLogSync = {
          id: unplannedId(clientId, logDate),
          clientId,
          logDate,
          mealSlot: 'unplanned',
          status: 'extra',
          selectedLabel: preset.label,
          caloriesKcal: preset.calories,
          proteinG: preset.proteinG,
          carbsG: 0,
          fatsG: 0,
          nudgeMessage: nudge.message,
          updatedAt: new Date().toISOString(),
        };
        await saveDietLog(row);
        setLogs((previous) => sortLogs([...previous, row]));
        return nudge;
      } catch (caught) {
        setError(workoutErrorMessage(caught));
        return null;
      } finally {
        setSavingSlot(null);
      }
    },
    [clientId, logDate, logs],
  );

  return {
    logs,
    loading,
    savingSlot,
    error,
    saveMeal,
    logUnplanned,
  };
}
