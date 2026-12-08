import { and, eq, sql } from 'drizzle-orm';
import type {
  AllergyFlag,
  DietPlanJSON,
  SafetyGateInput,
  SafetyGateResult,
  WorkoutPlanJSON,
} from '@coachos/shared';
import type { Database } from '../db/client';
import {
  clientProfiles,
  dietPlans,
  workoutPlans,
} from '../db/schema';
import {
  calculateBmi,
  evaluateSafetyGate,
  getCalorieFloor,
  validateDietPlanSafety,
  validateWorkoutPlanSafety,
} from '@coachos/shared';

/**
 * Coach plan overrides. The server always re-validates with the shared Zod
 * contracts before saving, sets `coach_approved`, and bumps the workout
 * version so the client's next hydration pulls the edit.
 */

export type PlanPushResult =
  | {
      ok: true;
      data: {
        id: string;
        version?: number;
        approvalStatus: 'coach_approved';
      };
    }
  | {
      ok: false;
      status: 400 | 404;
      code: string;
      message: string;
    };

async function getClientSafety(
  db: Database,
  clientId: string,
): Promise<{ profile: typeof clientProfiles.$inferSelect | null; safety: SafetyGateResult; allergyFlags: string[]; jainDiet: boolean }> {
  const profile = await db
    .select()
    .from(clientProfiles)
    .where(eq(clientProfiles.userId, clientId))
    .get();

  if (!profile) {
    return {
      profile: null,
      safety: evaluateSafetyGate({ healthConditions: [], injuryFlags: [], age: 30, bmi: 22 }),
      allergyFlags: [],
      jainDiet: false,
    };
  }

  const healthConditions = JSON.parse(profile.healthConditionsJson) as string[];
  const injuryFlags = JSON.parse(profile.injuryFlagsJson) as string[];
  const allergyFlags = JSON.parse(profile.allergyFlagsJson) as string[];
  const bmi = calculateBmi(profile.weightKg, profile.heightCm);

  const safety = evaluateSafetyGate({
    healthConditions: healthConditions as SafetyGateInput['healthConditions'],
    injuryFlags: injuryFlags as SafetyGateInput['injuryFlags'],
    age: profile.age,
    bmi,
  });

  return { profile, safety, allergyFlags, jainDiet: profile.jainDiet === 1 };
}

export async function pushWorkoutPlan(
  db: Database,
  clientId: string,
  plan: WorkoutPlanJSON,
  coachingNotes: string | null | undefined,
): Promise<PlanPushResult> {
  const row = await db
    .select()
    .from(workoutPlans)
    .where(
      and(
        eq(workoutPlans.clientId, clientId),
        eq(workoutPlans.isActive, 1),
      ),
    )
    .get();
  if (!row) {
    return {
      ok: false,
      status: 404,
      code: 'NO_ACTIVE_PLAN',
      message: 'Client has no active workout plan to edit.',
    };
  }

  // Fetch client safety profile
  const { safety } = await getClientSafety(db, clientId);

  const workoutViolation = validateWorkoutPlanSafety(plan, safety);
  if (workoutViolation) {
    return {
      ok: false,
      status: 400,
      code: workoutViolation.code,
      message: workoutViolation.message,
    };
  }

  const version = row.version + 1;
  await db
    .update(workoutPlans)
    .set({
      planJson: JSON.stringify(plan),
      splitName: plan.splitName,
      approvalStatus: 'coach_approved',
      version,
      coachingNotes:
        coachingNotes === undefined ? row.coachingNotes : coachingNotes,
      updatedAt: sql`(datetime('now'))`,
    })
    .where(eq(workoutPlans.id, row.id));

  return {
    ok: true,
    data: { id: row.id, version, approvalStatus: 'coach_approved' },
  };
}

export async function pushDietPlan(
  db: Database,
  clientId: string,
  plan: DietPlanJSON,
): Promise<PlanPushResult> {
  const row = await db
    .select()
    .from(dietPlans)
    .where(
      and(eq(dietPlans.clientId, clientId), eq(dietPlans.isActive, 1)),
    )
    .get();
  if (!row) {
    return {
      ok: false,
      status: 404,
      code: 'NO_ACTIVE_DIET_PLAN',
      message: 'Client has no active diet plan to edit.',
    };
  }

  // Fetch client safety profile
  const { profile, safety, allergyFlags, jainDiet } = await getClientSafety(db, clientId);

  const dietViolation = validateDietPlanSafety(plan, {
    safety,
    calorieFloorKcal: getCalorieFloor(profile?.gender ?? 'other'),
    tdeeKcal: profile?.tdeeKcal ?? 0,
    allergyFlags: allergyFlags as AllergyFlag[],
    jainDiet,
  });
  if (dietViolation) {
    return {
      ok: false,
      status: 400,
      code: dietViolation.code,
      message: dietViolation.message,
    };
  }

  await db
    .update(dietPlans)
    .set({
      mealsJson: JSON.stringify(plan),
      lowGiMode: plan.lowGiMode ? 1 : 0,
      approvalStatus: 'coach_approved',
      updatedAt: sql`(datetime('now'))`,
    })
    .where(eq(dietPlans.id, row.id));

  return {
    ok: true,
    data: { id: row.id, approvalStatus: 'coach_approved' },
  };
}
