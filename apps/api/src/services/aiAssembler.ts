import {
  DietPlanSchema,
  INDIAN_FOODS,
  buildDietFallback,
  type AllergyFlag,
  type BudgetTier,
  type DailyNutritionTarget,
  type DietPlanJSON,
  type DietType,
  type KitchenSetup,
  type MealsPerDay,
} from '@coachos/shared';
import type { Bindings } from '../env';

/**
 * Constrained AI diet assembler with a guaranteed deterministic fallback.
 * Source of truth: docs/03_SYSTEM_ARCHITECTURE.md §7 and
 * docs/04_STEP_BY_STEP_IMPLEMENTATION_ROADMAP.md Task 2.2.
 *
 * The LLM never computes macros. It only picks food IDs from the verified
 * Indian catalog. Any timeout, HTTP error, malformed JSON, schema failure,
 * unlisted food ID or ±10% macro drift silently returns the offline fallback.
 */

export interface DietAssemblerInput {
  dailyTarget: DailyNutritionTarget;
  dietType: DietType;
  kitchenSetup: KitchenSetup;
  lowGiMode: boolean;
  budgetTier: BudgetTier;
  mealsPerDay: MealsPerDay;
  allergyFlags?: readonly AllergyFlag[];
  jainDiet?: boolean;
}

export interface DietAssemblerResult {
  plan: DietPlanJSON;
  source: 'ai' | 'fallback';
  fallbackReason: string | null;
}

const AI_TIMEOUT_MS = 12_000;
const MACRO_TOLERANCE = 0.1;

type AiBindings = Pick<
  Bindings,
  'AI_API_KEY' | 'AI_BASE_URL' | 'AI_MODEL'
>;

interface ChatCompletionResponse {
  choices?: readonly {
    message?: {
      content?: unknown;
    };
  }[];
}

function allowedFoods(input: DietAssemblerInput): readonly (typeof INDIAN_FOODS)[number][] {
  return INDIAN_FOODS.filter((food) => {
    if (!food.dietTypes.includes(input.dietType)) {
      return false;
    }
    if (!food.kitchenTags.includes(input.kitchenSetup)) {
      return false;
    }
    if (input.lowGiMode && food.glycemicIndex > 55 && food.carbsG > 5) {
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
  });
}

function foodCatalogPrompt(input: DietAssemblerInput): string {
  return allowedFoods(input)
    .map(
      (food) =>
        `- "${food.id}" | ${food.name} | ${food.servingLabel} | ${food.kcal} kcal, ${food.proteinG}P, ${food.carbsG}C, ${food.fatsG}F | GI ${food.glycemicIndex} | ${food.budgetTier}`,
    )
    .join('\n');
}

function buildPrompt(input: DietAssemblerInput): string {
  const target = input.dailyTarget;
  return `You are a constrained Indian meal-plan assembler. You do NOT compute calorie targets; they are already fixed.

Return ONLY one JSON object, with no markdown fences and no commentary, in exactly this shape:
{
  "dailyTarget": { "calories": ${target.calories}, "proteinG": ${target.proteinG}, "carbsG": ${target.carbsG}, "fatsG": ${target.fatsG}, "fiberG": ${target.fiberG} },
  "lowGiMode": ${input.lowGiMode},
  "coachingSummary": "one short practical sentence",
  "meals": [
    {
      "mealSlot": "meal_1",
      "slotLabel": "Breakfast",
      "primary": { "label": "...", "items": [{ "foodId": "rolled_oats", "gramsOrUnits": "80 g dry" }], "calories": 0, "proteinG": 0, "carbsG": 0, "fatsG": 0 },
      "swaps": [ { "label": "...", "items": [{ "foodId": "...", "gramsOrUnits": "..." }], "calories": 0, "proteinG": 0, "carbsG": 0, "fatsG": 0 }, { "label": "...", "items": [{ "foodId": "...", "gramsOrUnits": "..." }], "calories": 0, "proteinG": 0, "carbsG": 0, "fatsG": 0 } ]
    }
  ]
}

Hard rules:
1. Produce exactly ${input.mealsPerDay} meals with unique slots meal_1${input.mealsPerDay >= 2 ? ', meal_2' : ''}${input.mealsPerDay >= 3 ? ', meal_3' : ''}${input.mealsPerDay >= 4 ? ', meal_4' : ''}.
2. Every meal has one primary and exactly TWO swaps. Every option uses 1-10 items.
3. Use ONLY the allowed food IDs listed below. Never invent a food or ID.
4. The SUM of the ${input.mealsPerDay} primary meals must be within 10% of ${target.calories} kcal and within 10% of ${target.proteinG} g protein. Individual meal macros must be realistic and are integers.
5. The plan is ${input.dietType.replace('_', ' ')}, ${input.kitchenSetup.replace(/_/g, ' ')}, ${input.budgetTier} budget, and ${input.lowGiMode ? 'LOW-GI (use only low-GI carbs)' : 'standard GI'}.
6. Indian foods only, practical household portions, no Western/exotic ingredients.

Allowed foods:
${foodCatalogPrompt(input)}`;
}

function fallback(
  input: DietAssemblerInput,
  reason: string,
): DietAssemblerResult {
  console.warn(`[aiAssembler] Using deterministic diet fallback: ${reason}`);
  return {
    plan: buildDietFallback({
      dailyTarget: input.dailyTarget,
      dietType: input.dietType,
      kitchenSetup: input.kitchenSetup,
      lowGiMode: input.lowGiMode,
      budgetTier: input.budgetTier,
      mealsPerDay: input.mealsPerDay,
      allergyFlags: input.allergyFlags,
      jainDiet: input.jainDiet,
    }),
    source: 'fallback',
    fallbackReason: reason,
  };
}

function validatePlan(
  plan: DietPlanJSON,
  input: DietAssemblerInput,
  allowedIds: ReadonlySet<string>,
): string | null {
  if (plan.lowGiMode !== input.lowGiMode) {
    return 'AI changed lowGiMode';
  }
  if (
    plan.dailyTarget.calories !== input.dailyTarget.calories ||
    plan.dailyTarget.proteinG !== input.dailyTarget.proteinG ||
    plan.dailyTarget.carbsG !== input.dailyTarget.carbsG ||
    plan.dailyTarget.fatsG !== input.dailyTarget.fatsG ||
    plan.dailyTarget.fiberG !== input.dailyTarget.fiberG
  ) {
    return 'AI changed the deterministic daily target';
  }
  if (plan.meals.length !== input.mealsPerDay) {
    return `AI returned ${plan.meals.length} meals instead of ${input.mealsPerDay}`;
  }

  let calories = 0;
  let proteinG = 0;
  for (const meal of plan.meals) {
    for (const option of [meal.primary, ...meal.swaps]) {
      for (const item of option.items) {
        if (!allowedIds.has(item.foodId)) {
          return `AI used unlisted or incompatible foodId "${item.foodId}"`;
        }
      }
    }
    calories += meal.primary.calories;
    proteinG += meal.primary.proteinG;
  }

  const calorieDrift =
    Math.abs(calories - input.dailyTarget.calories) /
    input.dailyTarget.calories;
  const proteinDrift =
    Math.abs(proteinG - input.dailyTarget.proteinG) /
    Math.max(1, input.dailyTarget.proteinG);
  if (calorieDrift > MACRO_TOLERANCE) {
    return `AI calorie drift ${(calorieDrift * 100).toFixed(1)}% exceeds 10%`;
  }
  if (proteinDrift > MACRO_TOLERANCE) {
    return `AI protein drift ${(proteinDrift * 100).toFixed(1)}% exceeds 10%`;
  }

  return null;
}

function parseContent(content: unknown): unknown {
  if (typeof content !== 'string') {
    return null;
  }
  const cleaned = content
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  try {
    return JSON.parse(cleaned) as unknown;
  } catch {
    return null;
  }
}

export async function assembleDietPlan(
  input: DietAssemblerInput,
  bindings: AiBindings,
): Promise<DietAssemblerResult> {
  const apiKey = bindings.AI_API_KEY?.trim() ?? '';
  if (!apiKey || apiKey === 'invalid') {
    return fallback(input, 'AI_API_KEY is missing or a local placeholder');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const baseUrl = bindings.AI_BASE_URL.replace(/\/+$/, '');
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: bindings.AI_MODEL,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You assemble Indian meal plans from a fixed food catalog. You always return strict JSON only.',
          },
          { role: 'user', content: buildPrompt(input) },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return fallback(input, `AI HTTP ${response.status}`);
    }

    const payload = (await response.json()) as ChatCompletionResponse;
    const content = payload.choices?.[0]?.message?.content;
    const parsedJson = parseContent(content);
    if (parsedJson === null) {
      return fallback(input, 'AI response was not valid JSON');
    }

    const parsedPlan = DietPlanSchema.safeParse(parsedJson);
    if (!parsedPlan.success) {
      return fallback(
        input,
        `AI JSON failed DietPlanSchema: ${parsedPlan.error.issues[0]?.message ?? 'unknown issue'}`,
      );
    }

    const allowedIds = new Set(allowedFoods(input).map((food) => food.id));
    const validationError = validatePlan(
      parsedPlan.data,
      input,
      allowedIds,
    );
    if (validationError) {
      return fallback(input, validationError);
    }

    return {
      plan: parsedPlan.data,
      source: 'ai',
      fallbackReason: null,
    };
  } catch (error) {
    const reason =
      error instanceof Error && error.name === 'AbortError'
        ? `AI timed out after ${AI_TIMEOUT_MS / 1000}s`
        : error instanceof Error
          ? `AI request failed: ${error.message}`
          : 'AI request failed';
    return fallback(input, reason);
  } finally {
    clearTimeout(timeout);
  }
}
