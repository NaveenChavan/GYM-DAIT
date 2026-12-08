import type {
  DietPlanJSON,
  WorkoutPlanJSON,
} from '../schemas';
import type { AllergyFlag } from '../schemas/onboarding.schema';
import {
  INDIAN_FOODS,
  type IndianFoodSeed,
} from '../data/indianFoods.seed';
import {
  EXERCISES,
  type ExerciseSeed,
} from '../data/exercises.seed';
import type { SafetyGateResult } from './safetyGate';

/**
 * Deterministic re-validation for coach-authored plan edits.
 *
 * The server never trusts a coach-submitted plan: every edit is run through
 * these helpers against the client's current safety gate result and dietary
 * flags before it is persisted.
 */

export interface SafetyViolation {
  code: 'SAFETY_VIOLATION';
  message: string;
}

const FOOD_BY_ID = new Map<string, IndianFoodSeed>(
  INDIAN_FOODS.map((food) => [food.id, food]),
);

const EXERCISE_BY_ID = new Map<string, ExerciseSeed>(
  EXERCISES.map((exercise) => [exercise.id, exercise]),
);

export function validateWorkoutPlanSafety(
  plan: WorkoutPlanJSON,
  safety: SafetyGateResult,
): SafetyViolation | null {
  const bannedMethods = new Set(safety.bannedMethods);

  for (const day of plan.days) {
    for (const exercise of day.exercises) {
      if (bannedMethods.has(exercise.method)) {
        return {
          code: 'SAFETY_VIOLATION',
          message: `Method "${exercise.method}" is not allowed for this client's medical profile (${safety.mode}).`,
        };
      }

      if (safety.rpeCap !== null && exercise.targetRpe > safety.rpeCap) {
        return {
          code: 'SAFETY_VIOLATION',
          message: `Exercise "${exercise.name}" has target RPE ${exercise.targetRpe} which exceeds the safety cap of ${safety.rpeCap}.`,
        };
      }

      const exerciseSeed = EXERCISE_BY_ID.get(exercise.exerciseId);
      if (exerciseSeed) {
        for (const injury of safety.activeInjuryFlags) {
          if (exerciseSeed.contraindicatedInjuries.includes(injury)) {
            return {
              code: 'SAFETY_VIOLATION',
              message: `Exercise "${exercise.name}" is contraindicated for ${injury} injury.`,
            };
          }
        }
      }
    }
  }

  return null;
}

export interface DietSafetyContext {
  safety: SafetyGateResult;
  /** Gender-specific daily calorie floor (see `CALORIE_FLOORS`). */
  calorieFloorKcal: number;
  /** Current maintenance TDEE used to detect deficits. */
  tdeeKcal: number;
  allergyFlags: readonly AllergyFlag[];
  jainDiet: boolean;
}

function findAllergenViolation(
  plan: DietPlanJSON,
  allergyFlags: readonly AllergyFlag[],
): SafetyViolation | null {
  if (allergyFlags.length === 0) return null;
  const allergenSet = new Set<string>(allergyFlags);

  const checkItems = (
    items: readonly { foodId: string }[],
    label: string,
  ): SafetyViolation | null => {
    for (const item of items) {
      const food = FOOD_BY_ID.get(item.foodId);
      if (!food) continue;
      for (const allergen of food.allergens) {
        if (allergenSet.has(allergen)) {
          return {
            code: 'SAFETY_VIOLATION',
            message: `Meal "${label}" contains "${food.name}" which has allergen "${allergen}" that the client must avoid.`,
          };
        }
      }
    }
    return null;
  };

  for (const meal of plan.meals) {
    const primary = checkItems(meal.primary.items, `${meal.slotLabel} (primary)`);
    if (primary) return primary;

    for (const swap of meal.swaps) {
      const swapCheck = checkItems(swap.items, `${meal.slotLabel} (swap)`);
      if (swapCheck) return swapCheck;
    }
  }

  return null;
}

function findJainViolation(plan: DietPlanJSON): SafetyViolation | null {
  const checkItems = (
    items: readonly { foodId: string }[],
    label: string,
  ): SafetyViolation | null => {
    for (const item of items) {
      const food = FOOD_BY_ID.get(item.foodId);
      if (food && !food.jainSafe) {
        return {
          code: 'SAFETY_VIOLATION',
          message: `Meal "${label}" contains "${food.name}" which is not Jain-safe.`,
        };
      }
    }
    return null;
  };

  for (const meal of plan.meals) {
    const primary = checkItems(meal.primary.items, `${meal.slotLabel} (primary)`);
    if (primary) return primary;

    for (const swap of meal.swaps) {
      const swapCheck = checkItems(swap.items, `${meal.slotLabel} (swap)`);
      if (swapCheck) return swapCheck;
    }
  }

  return null;
}

export function validateDietPlanSafety(
  plan: DietPlanJSON,
  context: DietSafetyContext,
): SafetyViolation | null {
  const { safety } = context;

  if (safety.blocksCalorieTargets) {
    return {
      code: 'SAFETY_VIOLATION',
      message:
        'Diet plan generation is blocked for pregnancy. Please follow doctor or dietitian guidance.',
    };
  }

  if (plan.dailyTarget.calories < context.calorieFloorKcal) {
    return {
      code: 'SAFETY_VIOLATION',
      message: `Calorie target ${plan.dailyTarget.calories} is below the daily floor of ${context.calorieFloorKcal}.`,
    };
  }

  if (
    safety.deficitCapKcal === 0 &&
    plan.dailyTarget.calories < context.tdeeKcal
  ) {
    return {
      code: 'SAFETY_VIOLATION',
      message: "Calorie deficit not allowed for this client's medical profile.",
    };
  }

  const allergenViolation = findAllergenViolation(plan, context.allergyFlags);
  if (allergenViolation) return allergenViolation;

  if (context.jainDiet) {
    const jainViolation = findJainViolation(plan);
    if (jainViolation) return jainViolation;
  }

  return null;
}
