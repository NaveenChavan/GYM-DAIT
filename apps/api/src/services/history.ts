import { and, asc, desc, eq, gte } from 'drizzle-orm';
import { calculateE1rm } from '@coachos/shared';
import type { Database } from '../db/client';
import {
  bodyCheckins,
  clientProfiles,
  dietLogs,
  workoutSessions,
  workoutSetLogs,
} from '../db/schema';

/**
 * Trailing-window Progress data.
 * Source of truth: docs/04_STEP_BY_STEP_IMPLEMENTATION_ROADMAP.md Task 2.3.
 *
 * Returns sessions with their sets, per-exercise E1RM series, the 7-day
 * rolling bodyweight average and 7-day workout/diet adherence percentages.
 */

type SetLogRow = typeof workoutSetLogs.$inferSelect;

function isoDateDaysAgo(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

function shiftIsoDate(date: string, deltaDays: number): string {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  parsed.setUTCDate(parsed.getUTCDate() + deltaDays);
  return parsed.toISOString().slice(0, 10);
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function percent(completed: number, planned: number): number {
  return planned <= 0
    ? 0
    : Math.min(100, Math.round((completed / planned) * 100));
}

export async function buildHistory(
  db: Database,
  userId: string,
  days: number,
) {
  const cutoff = isoDateDaysAgo(days - 1);
  const checkinLookback = isoDateDaysAgo(days + 5);
  const sevenDayCutoff = isoDateDaysAgo(6);

  const [profile, sessionRows, logRows, dietRows, checkinRows] =
    await Promise.all([
      db
        .select()
        .from(clientProfiles)
        .where(eq(clientProfiles.userId, userId))
        .get(),
      db
        .select()
        .from(workoutSessions)
        .where(
          and(
            eq(workoutSessions.clientId, userId),
            gte(workoutSessions.logDate, cutoff),
          ),
        )
        .orderBy(desc(workoutSessions.logDate))
        .all(),
      db
        .select()
        .from(workoutSetLogs)
        .where(
          and(
            eq(workoutSetLogs.clientId, userId),
            gte(workoutSetLogs.loggedAt, `${cutoff} 00:00:00`),
          ),
        )
        .orderBy(asc(workoutSetLogs.loggedAt))
        .all(),
      db
        .select()
        .from(dietLogs)
        .where(
          and(
            eq(dietLogs.clientId, userId),
            gte(dietLogs.logDate, cutoff),
          ),
        )
        .all(),
      db
        .select()
        .from(bodyCheckins)
        .where(
          and(
            eq(bodyCheckins.clientId, userId),
            gte(bodyCheckins.logDate, checkinLookback),
          ),
        )
        .orderBy(asc(bodyCheckins.logDate))
        .all(),
    ]);

  const setsBySession = new Map<string, SetLogRow[]>();
  for (const log of logRows) {
    const bucket = setsBySession.get(log.sessionId);
    if (bucket) {
      bucket.push(log);
    } else {
      setsBySession.set(log.sessionId, [log]);
    }
  }

  const sessions = sessionRows.map((session) => ({
    id: session.id,
    logDate: session.logDate,
    dayIndex: session.dayIndex,
    isLowEnergyMode: session.isLowEnergyMode === 1,
    status: session.status,
    durationMinutes: session.durationMinutes,
    sessionNotes: session.sessionNotes,
    sets: [...(setsBySession.get(session.id) ?? [])]
      .sort(
        (left, right) =>
          left.exerciseId.localeCompare(right.exerciseId) ||
          left.setNumber - right.setNumber,
      )
      .map((log) => ({
        id: log.id,
        exerciseId: log.exerciseId,
        methodUsed: log.methodUsed,
        setNumber: log.setNumber,
        weightKg: log.weightKg,
        reps: log.reps,
        rpe: log.rpe,
        estimated1rm: log.estimated1rm,
        isCompleted: log.isCompleted === 1,
        loggedAt: log.loggedAt,
      })),
  }));

  const sessionDateById = new Map(
    sessionRows.map((session) => [session.id, session.logDate]),
  );
  const bestBySessionExercise = new Map<
    string,
    { exerciseId: string; date: string; e1rm: number }
  >();
  for (const log of logRows) {
    if (
      log.isCompleted !== 1 ||
      log.weightKg === null ||
      log.reps === null
    ) {
      continue;
    }
    const e1rm = calculateE1rm(log.weightKg, log.reps);
    if (e1rm <= 0) {
      continue;
    }
    const key = `${log.sessionId}|${log.exerciseId}`;
    const existing = bestBySessionExercise.get(key);
    if (!existing || e1rm > existing.e1rm) {
      bestBySessionExercise.set(key, {
        exerciseId: log.exerciseId,
        date: sessionDateById.get(log.sessionId) ?? log.loggedAt.slice(0, 10),
        e1rm,
      });
    }
  }

  const pointsByExercise = new Map<
    string,
    { date: string; e1rm: number }[]
  >();
  for (const point of bestBySessionExercise.values()) {
    const bucket = pointsByExercise.get(point.exerciseId);
    const entry = { date: point.date, e1rm: point.e1rm };
    if (bucket) {
      bucket.push(entry);
    } else {
      pointsByExercise.set(point.exerciseId, [entry]);
    }
  }

  const e1rmSeries = [...pointsByExercise.entries()]
    .map(([exerciseId, points]) => ({
      exerciseId,
      points: points.sort((left, right) =>
        left.date.localeCompare(right.date),
      ),
    }))
    .sort((left, right) => left.exerciseId.localeCompare(right.exerciseId));

  const bodyweight = checkinRows
    .filter((checkin) => checkin.logDate >= cutoff)
    .map((checkin) => {
      const windowStart = shiftIsoDate(checkin.logDate, -6);
      const window = checkinRows.filter(
        (candidate) =>
          candidate.logDate >= windowStart &&
          candidate.logDate <= checkin.logDate,
      );
      const average =
        window.reduce((sum, candidate) => sum + candidate.weightKg, 0) /
        Math.max(1, window.length);
      return {
        date: checkin.logDate,
        weightKg: checkin.weightKg,
        rolling7DayAvg: round2(average),
      };
    });

  const recentSessions = sessionRows.filter(
    (session) => session.logDate >= sevenDayCutoff,
  );
  const workoutsCompleted = recentSessions.filter(
    (session) => session.status === 'completed',
  ).length;
  const workoutsPlanned = profile?.daysPerWeek ?? 0;
  const recentDiet = dietRows.filter((log) => log.logDate >= sevenDayCutoff);
  const mealsLogged = recentDiet.filter(
    (log) => log.status === 'eaten' || log.status === 'swapped',
  ).length;
  const mealsPlanned = profile ? profile.mealsPerDay * 7 : 0;

  return {
    windowDays: days,
    sessions,
    e1rmSeries,
    bodyweight,
    adherence: {
      windowDays: 7,
      workoutsCompleted,
      workoutsPlanned,
      workoutPercent: profile
        ? percent(workoutsCompleted, workoutsPlanned)
        : null,
      mealsLogged,
      mealsPlanned,
      dietPercent: profile ? percent(mealsLogged, mealsPlanned) : null,
    },
    serverTimestamp: new Date().toISOString(),
  };
}
