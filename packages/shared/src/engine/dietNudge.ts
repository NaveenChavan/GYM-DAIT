/**
 * Offline, deterministic Smart Nudge for unplanned Indian meals.
 * Source of truth: docs/05_COACHING_AND_ENGINEERING_RULES.md §C.3.
 *
 * Never rewrites the rest of the day into absurd quantities. The message is
 * always one humane line and is safe to compute on-device without network.
 */

export type DietNudgeCategory =
  | 'within_budget'
  | 'small_bump'
  | 'moderate_excess'
  | 'heavy_meal';

export interface DietNudgeInput {
  /** Calories of the unplanned meal that was just logged. */
  unplannedCalories: number;
  /** Optional protein contribution of the unplanned meal. */
  unplannedProteinG?: number;
  /** Calories remaining before the unplanned meal was logged. */
  remainingCaloriesBeforeMeal: number;
  /** Protein remaining before the unplanned meal was logged. */
  remainingProteinG?: number;
  /** Optional preset id such as `biryani_plate` or `two_samosas`. */
  presetId?: string;
}

export interface DietNudgeResult {
  category: DietNudgeCategory;
  excessCalories: number;
  message: string;
  /** True when the next meal should lean on protein. */
  prioritiseProtein: boolean;
}

export interface UnplannedMealPreset {
  id: string;
  label: string;
  calories: number;
  proteinG: number;
}

/** Quick Indian presets used by the Diet Lite tracker (PRD §4.5). */
export const UNPLANNED_MEAL_PRESETS: readonly UnplannedMealPreset[] = [
  {
    id: 'biryani_plate',
    label: 'Biryani plate',
    calories: 650,
    proteinG: 20,
  },
  {
    id: 'two_samosas',
    label: '2 Samosas',
    calories: 300,
    proteinG: 6,
  },
  {
    id: 'two_pizza_slices',
    label: '2 Pizza slices',
    calories: 500,
    proteinG: 18,
  },
  {
    id: 'mithai',
    label: 'Mithai (2 pieces)',
    calories: 250,
    proteinG: 3,
  },
  {
    id: 'heavy_restaurant_meal',
    label: 'Heavy restaurant meal',
    calories: 900,
    proteinG: 30,
  },
  {
    id: 'extra_protein_shake',
    label: 'Extra protein shake',
    calories: 150,
    proteinG: 24,
  },
];

export function getUnplannedMealPreset(
  presetId: string,
): UnplannedMealPreset | null {
  return (
    UNPLANNED_MEAL_PRESETS.find((preset) => preset.id === presetId) ?? null
  );
}

/**
 * Exact rule boundaries from §C.3:
 * - excess <= 250 kcal: small bump
 * - excess 251–600 kcal: trim 1–2 rotis or half a bowl of rice
 * - excess > 600 kcal: never skip the next meal; go light and protein-first
 */
export function buildDietNudge(input: DietNudgeInput): DietNudgeResult {
  const excessCalories = Math.max(
    0,
    Math.round(input.unplannedCalories - input.remainingCaloriesBeforeMeal),
  );
  const remainingProtein = Math.max(0, input.remainingProteinG ?? 0);
  const prioritiseProtein =
    remainingProtein >= 25 || (input.unplannedProteinG ?? 0) < 15;

  if (excessCalories <= 0) {
    return {
      category: 'within_budget',
      excessCalories,
      message:
        'You are within today’s budget — keep your next meal as planned, zero stress.',
      prioritiseProtein,
    };
  }

  if (excessCalories <= 250) {
    return {
      category: 'small_bump',
      excessCalories,
      message:
        'Small bump — stick to your normal next meal, zero stress.',
      prioritiseProtein,
    };
  }

  if (excessCalories <= 600) {
    return {
      category: 'moderate_excess',
      excessCalories,
      message: `Calories are up by ~${excessCalories} kcal: trim 1–2 rotis or half a bowl of rice at your next meal, and keep your protein source unchanged.`,
      prioritiseProtein,
    };
  }

  return {
    category: 'heavy_meal',
    excessCalories,
    message:
      'Enjoyed a heavy meal — do NOT skip dinner or starve. Have a light protein-focused next meal (dal/paneer/eggs/whey + salad) and return to normal tomorrow.',
    prioritiseProtein: true,
  };
}
