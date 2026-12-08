import { Hono } from 'hono';
import { and, eq, sql } from 'drizzle-orm';
import {
  OnboardingInputSchema,
  buildWorkoutPlan,
  calculateMacros,
} from '@coachos/shared';
import { getDb } from '../db/client';
import {
  clientProfiles,
  coachClients,
  dietPlans,
  workoutPlans,
} from '../db/schema';
import type { Env } from '../env';
import { errorBody, validationMessage } from '../lib/http';
import { requireAuth } from '../middleware/auth';
import { assembleDietPlan } from '../services/aiAssembler';
import { serializeProfile } from '../services/profileView';

export const profileRoutes = new Hono<Env>();

/**
 * Run the deterministic engines, optionally enrich the diet with the
 * constrained AI assembler, then persist profile + plans atomically.
 * Access: any authenticated user (clients and coaches in Personal Mode).
 */
profileRoutes.post('/onboarding', requireAuth, async (c) => {
  const parsed = OnboardingInputSchema.safeParse(
    await c.req.json().catch(() => null),
  );
  if (!parsed.success) {
    return c.json(
      errorBody('VALIDATION_ERROR', validationMessage(parsed.error)),
      400,
    );
  }

  const input = parsed.data;
  const user = c.get('user');
  const db = getDb(c.env.DB);

  const bmi = input.weightKg / Math.pow(input.heightCm / 100, 2);
  const macros = calculateMacros({
    gender: input.gender,
    age: input.age,
    heightCm: input.heightCm,
    weightKg: input.weightKg,
    goal: input.goal,
    daysPerWeek: input.daysPerWeek,
    dietType: input.dietType,
    budgetTier: input.budgetTier,
    healthConditions: input.healthConditions,
    injuryFlags: input.injuryFlags,
  });

  const workoutPlan = buildWorkoutPlan({
    daysPerWeek: input.daysPerWeek,
    experienceLevel: input.experienceLevel,
    goal: input.goal,
    sessionMinutes: input.sessionMinutes,
    equipment: input.equipment,
    priorityMuscles: input.priorityMuscles,
    healthConditions: input.healthConditions,
    injuryFlags: input.injuryFlags,
    age: input.age,
    bmi,
  });

  // Pregnancy blocks calorie targets entirely: no diet plan is generated.
  let dietResult: Awaited<ReturnType<typeof assembleDietPlan>> | null = null;
  if (!macros.safety.blocksCalorieTargets) {
    dietResult = await assembleDietPlan(
      {
        dailyTarget: {
          calories: macros.targetCalories,
          proteinG: macros.targetProteinG,
          carbsG: macros.targetCarbsG,
          fatsG: macros.targetFatsG,
          fiberG: macros.targetFiberG,
        },
        dietType: input.dietType,
        kitchenSetup: input.kitchenSetup,
        lowGiMode: macros.safety.lowGiMode,
        budgetTier: input.budgetTier,
        mealsPerDay: input.mealsPerDay,
        allergyFlags: input.allergyFlags,
        jainDiet: input.jainDiet,
      },
      c.env,
    );
  }

  const activeCoachLink = await db
    .select({ id: coachClients.id })
    .from(coachClients)
    .where(
      and(
        eq(coachClients.clientId, user.id),
        eq(coachClients.status, 'active'),
      ),
    )
    .get();
  const approvalStatus = activeCoachLink
    ? ('draft_pending_coach' as const)
    : ('auto_active' as const);

  const profileValues: typeof clientProfiles.$inferInsert = {
    userId: user.id,
    gender: input.gender,
    age: input.age,
    heightCm: input.heightCm,
    weightKg: input.weightKg,
    goal: input.goal,
    experienceLevel: input.experienceLevel,
    daysPerWeek: input.daysPerWeek,
    sessionMinutes: input.sessionMinutes,
    equipment: input.equipment,
    trackingMode: input.trackingMode,
    priorityMusclesJson: JSON.stringify(input.priorityMuscles),
    healthConditionsJson: JSON.stringify(
      input.healthConditions.filter((condition) => condition !== 'none'),
    ),
    injuryFlagsJson: JSON.stringify(
      input.injuryFlags.filter((injury) => injury !== 'none'),
    ),
    allergyFlagsJson: JSON.stringify(input.allergyFlags),
    medicalDisclaimerAccepted: input.medicalDisclaimerAccepted ? 1 : 0,
    medicalSafetyMode: macros.safety.mode,
    dietType: input.dietType,
    jainDiet: input.jainDiet ? 1 : 0,
    kitchenSetup: input.kitchenSetup,
    mealsPerDay: input.mealsPerDay,
    budgetTier: input.budgetTier,
    bmrKcal: macros.bmrKcal,
    tdeeKcal: macros.tdeeKcal,
    targetCalories: macros.targetCalories,
    targetProteinG: macros.targetProteinG,
    targetCarbsG: macros.targetCarbsG,
    targetFatsG: macros.targetFatsG,
    targetFiberG: macros.targetFiberG,
  };

  const workoutPlanId = crypto.randomUUID();
  const dietPlanId = crypto.randomUUID();
  const now = sql`(datetime('now'))`;

  // Mixed-table batch operations share the D1 batch item base type.
  type BatchOp = Parameters<typeof db.batch>[0][number];
  const batchOps: BatchOp[] = [];

  batchOps.push(
    db
      .update(workoutPlans)
      .set({ isActive: 0, updatedAt: now })
      .where(
        and(
          eq(workoutPlans.clientId, user.id),
          eq(workoutPlans.isActive, 1),
        ),
      ),
    db
      .update(dietPlans)
      .set({ isActive: 0, updatedAt: now })
      .where(
        and(eq(dietPlans.clientId, user.id), eq(dietPlans.isActive, 1)),
      ),
    db
      .insert(clientProfiles)
      .values(profileValues)
      .onConflictDoUpdate({
        target: clientProfiles.userId,
        set: { ...profileValues, updatedAt: now },
      }),
    db.insert(workoutPlans).values({
      id: workoutPlanId,
      clientId: user.id,
      createdBy: user.id,
      version: 1,
      isActive: 1,
      approvalStatus,
      splitName: workoutPlan.splitName,
      currentWeek: 1,
      isDeloadWeek: 0,
      planJson: JSON.stringify(workoutPlan),
      coachingNotes: workoutPlan.safetyBanner || null,
    }),
  );

  // Only insert a diet plan when one was generated (pregnancy blocks it).
  if (dietResult) {
    batchOps.push(
      db.insert(dietPlans).values({
        id: dietPlanId,
        clientId: user.id,
        createdBy: user.id,
        isActive: 1,
        approvalStatus,
        mealsJson: JSON.stringify(dietResult.plan),
        lowGiMode: dietResult.plan.lowGiMode ? 1 : 0,
      }),
    );
  }

  await db.batch(
    batchOps as [BatchOp, ...BatchOp[]],
  );

  const savedProfile = await db
    .select()
    .from(clientProfiles)
    .where(eq(clientProfiles.userId, user.id))
    .get();

  return c.json({
    ok: true,
    data: {
      profile: savedProfile ? serializeProfile(savedProfile) : null,
      workoutPlan,
      dietPlan: dietResult?.plan ?? null,
      planIds: {
        workoutPlanId,
        dietPlanId: dietResult ? dietPlanId : null,
      },
      approvalStatus,
      dietSource: dietResult?.source ?? 'none',
      dietFallbackReason:
        dietResult?.fallbackReason ??
        (macros.safety.isPregnancy
          ? 'Pregnancy: diet plan generation blocked per safety rules'
          : null),
    },
  });
});
