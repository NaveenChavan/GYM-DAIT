import { and, eq, gte } from 'drizzle-orm';
import type { Database } from '../db/client';
import {
  bodyCheckins,
  dietLogs,
  workoutSessions,
} from '../db/schema';

/**
 * Traffic-light compliance engine.
 * Source of truth: docs/05_COACHING_AND_ENGINEERING_RULES.md §D.1 and
 * docs/04_STEP_BY_STEP_IMPLEMENTATION_ROADMAP.md Task 2.4.
 *
 * `new` always wins during the 48-hour grace period so a Day-1 client can
 * never be marked red. After that, four days without a single row across
 * workouts, diet logs and check-ins is a drop-off risk. Green requires both
 * the workout and meal thresholds; everything else is yellow.
 */

export type ComplianceStatus = 'new' | 'green' | 'yellow' | 'red';

export interface ComplianceProfile {
  daysPerWeek: number;
  mealsPerDay: number;
}

export interface ComplianceResult {
  status: ComplianceStatus;
  reason: string;
  linkedAt: string;
  hoursSinceLinked: number;
  windowDays: number;
  workoutsCompleted: number;
  workoutsExpected: number;
  workoutPercent: number;
  mealsLogged: number;
  mealsExpected: number;
  mealPercent: number;
  lastActivityDate: string | null;
}

const HOUR_MS = 60 * 60 * 1000;
const NEW_GRACE_HOURS = 48;
const GREEN_WORKOUT_PERCENT = 75;
const GREEN_MEAL_PERCENT = 70;

function parseDbTimestamp(value: string): Date {
  const normalized = value.includes('T')
    ? value
    : `${value.replace(' ', 'T')}Z`;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function isoDateDaysAgo(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * HOUR_MS)
    .toISOString()
    .slice(0, 10);
}

function percent(completed: number, expected: number): number {
  return expected <= 0
    ? 0
    : Math.min(100, Math.round((completed / expected) * 100));
}

function maxDate(values: readonly string[]): string | null {
  let latest: string | null = null;
  for (const value of values) {
    if (latest === null || value > latest) {
      latest = value;
    }
  }
  return latest;
}

export async function computeCompliance(
  db: Database,
  clientId: string,
  linkedAtRaw: string,
  profile: ComplianceProfile | null,
): Promise<ComplianceResult> {
  const linkedAt = parseDbTimestamp(linkedAtRaw);
  const hoursSinceLinked = Math.max(
    0,
    (Date.now() - linkedAt.getTime()) / HOUR_MS,
  );
  const windowDays = Math.max(
    1,
    Math.min(7, Math.floor(hoursSinceLinked / 24)),
  );
  const windowStart = isoDateDaysAgo(windowDays - 1);
  const today = isoDateDaysAgo(0);
  // Today plus the three prior calendar days = four days of activity.
  const activityCutoff = isoDateDaysAgo(3);

  const [sessionRows, dietRows, checkinRows] = await Promise.all([
    db
      .select({
        logDate: workoutSessions.logDate,
        status: workoutSessions.status,
      })
      .from(workoutSessions)
      .where(
        and(
          eq(workoutSessions.clientId, clientId),
          gte(workoutSessions.logDate, windowStart),
        ),
      )
      .all(),
    db
      .select({
        logDate: dietLogs.logDate,
        status: dietLogs.status,
        mealSlot: dietLogs.mealSlot,
      })
      .from(dietLogs)
      .where(
        and(
          eq(dietLogs.clientId, clientId),
          gte(dietLogs.logDate, windowStart),
        ),
      )
      .all(),
    db
      .select({ logDate: bodyCheckins.logDate })
      .from(bodyCheckins)
      .where(
        and(
          eq(bodyCheckins.clientId, clientId),
          gte(bodyCheckins.logDate, windowStart),
        ),
      )
      .all(),
  ]);

  const workoutsCompleted = sessionRows.filter(
    (row) =>
      row.status === 'completed' &&
      row.logDate >= windowStart &&
      row.logDate <= today,
  ).length;
  const mealsLogged = dietRows.filter(
    (row) =>
      (row.status === 'eaten' || row.status === 'swapped') &&
      row.mealSlot !== 'unplanned' &&
      row.logDate >= windowStart &&
      row.logDate <= today,
  ).length;

  const workoutsExpected = profile
    ? Math.max(
        1,
        Math.round((profile.daysPerWeek * windowDays) / 7),
      )
    : 0;
  const mealsExpected = profile ? profile.mealsPerDay * windowDays : 0;
  const workoutPercent = percent(workoutsCompleted, workoutsExpected);
  const mealPercent = percent(mealsLogged, mealsExpected);
  const lastActivityDate = maxDate([
    ...sessionRows.map((row) => row.logDate),
    ...dietRows.map((row) => row.logDate),
    ...checkinRows.map((row) => row.logDate),
  ]);

  const base = {
    linkedAt: linkedAtRaw,
    hoursSinceLinked: Math.round(hoursSinceLinked * 10) / 10,
    windowDays,
    workoutsCompleted,
    workoutsExpected,
    workoutPercent,
    mealsLogged,
    mealsExpected,
    mealPercent,
    lastActivityDate,
  };

  if (hoursSinceLinked < NEW_GRACE_HOURS) {
    return {
      ...base,
      status: 'new',
      reason: 'Linked less than 48 hours ago.',
    };
  }

  if (!profile) {
    return {
      ...base,
      status: 'yellow',
      reason: 'Client has not completed onboarding yet.',
    };
  }

  const hasRecentActivity =
    sessionRows.some((row) => row.logDate >= activityCutoff) ||
    dietRows.some((row) => row.logDate >= activityCutoff) ||
    checkinRows.some((row) => row.logDate >= activityCutoff);

  if (!hasRecentActivity) {
    return {
      ...base,
      status: 'red',
      reason: 'No workout, diet or check-in activity in the last 4 days.',
    };
  }

  if (
    workoutPercent >= GREEN_WORKOUT_PERCENT &&
    mealPercent >= GREEN_MEAL_PERCENT
  ) {
    return {
      ...base,
      status: 'green',
      reason: 'On track for workouts and meals.',
    };
  }

  return {
    ...base,
    status: 'yellow',
    reason: 'Behind on workouts or meal compliance.',
  };
}
