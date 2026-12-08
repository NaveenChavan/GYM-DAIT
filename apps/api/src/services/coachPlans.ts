import { and, eq, sql } from 'drizzle-orm';
import type { DietPlanJSON, WorkoutPlanJSON } from '@coachos/shared';
import type { Database } from '../db/client';
import { dietPlans, workoutPlans } from '../db/schema';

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
      status: 404;
      code: string;
      message: string;
    };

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
