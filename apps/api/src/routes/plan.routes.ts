import { Hono } from 'hono';
import { and, eq, gte } from 'drizzle-orm';
import {
  buildSafetyBanner,
  calculateBmi,
  checkProgression,
  evaluateSafetyGate,
  type SafetyGateInput,
} from '@coachos/shared';
import { getDb } from '../db/client';
import {
  clientProfiles,
  coachClients,
  dietPlans,
  users,
  workoutPlans,
  workoutSessions,
  workoutSetLogs,
} from '../db/schema';
import type { Env } from '../env';
import { errorBody } from '../lib/http';
import { requireAuth } from '../middleware/auth';
import {
  buildExerciseMeta,
  buildSessionInputs,
  loadLastWeights,
  parseDietPlan,
  parseWorkoutPlan,
} from '../services/planProgression';
import { serializeProfile } from '../services/profileView';

export const planRoutes = new Hono<Env>();

/** Active plans, personal profile, coach banner and ghost weights. */
planRoutes.get('/active', requireAuth, async (c) => {
  const user = c.get('user');
  const db = getDb(c.env.DB);

  const [profileRow, workoutRow, dietRow, activeCoach, lastWeightsByExercise] =
    await Promise.all([
      db
        .select()
        .from(clientProfiles)
        .where(eq(clientProfiles.userId, user.id))
        .get(),
      db
        .select()
        .from(workoutPlans)
        .where(
          and(
            eq(workoutPlans.clientId, user.id),
            eq(workoutPlans.isActive, 1),
          ),
        )
        .get(),
      db
        .select()
        .from(dietPlans)
        .where(
          and(eq(dietPlans.clientId, user.id), eq(dietPlans.isActive, 1)),
        )
        .get(),
      db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          coachCode: users.coachCode,
          phoneWhatsapp: users.phoneWhatsapp,
        })
        .from(coachClients)
        .innerJoin(users, eq(users.id, coachClients.coachId))
        .where(
          and(
            eq(coachClients.clientId, user.id),
            eq(coachClients.status, 'active'),
          ),
        )
        .get(),
      loadLastWeights(db, user.id),
    ]);

  const workoutPlan = workoutRow
    ? parseWorkoutPlan(workoutRow.planJson)
    : null;
  const dietPlan = dietRow ? parseDietPlan(dietRow.mealsJson) : null;

  // Recompute safety banner from CURRENT profile so coach edits / old plans cannot lose it
  let recomputedSafetyBanner: string | null = null;
  if (profileRow && workoutPlan) {
    const healthConditions = JSON.parse(profileRow.healthConditionsJson) as string[];
    const injuryFlags = JSON.parse(profileRow.injuryFlagsJson) as string[];
    const bmi = calculateBmi(profileRow.weightKg, profileRow.heightCm);
    const safety = evaluateSafetyGate({
      healthConditions: healthConditions as SafetyGateInput['healthConditions'],
      injuryFlags: injuryFlags as SafetyGateInput['injuryFlags'],
      age: profileRow.age,
      bmi,
    });
    recomputedSafetyBanner = buildSafetyBanner(safety);
  }

  return c.json({
    ok: true,
    data: {
      profile: profileRow ? serializeProfile(profileRow) : null,
      workoutPlan:
        workoutRow && workoutPlan
          ? {
              id: workoutRow.id,
              version: workoutRow.version,
              approvalStatus: workoutRow.approvalStatus,
              splitName: workoutRow.splitName,
              currentWeek: workoutRow.currentWeek,
              isDeloadWeek: workoutRow.isDeloadWeek === 1,
              coachingNotes: workoutRow.coachingNotes,
              plan: {
                ...workoutPlan,
                safetyBanner: recomputedSafetyBanner ?? workoutPlan.safetyBanner,
              },
            }
          : null,
      dietPlan:
        dietRow && dietPlan
          ? {
              id: dietRow.id,
              approvalStatus: dietRow.approvalStatus,
              lowGiMode: dietRow.lowGiMode === 1,
              plan: dietPlan,
            }
          : null,
      activeCoach: activeCoach ?? null,
      lastWeightsByExercise,
    },
  });
});

/**
 * Evaluate the trailing 14 days of set logs with the deterministic
 * progression/deload engine. Available to both clients and coaches in
 * Personal Mode; the server always binds the JWT user id.
 */
planRoutes.post('/check-progression', requireAuth, async (c) => {
  const user = c.get('user');
  const db = getDb(c.env.DB);

  const profileRow = await db
    .select()
    .from(clientProfiles)
    .where(eq(clientProfiles.userId, user.id))
    .get();
  if (!profileRow) {
    return c.json(
      errorBody(
        'ONBOARDING_REQUIRED',
        'Complete onboarding before checking progression.',
      ),
      400,
    );
  }

  const workoutRow = await db
    .select()
    .from(workoutPlans)
    .where(
      and(eq(workoutPlans.clientId, user.id), eq(workoutPlans.isActive, 1)),
    )
    .get();
  const workoutPlan = workoutRow
    ? parseWorkoutPlan(workoutRow.planJson)
    : null;
  if (!workoutRow || !workoutPlan) {
    return c.json(
      errorBody('NO_ACTIVE_PLAN', 'No active workout plan was found.'),
      400,
    );
  }

  const cutoffDate = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const [sessionRows, logRows] = await Promise.all([
    db
      .select()
      .from(workoutSessions)
      .where(
        and(
          eq(workoutSessions.clientId, user.id),
          gte(workoutSessions.logDate, cutoffDate),
        ),
      )
      .all(),
    db
      .select()
      .from(workoutSetLogs)
      .where(
        and(
          eq(workoutSetLogs.clientId, user.id),
          gte(workoutSetLogs.loggedAt, `${cutoffDate} 00:00:00`),
        ),
      )
      .all(),
  ]);

  const sessions = buildSessionInputs(
    sessionRows,
    logRows,
    buildExerciseMeta(workoutPlan),
  );

  const result = checkProgression(
    {
      experienceLevel: profileRow.experienceLevel,
      goal: profileRow.goal,
      weeksSinceLastDeload: Math.max(0, workoutRow.currentWeek - 1),
      isDeloadWeek: workoutRow.isDeloadWeek === 1,
    },
    sessions,
  );

  return c.json({
    ok: true,
    data: {
      ...result,
      windowDays: 14,
      sessionsConsidered: sessions.length,
    },
  });
});
