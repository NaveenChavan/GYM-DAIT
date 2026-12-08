import type { WorkoutSetLogSync } from '@coachos/shared';
import type { GhostWeight } from './apiTypes';

/**
 * Deterministic workout-log identifiers and low-energy display math.
 * Source of truth: docs/03_SYSTEM_ARCHITECTURE.md §6 and PRD §4.4.
 *
 * Session IDs are `${clientId}_${logDate}_d${dayIndex}` and set IDs are
 * `${sessionId}_${exerciseId}_s${setNumber}`, so retries and offline replays
 * always upsert the same D1 rows.
 */

const KG_STEP = 0.25;

/** Local calendar date, not UTC: a late-night gym session stays on its day. */
export function localIsoDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function workoutSessionId(
  clientId: string,
  logDate: string,
  dayIndex: number,
): string {
  return `${clientId}_${logDate}_d${dayIndex}`;
}

export function workoutSetLogId(
  sessionId: string,
  exerciseId: string,
  setNumber: number,
): string {
  return `${sessionId}_${exerciseId}_s${setNumber}`;
}

export function roundToQuarter(value: number): number {
  return Math.round(value / KG_STEP) * KG_STEP;
}

export function isQuarterKg(value: number): boolean {
  return Math.abs(value * 4 - Math.round(value * 4)) < 1e-9;
}

/** Low-energy / cycle mode: displayed target weight is reduced by 12%. */
export function applyRecoveryWeight(weightKg: number): number {
  return roundToQuarter(weightKg * 0.88);
}

/** Low-energy / cycle mode: target RPE drops by 1.5, never below 5.0. */
export function applyRecoveryRpe(rpe: number): number {
  return Math.max(5, Math.round((rpe - 1.5) * 2) / 2);
}

export function formatKg(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  if (Number.isInteger(value)) {
    return String(value);
  }
  return value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

export function formatRpe(value: number): string {
  return Number.isInteger(value) ? value.toFixed(1) : String(value);
}

export function parseRepRange(range: string): { min: number; max: number } {
  const [minimum, maximum] = range.split('-');
  const min = Number(minimum);
  const max = maximum === undefined ? min : Number(maximum);
  return {
    min: Number.isFinite(min) ? min : 1,
    max: Number.isFinite(max) ? max : min,
  };
}

export function workoutErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Could not save this workout.';
}

export function sortSetLogs(
  logs: readonly WorkoutSetLogSync[],
): WorkoutSetLogSync[] {
  return [...logs].sort((a, b) => a.setNumber - b.setNumber);
}

export function isExerciseComplete(
  logs: readonly WorkoutSetLogSync[],
  exerciseId: string,
  sets: number,
): boolean {
  const completed = new Set(
    logs
      .filter((log) => log.exerciseId === exerciseId && log.isCompleted)
      .map((log) => log.setNumber),
  );
  return Array.from({ length: sets }, (_, index) => index + 1).every((set) =>
    completed.has(set),
  );
}

export function ghostLabel(
  ghost: GhostWeight | null | undefined,
  lowEnergy: boolean,
): string | null {
  if (!ghost) {
    return null;
  }
  const base = `Last time ${formatKg(ghost.weightKg)} kg × ${ghost.reps}`;
  if (!lowEnergy) {
    return base;
  }
  return `${base} · Recovery target ${formatKg(applyRecoveryWeight(ghost.weightKg))} kg`;
}
