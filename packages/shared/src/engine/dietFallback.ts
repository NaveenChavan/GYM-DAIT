import {
  INDIAN_FOODS,
  type IndianFoodSeed,
} from '../data/indianFoods.seed';
import type {
  AllergyFlag,
  BudgetTier,
  DietType,
  KitchenSetup,
  MealsPerDay,
} from '../schemas/onboarding.schema';
import {
  DietPlanSchema,
  type DailyNutritionTarget,
  type DietPlanJSON,
  type MealOption,
  type PlannedMealSlot,
} from '../schemas/diet.schema';

/**
 * Deterministic Indian meal fallback used whenever the constrained AI
 * assembler fails, times out, or returns an invalid plan.
 * Source of truth: docs/03_SYSTEM_ARCHITECTURE.md §4.2 and §6,
 * docs/05_COACHING_AND_ENGINEERING_RULES.md §C.2.
 *
 * The builder is intentionally simple and deterministic: one protein anchor,
 * one carb anchor and one fat anchor per meal, then a calorie/protein
 * correction pass. It never invents food IDs outside the curated catalog.
 */

export interface DietFallbackInput {
  dailyTarget: DailyNutritionTarget;
  dietType: DietType;
  kitchenSetup: KitchenSetup;
  lowGiMode: boolean;
  budgetTier?: BudgetTier;
  mealsPerDay?: MealsPerDay;
  allergyFlags?: readonly AllergyFlag[];
  jainDiet?: boolean;
}

const FOOD_BY_ID = new Map(
  INDIAN_FOODS.map((food) => [food.id, food]),
);

const PROTEIN_ORDER: Record<DietType, readonly string[]> = {
  veg: [
    'soya_chunks',
    'paneer',
    'whey_protein',
    'moong_dal',
    'chana',
    'rajma',
    'curd',
    'besan',
    'toor_dal',
    'masoor_dal',
    'toned_milk',
  ],
  eggetarian: [
    'whole_egg',
    'egg_white',
    'paneer',
    'whey_protein',
    'soya_chunks',
    'curd',
    'moong_dal',
    'chana',
    'toned_milk',
  ],
  non_veg: [
    'chicken_breast',
    'fish_rohu',
    'whole_egg',
    'egg_white',
    'paneer',
    'whey_protein',
    'soya_chunks',
    'curd',
    'moong_dal',
  ],
};

const CARB_ORDER = [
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
] as const;

const FAT_ORDER = [
  'ghee',
  'peanut_butter',
  'roasted_peanuts',
  'almonds',
] as const;

interface FoodPortion {
  food: IndianFoodSeed;
  servings: number;
}

interface MealTemplate {
  slot: PlannedMealSlot;
  slotLabel: string;
  share: number;
  proteinIndex: number;
  carbIndex: number;
  fatIndex: number;
  produceId: string | null;
}

interface MealDraft {
  template: MealTemplate;
  protein: FoodPortion;
  carb: FoodPortion;
  fat: FoodPortion | null;
  produce: FoodPortion | null;
  /** Extra lean protein added only when the anchors cannot reach target. */
  booster: FoodPortion | null;
}

interface MacroTotals {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  fiberG: number;
}

const EMPTY_MACROS: MacroTotals = {
  calories: 0,
  proteinG: 0,
  carbsG: 0,
  fatsG: 0,
  fiberG: 0,
};

const MEAL_TEMPLATES: Record<MealsPerDay, readonly MealTemplate[]> = {
  3: [
    {
      slot: 'meal_1',
      slotLabel: 'Breakfast',
      share: 0.3,
      proteinIndex: 0,
      carbIndex: 0,
      fatIndex: 1,
      produceId: 'banana',
    },
    {
      slot: 'meal_2',
      slotLabel: 'Lunch',
      share: 0.4,
      proteinIndex: 1,
      carbIndex: 1,
      fatIndex: 0,
      produceId: 'sprouts',
    },
    {
      slot: 'meal_3',
      slotLabel: 'Dinner',
      share: 0.3,
      proteinIndex: 2,
      carbIndex: 2,
      fatIndex: 2,
      produceId: 'sprouts',
    },
  ],
  4: [
    {
      slot: 'meal_1',
      slotLabel: 'Breakfast',
      share: 0.25,
      proteinIndex: 0,
      carbIndex: 0,
      fatIndex: 1,
      produceId: 'banana',
    },
    {
      slot: 'meal_2',
      slotLabel: 'Lunch',
      share: 0.35,
      proteinIndex: 1,
      carbIndex: 1,
      fatIndex: 0,
      produceId: 'sprouts',
    },
    {
      slot: 'meal_3',
      slotLabel: 'Snack',
      share: 0.15,
      proteinIndex: 2,
      carbIndex: 3,
      fatIndex: 3,
      produceId: null,
    },
    {
      slot: 'meal_4',
      slotLabel: 'Dinner',
      share: 0.25,
      proteinIndex: 3,
      carbIndex: 4,
      fatIndex: 2,
      produceId: 'sprouts',
    },
  ],
};

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

function isCompatible(
  food: IndianFoodSeed,
  input: DietFallbackInput,
): boolean {
  if (!food.dietTypes.includes(input.dietType)) {
    return false;
  }
  if (!food.kitchenTags.includes(input.kitchenSetup)) {
    return false;
  }
  // Allergy filtering: exclude foods containing any of the user's allergens
  if (input.allergyFlags && input.allergyFlags.length > 0) {
    const hasAllergen = input.allergyFlags.some((allergen) =>
      food.allergens.includes(allergen),
    );
    if (hasAllergen) {
      return false;
    }
  }
  // Jain diet filtering: only allow jainSafe foods
  if (input.jainDiet && !food.jainSafe) {
    return false;
  }
  return true;
}

function budgetRank(
  food: IndianFoodSeed,
  budgetTier: BudgetTier,
): number {
  if (budgetTier === 'flexible') {
    return 0;
  }
  if (budgetTier === 'moderate') {
    return food.budgetTier === 'flexible' ? 1 : 0;
  }
  return food.budgetTier === 'budget' ? 0 : 1;
}

function buildPool(
  ids: readonly string[],
  input: DietFallbackInput,
  filter?: (food: IndianFoodSeed) => boolean,
  sortByBudget = true,
): readonly IndianFoodSeed[] {
  const budgetTier = input.budgetTier ?? 'moderate';
  const pool = ids
    .map((id) => FOOD_BY_ID.get(id))
    .filter((food): food is IndianFoodSeed => food !== undefined)
    .filter((food) => isCompatible(food, input))
    .filter((food) => (filter ? filter(food) : true));

  return sortByBudget
    ? [...pool].sort(
        (left, right) =>
          budgetRank(left, budgetTier) - budgetRank(right, budgetTier),
      )
    : pool;
}

function buildProteinPool(
  input: DietFallbackInput,
): readonly IndianFoodSeed[] {
  const pool = buildPool(
    PROTEIN_ORDER[input.dietType],
    input,
    undefined,
    false,
  );
  return pool.length > 0
    ? pool
    : buildPool(PROTEIN_ORDER[input.dietType], {
        ...input,
        kitchenSetup: 'home_food',
      }, undefined, false);
}

function buildCarbPool(
  input: DietFallbackInput,
): readonly IndianFoodSeed[] {
  const giLimit = input.lowGiMode ? 55 : 100;
  const strict = buildPool(CARB_ORDER, input, (food) => food.glycemicIndex <= giLimit);
  if (strict.length >= 2 || !input.lowGiMode) {
    return strict;
  }
  const relaxed = buildPool(CARB_ORDER, input, (food) => food.glycemicIndex <= 65);
  if (relaxed.length >= 2) {
    return relaxed;
  }
  return buildPool(CARB_ORDER, input);
}

function buildFatPool(input: DietFallbackInput): readonly IndianFoodSeed[] {
  const pool = buildPool(FAT_ORDER, input);
  return pool.length > 0 ? pool : buildPool(FAT_ORDER, input);
}

function pickFood(
  pool: readonly IndianFoodSeed[],
  index: number,
): IndianFoodSeed {
  const food = pool[index % pool.length];
  if (!food) {
    throw new Error('Diet fallback food pool is empty');
  }
  return food;
}

function maxServings(food: IndianFoodSeed): number {
  switch (food.id) {
    case 'whole_egg':
      return 4;
    case 'egg_white':
      return 8;
    case 'chicken_breast':
    case 'fish_rohu':
      return 2.5;
    case 'paneer':
    case 'soya_chunks':
    case 'whey_protein':
    case 'toned_milk':
    case 'curd':
      return 2;
    case 'ghee':
      return 4;
    case 'peanut_butter':
      return 3;
    case 'almonds':
      return 2;
    case 'roasted_peanuts':
      return 3;
    case 'banana':
      return 2;
    case 'sprouts':
      return 2;
    case 'rolled_oats':
    case 'poha':
    case 'sweet_potato':
    case 'potato_boiled':
      return 5;
    case 'sambar':
      return 4;
    default:
      return 6;
  }
}

function normalizeProteinServings(
  food: IndianFoodSeed,
  servings: number,
): number {
  if (food.id === 'whole_egg') {
    return clamp(Math.round(servings), 1, maxServings(food));
  }
  return clamp(servings, 0.25, maxServings(food));
}

function portionMacros(portion: FoodPortion | null): MacroTotals {
  if (!portion) {
    return EMPTY_MACROS;
  }
  const { food, servings } = portion;
  return {
    calories: food.kcal * servings,
    proteinG: food.proteinG * servings,
    carbsG: food.carbsG * servings,
    fatsG: food.fatsG * servings,
    fiberG: food.fiberG * servings,
  };
}

function addMacros(left: MacroTotals, right: MacroTotals): MacroTotals {
  return {
    calories: left.calories + right.calories,
    proteinG: left.proteinG + right.proteinG,
    carbsG: left.carbsG + right.carbsG,
    fatsG: left.fatsG + right.fatsG,
    fiberG: left.fiberG + right.fiberG,
  };
}

function mealMacros(meal: MealDraft): MacroTotals {
  return [
    portionMacros(meal.protein),
    portionMacros(meal.carb),
    portionMacros(meal.fat),
    portionMacros(meal.produce),
    portionMacros(meal.booster),
  ].reduce(addMacros, EMPTY_MACROS);
}

function planMacros(meals: readonly MealDraft[]): MacroTotals {
  return meals.reduce(
    (sum, meal) => addMacros(sum, mealMacros(meal)),
    EMPTY_MACROS,
  );
}

function createMealDraft(
  template: MealTemplate,
  input: DietFallbackInput,
  proteinPool: readonly IndianFoodSeed[],
  carbPool: readonly IndianFoodSeed[],
  fatPool: readonly IndianFoodSeed[],
): MealDraft {
  const target = input.dailyTarget;
  const proteinFood = pickFood(proteinPool, template.proteinIndex);
  const carbFood = pickFood(carbPool, template.carbIndex);
  const fatFood = pickFood(fatPool, template.fatIndex);

  const proteinTargetServings =
    (template.share * target.proteinG) / Math.max(1, proteinFood.proteinG);
  // Fat-heavy anchors (paneer, whole egg) can blow the meal's fat share.
  // Cap them by fat and let the lean booster cover the remaining protein.
  const fatShareG = template.share * target.fatsG;
  const proteinFatCap =
    proteinFood.fatsG > 0.1
      ? (fatShareG * 1.15) / proteinFood.fatsG
      : Number.POSITIVE_INFINITY;
  const proteinServings = normalizeProteinServings(
    proteinFood,
    Math.min(proteinTargetServings, proteinFatCap),
  );
  const fatServings = clamp(
    (template.share * target.fatsG) / Math.max(1, fatFood.fatsG),
    0.25,
    maxServings(fatFood),
  );

  const produceFood = template.produceId
    ? FOOD_BY_ID.get(template.produceId)
    : undefined;
  const produce =
    produceFood &&
    isCompatible(produceFood, input) &&
    !(target.calories < 1600 && produceFood.id === 'sprouts')
      ? { food: produceFood, servings: 1 }
      : null;

  const proteinKcal = proteinFood.kcal * proteinServings;
  const fatKcal = fatFood.kcal * fatServings;
  const produceKcal = produce ? produce.food.kcal * produce.servings : 0;
  const carbServings = clamp(
    (template.share * target.calories - proteinKcal - fatKcal - produceKcal) /
      Math.max(1, carbFood.kcal),
    0.5,
    maxServings(carbFood),
  );

  return {
    template,
    protein: { food: proteinFood, servings: proteinServings },
    carb: { food: carbFood, servings: carbServings },
    fat: { food: fatFood, servings: fatServings },
    produce,
    booster: null,
  };
}

function scaleProtein(meals: readonly MealDraft[], factor: number): void {
  for (const meal of meals) {
    meal.protein.servings = normalizeProteinServings(
      meal.protein.food,
      meal.protein.servings * factor,
    );
  }
}

function scaleFat(meals: readonly MealDraft[], factor: number): void {
  for (const meal of meals) {
    if (!meal.fat) {
      continue;
    }
    meal.fat.servings = clamp(
      meal.fat.servings * factor,
      0.25,
      maxServings(meal.fat.food),
    );
  }
}

function adjustCarbsForCalories(
  meals: readonly MealDraft[],
  targetCalories: number,
): void {
  for (let pass = 0; pass < 4; pass += 1) {
    const totals = planMacros(meals);
    const error = targetCalories - totals.calories;
    if (Math.abs(error) <= Math.max(8, targetCalories * 0.005)) {
      return;
    }

    const shareTotal = meals.reduce(
      (sum, meal) => sum + meal.template.share,
      0,
    );
    for (const meal of meals) {
      const share = meal.template.share / Math.max(0.001, shareTotal);
      const delta = (error * share) / Math.max(1, meal.carb.food.kcal);
      meal.carb.servings = clamp(
        meal.carb.servings + delta,
        0.5,
        maxServings(meal.carb.food),
      );
    }

    // If every carb anchor is clamped, use the fat anchor as the last
    // calorie-dense lever before giving up.
    const afterCarbs = planMacros(meals);
    if (Math.abs(targetCalories - afterCarbs.calories) > 25) {
      const fatError = targetCalories - afterCarbs.calories;
      for (const meal of meals) {
        if (!meal.fat) {
          continue;
        }
        const delta = (fatError * meal.template.share) / Math.max(1, meal.fat.food.kcal);
        meal.fat.servings = clamp(
          meal.fat.servings + delta,
          0,
          maxServings(meal.fat.food),
        );
      }
    }
  }
}

function addProteinBooster(
  meals: readonly MealDraft[],
  proteinPool: readonly IndianFoodSeed[],
  targetProtein: number,
): void {
  let totals = planMacros(meals);
  if (totals.proteinG >= targetProtein * 0.92) {
    return;
  }

  const booster =
    [...proteinPool]
      .filter((food) =>
        ['whey_protein', 'egg_white', 'soya_chunks', 'chicken_breast', 'paneer', 'curd', 'toned_milk'].includes(
          food.id,
        ),
      )
      .sort(
        (left, right) =>
          right.proteinG / Math.max(1, right.kcal) -
          left.proteinG / Math.max(1, left.kcal),
      )[0] ?? proteinPool[0];
  if (!booster) {
    return;
  }

  const ordered = [...meals].sort(
    (left, right) => mealMacros(left).proteinG - mealMacros(right).proteinG,
  );

  for (const meal of ordered) {
    if (totals.proteinG >= targetProtein * 0.95) {
      break;
    }
    const neededServings =
      (targetProtein * 0.95 - totals.proteinG) /
      Math.max(1, booster.proteinG);
    const servings = clamp(
      neededServings,
      0.5,
      maxServings(booster),
    );
    if (meal.booster) {
      meal.booster.servings = clamp(
        meal.booster.servings + servings,
        0.5,
        maxServings(meal.booster.food),
      );
    } else {
      meal.booster = { food: booster, servings };
    }
    totals = planMacros(meals);
  }
}

function trimProteinToTarget(
  meals: readonly MealDraft[],
  targetProtein: number,
  targetCalories: number,
): void {
  for (let iteration = 0; iteration < 12; iteration += 1) {
    const totals = planMacros(meals);
    if (totals.proteinG <= targetProtein * 1.03) {
      break;
    }

    const ratio = Math.max(0.5, targetProtein / totals.proteinG);
    for (const meal of meals) {
      meal.protein.servings = normalizeProteinServings(
        meal.protein.food,
        meal.protein.servings * ratio,
      );
      if (meal.booster) {
        meal.booster.servings = clamp(
          meal.booster.servings * ratio,
          0,
          maxServings(meal.booster.food),
        );
      }
    }

    let afterTrim = planMacros(meals);

    // The anchors may already be at their minimum. In that case the excess
    // protein is coming from carb/fat foods, so shave the carb anchor and
    // replace the lost calories with ghee (zero protein).
    if (afterTrim.proteinG > targetProtein * 1.03) {
      const ghee = FOOD_BY_ID.get('ghee');
      for (const meal of meals) {
        meal.carb.servings = clamp(
          meal.carb.servings * 0.9,
          0.5,
          maxServings(meal.carb.food),
        );
        if (ghee) {
          meal.fat = {
            food: ghee,
            servings: Math.max(0.25, meal.fat?.servings ?? 0.5),
          };
        }
      }
      afterTrim = planMacros(meals);
    }

    const calorieGap = targetCalories - afterTrim.calories;
    if (calorieGap <= 10) {
      continue;
    }

    const fatMeals = meals.filter(
      (meal): meal is MealDraft & { fat: FoodPortion } =>
        meal.fat !== null,
    );
    const shareTotal = fatMeals.reduce(
      (sum, meal) => sum + meal.template.share,
      0,
    );
    for (const meal of fatMeals) {
      const delta =
        (calorieGap * (meal.template.share / Math.max(0.001, shareTotal))) /
        Math.max(1, meal.fat.food.kcal);
      meal.fat.servings = clamp(
        meal.fat.servings + delta,
        0.25,
        maxServings(meal.fat.food),
      );
    }
  }
}

function trimCaloriesToTarget(
  meals: readonly MealDraft[],
  targetCalories: number,
): void {
  for (let iteration = 0; iteration < 8; iteration += 1) {
    const totals = planMacros(meals);
    const excess = totals.calories - targetCalories;
    if (excess <= targetCalories * 0.02) {
      break;
    }

    for (const meal of meals) {
      if (!meal.fat) {
        continue;
      }
      const delta =
        (excess * meal.template.share) / Math.max(1, meal.fat.food.kcal);
      meal.fat.servings = clamp(
        meal.fat.servings - delta,
        0.25,
        maxServings(meal.fat.food),
      );
    }

    const afterFat = planMacros(meals);
    const remainingExcess = afterFat.calories - targetCalories;
    if (remainingExcess <= targetCalories * 0.02) {
      break;
    }
    for (const meal of meals) {
      const delta =
        (remainingExcess * meal.template.share) /
        Math.max(1, meal.carb.food.kcal);
      meal.carb.servings = clamp(
        meal.carb.servings - delta,
        0.5,
        maxServings(meal.carb.food),
      );
    }
  }
}

function correctMeals(
  meals: readonly MealDraft[],
  input: DietFallbackInput,
  proteinPool: readonly IndianFoodSeed[],
): void {
  const target = input.dailyTarget;

  for (let iteration = 0; iteration < 20; iteration += 1) {
    const totals = planMacros(meals);
    const proteinRatio = target.proteinG / Math.max(1, totals.proteinG);
    if (Math.abs(proteinRatio - 1) > 0.01) {
      scaleProtein(meals, proteinRatio);
    }

    const afterProtein = planMacros(meals);
    const fatRatio = target.fatsG / Math.max(1, afterProtein.fatsG);
    if (Math.abs(fatRatio - 1) > 0.03) {
      scaleFat(meals, fatRatio);
    }

    adjustCarbsForCalories(meals, target.calories);
  }

  addProteinBooster(meals, proteinPool, target.proteinG);
  adjustCarbsForCalories(meals, target.calories);

  // Final trim: carb anchors also carry protein, so shave the protein
  // anchors once more after the calorie pass has settled. Calories lost from
  // the trim are replaced with the fat anchor, not more protein-bearing carbs.
  trimProteinToTarget(meals, target.proteinG, target.calories);
  trimCaloriesToTarget(meals, target.calories);
}

function formatNumber(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1).replace(/\.0$/, '');
}

function pluralize(unit: string, quantity: number): string {
  if (quantity <= 1) {
    return unit;
  }
  if (/(s|g|ml|tbsp|tsp)$/i.test(unit)) {
    return unit;
  }
  return `${unit}s`;
}

export function formatFoodPortion(
  food: IndianFoodSeed,
  servings: number,
): string {
  const quantity = servings;
  const label = food.servingLabel;
  const leading = /^([\d.]+)\s*(.*)$/.exec(label);
  const baseQuantity = leading ? Number(leading[1]) : 1;
  const rest = leading?.[2] ?? label;
  const total = baseQuantity * quantity;

  switch (food.id) {
    case 'whole_egg':
      return `${formatNumber(total)} ${pluralize('egg', total)}`;
    case 'egg_white':
      return `${formatNumber(total)} ${pluralize('egg white', total)}`;
    case 'banana':
      return `${formatNumber(quantity)} ${pluralize('banana', quantity)}`;
    case 'whey_protein':
      return `${formatNumber(quantity)} ${pluralize('scoop', quantity)}`;
    case 'ghee':
      return `${formatNumber(quantity)} ${pluralize('tsp', quantity)}`;
    case 'peanut_butter':
      return `${formatNumber(quantity)} ${pluralize('tbsp', quantity)}`;
    case 'wheat_roti':
    case 'ragi_roti':
    case 'bajra_roti':
    case 'jowar_roti':
      return `${formatNumber(quantity)} ${pluralize('roti', quantity)}`;
    case 'idli':
      return `${formatNumber(total)} ${pluralize('idli', total)}`;
    case 'multigrain_bread':
      return `${formatNumber(total)} ${pluralize('slice', total)}`;
    default:
      break;
  }

  if (/^g\b/i.test(rest) || /^ml\b/i.test(rest)) {
    return `${formatNumber(total)} ${rest}`;
  }

  const unit = rest.split('(')[0]?.trim() ?? rest;
  return `${formatNumber(total)} ${unit}`.trim();
}

function buildMealLabel(meal: MealDraft): string {
  return [
    meal.protein,
    meal.carb,
    meal.fat,
    meal.produce,
    meal.booster,
  ]
    .filter((portion): portion is FoodPortion => portion !== null)
    .map((portion) => portion.food.name)
    .join(' + ');
}

function toMealOption(meal: MealDraft): MealOption {
  const macros = mealMacros(meal);
  const portions = [
    meal.protein,
    meal.carb,
    meal.fat,
    meal.produce,
    meal.booster,
  ].filter((portion): portion is FoodPortion => portion !== null);

  return {
    label: buildMealLabel(meal),
    items: portions.map((portion) => ({
      foodId: portion.food.id,
      gramsOrUnits: formatFoodPortion(portion.food, portion.servings),
    })),
    calories: Math.round(macros.calories),
    proteinG: Math.round(macros.proteinG),
    carbsG: Math.round(macros.carbsG),
    fatsG: Math.round(macros.fatsG),
  };
}

function alternativeFood(
  pool: readonly IndianFoodSeed[],
  current: IndianFoodSeed,
  offset: number,
): IndianFoodSeed {
  if (pool.length <= 1) {
    return current;
  }
  const index = pool.findIndex((food) => food.id === current.id);
  const start = index >= 0 ? index : 0;
  return pool[(start + offset) % pool.length] ?? current;
}

function cloneMealWithProtein(
  meal: MealDraft,
  food: IndianFoodSeed,
): MealDraft {
  return {
    ...meal,
    protein: {
      food,
      servings: normalizeProteinServings(
        food,
        (meal.protein.servings * meal.protein.food.proteinG) /
          Math.max(1, food.proteinG),
      ),
    },
  };
}

function cloneMealWithCarb(
  meal: MealDraft,
  food: IndianFoodSeed,
): MealDraft {
  return {
    ...meal,
    carb: {
      food,
      servings: clamp(
        (meal.carb.servings * meal.carb.food.kcal) /
          Math.max(1, food.kcal),
        0.5,
        maxServings(food),
      ),
    },
  };
}

function buildSwaps(
  meal: MealDraft,
  proteinPool: readonly IndianFoodSeed[],
  carbPool: readonly IndianFoodSeed[],
): [MealOption, MealOption] {
  const proteinSwap = cloneMealWithProtein(
    meal,
    alternativeFood(proteinPool, meal.protein.food, 1),
  );
  const carbSwap = cloneMealWithCarb(
    meal,
    alternativeFood(carbPool, meal.carb.food, 1),
  );

  return [toMealOption(proteinSwap), toMealOption(carbSwap)];
}

export function buildDietFallback(
  input: DietFallbackInput,
): DietPlanJSON {
  const mealsPerDay = input.mealsPerDay ?? 4;
  const proteinPool = buildProteinPool(input);
  const carbPool = buildCarbPool(input);
  const fatPool = buildFatPool(input);
  const templates = MEAL_TEMPLATES[mealsPerDay];

  const meals = templates.map((template) =>
    createMealDraft(template, input, proteinPool, carbPool, fatPool),
  );

  correctMeals(meals, input, proteinPool);

  const plan: DietPlanJSON = {
    dailyTarget: input.dailyTarget,
    lowGiMode: input.lowGiMode,
    coachingSummary: `Deterministic ${input.dietType.replace('_', ' ')} ${input.kitchenSetup.replace(/_/g, ' ')} fallback with ${input.lowGiMode ? 'low-GI' : 'standard'} carbs and two swaps per meal.`,
    meals: meals.map((meal) => ({
      mealSlot: meal.template.slot,
      slotLabel: meal.template.slotLabel,
      primary: toMealOption(meal),
      swaps: buildSwaps(meal, proteinPool, carbPool),
    })),
  };

  return DietPlanSchema.parse(plan);
}
