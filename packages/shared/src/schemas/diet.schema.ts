import { z } from 'zod';
import { SnakeCaseIdSchema } from './common.schema';

/**
 * `DietPlanJSON` contract stored in `diet_plans.meals_json`.
 * Source of truth: docs/03_SYSTEM_ARCHITECTURE.md §4.2.
 */

export const PlannedMealSlotSchema = z.enum([
  'meal_1',
  'meal_2',
  'meal_3',
  'meal_4',
]);

/** Diet logs additionally allow a locally added unplanned meal. */
export const DietLogMealSlotSchema = z.union([
  PlannedMealSlotSchema,
  z.literal('unplanned'),
]);

export const DietLogStatusSchema = z.enum([
  'eaten',
  'swapped',
  'skipped',
  'extra',
]);

const MacroValueSchema = z.number().finite().int().nonnegative();

export const FoodItemSchema = z
  .object({
    foodId: SnakeCaseIdSchema,
    gramsOrUnits: z.string().trim().min(1).max(40),
  })
  .strict();

export const MealOptionSchema = z
  .object({
    label: z.string().trim().min(2).max(160),
    items: z.array(FoodItemSchema).min(1).max(10),
    calories: MacroValueSchema.max(5000),
    proteinG: MacroValueSchema.max(500),
    carbsG: MacroValueSchema.max(800),
    fatsG: MacroValueSchema.max(300),
  })
  .strict();

export const DietMealSchema = z
  .object({
    mealSlot: PlannedMealSlotSchema,
    slotLabel: z.string().trim().min(2).max(60),
    primary: MealOptionSchema,
    // Requirements §4.3: exactly 2 pre-matched swap options per meal slot.
    swaps: z.array(MealOptionSchema).min(2).max(2),
  })
  .strict();

export const DailyNutritionTargetSchema = z
  .object({
    calories: z.number().int().min(800).max(6000),
    proteinG: z.number().int().min(0).max(400),
    carbsG: z.number().int().min(80).max(800),
    fatsG: z.number().int().min(45).max(200),
    fiberG: z.number().int().min(0).max(100),
  })
  .strict();

export const DietPlanSchema = z
  .object({
    dailyTarget: DailyNutritionTargetSchema,
    lowGiMode: z.boolean(),
    coachingSummary: z.string().trim().min(1).max(500),
    meals: z.array(DietMealSchema).min(3).max(4),
  })
  .strict()
  .superRefine((plan, ctx) => {
    const slots = plan.meals.map((meal) => meal.mealSlot);
    if (new Set(slots).size !== slots.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['meals'],
        message: 'Meal slots must be unique within a diet plan',
      });
    }
  });

export type PlannedMealSlot = z.infer<typeof PlannedMealSlotSchema>;
export type DietLogMealSlot = z.infer<typeof DietLogMealSlotSchema>;
export type DietLogStatus = z.infer<typeof DietLogStatusSchema>;
export type FoodItem = z.infer<typeof FoodItemSchema>;
export type MealOption = z.infer<typeof MealOptionSchema>;
export type DietMeal = z.infer<typeof DietMealSchema>;
export type DailyNutritionTarget = z.infer<typeof DailyNutritionTargetSchema>;
export type DietPlanJSON = z.infer<typeof DietPlanSchema>;
