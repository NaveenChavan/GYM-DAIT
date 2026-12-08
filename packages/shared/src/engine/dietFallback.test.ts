import { describe, expect, it } from 'vitest';
import {
  INDIAN_FOODS,
  DietPlanSchema,
  buildDietFallback,
  calculateMacros,
  type DietFallbackInput,
  type DietType,
  type KitchenSetup,
  type MacroEngineInput,
} from '../index';

const DIET_TYPES: readonly DietType[] = [
  'veg',
  'eggetarian',
  'non_veg',
];
const KITCHEN_SETUPS: readonly KitchenSetup[] = [
  'home_food',
  'bachelor_no_fridge',
  'hostel_mess',
];

const CARB_IDS = new Set([
  'rolled_oats',
  'wheat_roti',
  'white_rice',
  'poha',
  'idli',
  'multigrain_bread',
  'brown_rice',
  'sweet_potato',
  'ragi_roti',
  'bajra_roti',
  'jowar_roti',
  'potato_boiled',
  'sambar',
]);

const FOOD_BY_ID = new Map(
  INDIAN_FOODS.map((food) => [food.id, food]),
);

const PROFILES: readonly {
  label: string;
  input: MacroEngineInput;
  mealsPerDay: 3 | 4;
}[] = [
  {
    label: 'Male hypertrophy, non-veg moderate',
    input: {
      gender: 'male',
      age: 28,
      heightCm: 178,
      weightKg: 75,
      goal: 'hypertrophy',
      daysPerWeek: 5,
      dietType: 'non_veg',
      budgetTier: 'moderate',
      healthConditions: [],
    },
    mealsPerDay: 4,
  },
  {
    label: 'Female PCOS + hypothyroid fat loss, veg budget',
    input: {
      gender: 'female',
      age: 32,
      heightCm: 160,
      weightKg: 88,
      goal: 'fat_loss',
      daysPerWeek: 4,
      dietType: 'veg',
      budgetTier: 'budget',
      healthConditions: ['pcos_pcod', 'hypothyroidism'],
    },
    mealsPerDay: 4,
  },
  {
    label: 'Petite female fat loss, veg budget, 3 meals',
    input: {
      gender: 'female',
      age: 24,
      heightCm: 155,
      weightKg: 48,
      goal: 'fat_loss',
      daysPerWeek: 3,
      dietType: 'veg',
      budgetTier: 'budget',
      healthConditions: [],
    },
    mealsPerDay: 3,
  },
];

function makeInput(
  profile: (typeof PROFILES)[number],
  dietType: DietType,
  kitchenSetup: KitchenSetup,
  lowGiMode: boolean,
  mealsPerDay: 3 | 4,
): DietFallbackInput {
  const macros = calculateMacros(profile.input);
  return {
    dailyTarget: {
      calories: macros.targetCalories,
      proteinG: macros.targetProteinG,
      carbsG: macros.targetCarbsG,
      fatsG: macros.targetFatsG,
      fiberG: macros.targetFiberG,
    },
    dietType,
    kitchenSetup,
    lowGiMode,
    budgetTier: profile.input.budgetTier,
    mealsPerDay,
  };
}

function primaryTotals(
  plan: ReturnType<typeof buildDietFallback>,
): {
  calories: number;
  proteinG: number;
} {
  return plan.meals.reduce(
    (sum, meal) => ({
      calories: sum.calories + meal.primary.calories,
      proteinG: sum.proteinG + meal.primary.proteinG,
    }),
    { calories: 0, proteinG: 0 },
  );
}

describe('Deterministic diet fallback', () => {
  it('covers all 18 diet × kitchen × low-GI combinations for every profile', () => {
    for (const profile of PROFILES) {
      for (const dietType of DIET_TYPES) {
        for (const kitchenSetup of KITCHEN_SETUPS) {
          for (const lowGiMode of [false, true]) {
            const input = makeInput(
              profile,
              dietType,
              kitchenSetup,
              lowGiMode,
              profile.mealsPerDay,
            );
            const plan = buildDietFallback(input);
            const label = `${profile.label} | ${dietType} | ${kitchenSetup} | lowGi=${lowGiMode}`;

            expect(() => DietPlanSchema.parse(plan), label).not.toThrow();
            expect(plan.meals, label).toHaveLength(profile.mealsPerDay);
            expect(plan.lowGiMode, label).toBe(lowGiMode);
            expect(plan.dailyTarget, label).toEqual(input.dailyTarget);
            expect(
              new Set(plan.meals.map((meal) => meal.mealSlot)).size,
              label,
            ).toBe(plan.meals.length);

            const totals = primaryTotals(plan);
            const calorieDeviation =
              Math.abs(totals.calories - input.dailyTarget.calories) /
              input.dailyTarget.calories;
            const proteinDeviation =
              Math.abs(totals.proteinG - input.dailyTarget.proteinG) /
              input.dailyTarget.proteinG;

            expect(calorieDeviation, `${label} calories`).toBeLessThanOrEqual(
              0.08,
            );
            expect(proteinDeviation, `${label} protein`).toBeLessThanOrEqual(
              0.08,
            );

            for (const meal of plan.meals) {
              expect(meal.primary.items.length, label).toBeGreaterThan(0);
              expect(meal.primary.items.length, label).toBeLessThanOrEqual(10);
              expect(meal.swaps, label).toHaveLength(2);
              expect(meal.primary.label.length, label).toBeLessThanOrEqual(
                160,
              );

              for (const option of [meal.primary, ...meal.swaps]) {
                for (const item of option.items) {
                  expect(
                    FOOD_BY_ID.has(item.foodId),
                    `${label}: ${item.foodId}`,
                  ).toBe(true);
                }
              }

              if (lowGiMode) {
                for (const option of [meal.primary, ...meal.swaps]) {
                  for (const item of option.items) {
                    if (!CARB_IDS.has(item.foodId)) {
                      continue;
                    }
                    const food = FOOD_BY_ID.get(item.foodId);
                    expect(
                      food?.glycemicIndex,
                      `${label}: ${item.foodId}`,
                    ).toBeLessThanOrEqual(55);
                  }
                }
              }
            }
          }
        }
      }
    }
  });

  it('respects the diet type in every meal and swap', () => {
    for (const dietType of DIET_TYPES) {
      const profile = PROFILES[0];
      if (!profile) {
        continue;
      }
      const plan = buildDietFallback(
        makeInput(profile, dietType, 'home_food', false, 4),
      );

      for (const meal of plan.meals) {
        for (const option of [meal.primary, ...meal.swaps]) {
          for (const item of option.items) {
            const food = FOOD_BY_ID.get(item.foodId);
            expect(food, item.foodId).toBeDefined();
            expect(food?.dietTypes, item.foodId).toContain(dietType);
          }
        }
      }
    }
  });

  it('uses only kitchen-compatible foods for zero-fridge and hostel setups', () => {
    const profile = PROFILES[0];
    if (!profile) {
      return;
    }

    for (const kitchenSetup of KITCHEN_SETUPS) {
      const plan = buildDietFallback(
        makeInput(profile, 'non_veg', kitchenSetup, false, 4),
      );

      for (const meal of plan.meals) {
        for (const option of [meal.primary, ...meal.swaps]) {
          for (const item of option.items) {
            const food = FOOD_BY_ID.get(item.foodId);
            expect(food, item.foodId).toBeDefined();
            expect(food?.kitchenTags, item.foodId).toContain(kitchenSetup);
          }
        }
      }
    }
  });

  it('keeps every generated plan deterministic', () => {
    const profile = PROFILES[1];
    if (!profile) {
      return;
    }
    const input = makeInput(profile, 'veg', 'hostel_mess', true, 4);

    expect(buildDietFallback(input)).toEqual(buildDietFallback(input));
  });

  it('never emits a meal with an empty swap or an out-of-range macro', () => {
    const profile = PROFILES[2];
    if (!profile) {
      return;
    }
    const plan = buildDietFallback(
      makeInput(profile, 'veg', 'bachelor_no_fridge', true, 3),
    );

    for (const meal of plan.meals) {
      for (const option of [meal.primary, ...meal.swaps]) {
        expect(option.items.length).toBeGreaterThanOrEqual(1);
        expect(option.calories).toBeGreaterThanOrEqual(0);
        expect(option.proteinG).toBeGreaterThanOrEqual(0);
        expect(option.carbsG).toBeGreaterThanOrEqual(0);
        expect(option.fatsG).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
