import type {
  BudgetTier,
  DaysPerWeek,
  DietType,
  Gender,
  Goal,
  HealthCondition,
  InjuryFlag,
} from '../schemas/onboarding.schema';
import {
  evaluateSafetyGate,
  type SafetyGateResult,
} from './safetyGate';

/**
 * Deterministic macro engine.
 * Source of truth: docs/05_COACHING_AND_ENGINEERING_RULES.md §C.1.
 *
 * No LLM, randomness or network access is involved. Every output is a pure
 * function of the validated onboarding profile.
 */

export const ACTIVITY_MULTIPLIERS: Record<DaysPerWeek, number> = {
  3: 1.375,
  4: 1.45,
  5: 1.525,
  6: 1.6,
};

export const CALORIE_FLOORS: Record<Gender, number> = {
  female: 1200,
  male: 1500,
  other: 1200,
};

const BASE_FAT_LOSS_DEFICIT_KCAL = 450;
const RECOMP_DEFICIT_KCAL = 150;
const MUSCLE_GAIN_SURPLUS_KCAL = 250;
const MIN_FATS_G = 45;
const MAX_FATS_G = 80;
const MIN_CARBS_G = 80;
const MIN_FIBER_G = 28;
const FIBER_G_PER_1000_KCAL = 14;

export interface MacroEngineInput {
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  goal: Goal;
  daysPerWeek: DaysPerWeek;
  dietType: DietType;
  budgetTier: BudgetTier;
  healthConditions: readonly HealthCondition[];
  injuryFlags?: readonly InjuryFlag[];
}

export type EnergyExpenditureInput = Pick<
  MacroEngineInput,
  | 'gender'
  | 'age'
  | 'heightCm'
  | 'weightKg'
  | 'daysPerWeek'
  | 'healthConditions'
>;

export interface EnergyExpenditure {
  bmrKcal: number;
  tdeeKcal: number;
  activityMultiplier: number;
  hypothyroidMultiplier: number;
}

export interface AdjustedWeight {
  /** Exact BMI (not rounded). */
  bmi: number;
  /** Exact ideal weight when BMI > 30, otherwise null. */
  idealWeightKg: number | null;
  /** Exact weight used for protein/fat calculations. */
  calcWeightKg: number;
}

export interface MacroEngineResult {
  bmi: number;
  idealWeightKg: number | null;
  calcWeightKg: number;
  bmrKcal: number;
  tdeeKcal: number;
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatsG: number;
  targetFiberG: number;
  macroCaloriesKcal: number;
  goalAdjustmentKcal: number;
  calorieFloorKcal: number;
  calorieFloorApplied: boolean;
  fatClampApplied: boolean;
  carbFloorApplied: boolean;
  targetCaloriesAdjustedForCarbs: boolean;
  deficitKcal: number;
  surplusKcal: number;
  safety: SafetyGateResult;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

export function calculateBmi(weightKg: number, heightCm: number): number {
  const heightM = heightCm / 100;
  return weightKg / (heightM * heightM);
}

/**
 * Exact BMI > 30 adjusted body weight rule from the coaching specification.
 * The returned values are unrounded so downstream macro math stays precise.
 */
export function calculateAdjustedWeight(
  weightKg: number,
  heightCm: number,
): AdjustedWeight {
  const bmi = calculateBmi(weightKg, heightCm);
  if (bmi > 30) {
    const heightM = heightCm / 100;
    const idealWeightKg = 24 * heightM * heightM;
    const calcWeightKg =
      idealWeightKg + 0.25 * (weightKg - idealWeightKg);
    return { bmi, idealWeightKg, calcWeightKg };
  }

  return { bmi, idealWeightKg: null, calcWeightKg: weightKg };
}

/**
 * Mifflin-St Jeor BMR always uses actual body weight. TDEE uses the
 * days-per-week activity multiplier and the -7% hypothyroid adjustment.
 */
export function calculateEnergyExpenditure(
  input: EnergyExpenditureInput,
): EnergyExpenditure {
  const baseMetabolicRate =
    10 * input.weightKg +
    6.25 * input.heightCm -
    5 * input.age +
    (input.gender === 'male' ? 5 : -161);

  const activityMultiplier = ACTIVITY_MULTIPLIERS[input.daysPerWeek];
  const hypothyroidMultiplier = input.healthConditions.includes(
    'hypothyroidism',
  )
    ? 0.93
    : 1;

  const tdee =
    baseMetabolicRate * activityMultiplier * hypothyroidMultiplier;

  return {
    bmrKcal: Math.round(baseMetabolicRate),
    tdeeKcal: Math.round(tdee),
    activityMultiplier,
    hypothyroidMultiplier,
  };
}

export function getCalorieFloor(gender: Gender): number {
  return CALORIE_FLOORS[gender];
}

function getGoalAdjustmentKcal(
  goal: Goal,
  safety: SafetyGateResult,
): number {
  if (safety.isRestricted) {
    // Red-flag conditions lock the plan to maintenance TDEE.
    return 0;
  }

  if (goal === 'fat_loss') {
    const medicalCap = safety.deficitCapKcal;
    const deficit =
      medicalCap === null
        ? BASE_FAT_LOSS_DEFICIT_KCAL
        : Math.min(BASE_FAT_LOSS_DEFICIT_KCAL, medicalCap);
    return -deficit;
  }

  if (goal === 'recomp' || goal === 'general_strength') {
    return -RECOMP_DEFICIT_KCAL;
  }

  return MUSCLE_GAIN_SURPLUS_KCAL;
}

export function calculateMacros(input: MacroEngineInput): MacroEngineResult {
  const bmi = calculateBmi(input.weightKg, input.heightCm);
  const safety = evaluateSafetyGate({
    healthConditions: input.healthConditions,
    injuryFlags: input.injuryFlags,
    age: input.age,
    bmi,
  });
  const energy = calculateEnergyExpenditure(input);
  const adjustedWeight = calculateAdjustedWeight(
    input.weightKg,
    input.heightCm,
  );

  const calorieFloorKcal = getCalorieFloor(input.gender);
  const goalAdjustmentKcal = getGoalAdjustmentKcal(input.goal, safety);

  // Pregnancy blocks calorie targets entirely - return maintenance with a banner
  if (safety.blocksCalorieTargets) {
    const targetCalories = energy.tdeeKcal;
    const baseProteinPerKg =
      input.dietType === 'veg' && input.budgetTier === 'budget' ? 1.45 : 1.7;
    let targetProteinG = Math.round(
      baseProteinPerKg * adjustedWeight.calcWeightKg,
    );
    if (safety.proteinFloorGPerKg !== null) {
      targetProteinG = Math.max(
        targetProteinG,
        Math.round(safety.proteinFloorGPerKg * adjustedWeight.calcWeightKg),
      );
    }
    const rawFatsG = Math.round(0.7 * adjustedWeight.calcWeightKg);
    const clampedFatsG = clamp(rawFatsG, MIN_FATS_G, MAX_FATS_G);
    let targetFatsG = clampedFatsG;
    let targetCarbsG = Math.floor(
      (targetCalories - targetProteinG * 4 - targetFatsG * 9) / 4,
    );
    if (targetCarbsG < MIN_CARBS_G) {
      targetCarbsG = MIN_CARBS_G;
    }
    const targetFiberG = Math.max(
      MIN_FIBER_G,
      Math.round((targetCalories / 1000) * FIBER_G_PER_1000_KCAL),
    );
    const macroCaloriesKcal =
      targetProteinG * 4 + targetCarbsG * 4 + targetFatsG * 9;
    return {
      bmi: round1(adjustedWeight.bmi),
      idealWeightKg:
        adjustedWeight.idealWeightKg === null
          ? null
          : round1(adjustedWeight.idealWeightKg),
      calcWeightKg: round1(adjustedWeight.calcWeightKg),
      bmrKcal: energy.bmrKcal,
      tdeeKcal: energy.tdeeKcal,
      targetCalories,
      targetProteinG,
      targetCarbsG,
      targetFatsG,
      targetFiberG,
      macroCaloriesKcal,
      goalAdjustmentKcal: 0,
      calorieFloorKcal,
      calorieFloorApplied: false,
      fatClampApplied: clampedFatsG !== rawFatsG,
      carbFloorApplied: targetCarbsG === MIN_CARBS_G,
      targetCaloriesAdjustedForCarbs: false,
      deficitKcal: 0,
      surplusKcal: 0,
      safety,
    };
  }

  const preFloorCalories = energy.tdeeKcal + goalAdjustmentKcal;
  const calorieFloorApplied = preFloorCalories < calorieFloorKcal;
  let targetCalories = calorieFloorApplied
    ? calorieFloorKcal
    : preFloorCalories;

  const baseProteinPerKg =
    input.dietType === 'veg' && input.budgetTier === 'budget' ? 1.45 : 1.7;
  let targetProteinG = Math.round(
    baseProteinPerKg * adjustedWeight.calcWeightKg,
  );

  if (safety.proteinFloorGPerKg !== null) {
    targetProteinG = Math.max(
      targetProteinG,
      Math.round(safety.proteinFloorGPerKg * adjustedWeight.calcWeightKg),
    );
  }

  const rawFatsG = Math.round(0.7 * adjustedWeight.calcWeightKg);
  const clampedFatsG = clamp(rawFatsG, MIN_FATS_G, MAX_FATS_G);
  let targetFatsG = clampedFatsG;

  let targetCarbsG = Math.floor(
    (targetCalories - targetProteinG * 4 - targetFatsG * 9) / 4,
  );
  const carbFloorApplied = targetCarbsG < MIN_CARBS_G;

  let targetCaloriesAdjustedForCarbs = false;
  if (carbFloorApplied) {
    // First reduce fat toward its 45 g minimum, then, only if still needed,
    // raise calories so the 80 g carb floor is never violated.
    const maxFatsForCarbFloor = Math.floor(
      (targetCalories - targetProteinG * 4 - MIN_CARBS_G * 4) / 9,
    );
    if (maxFatsForCarbFloor < targetFatsG) {
      targetFatsG = Math.max(MIN_FATS_G, maxFatsForCarbFloor);
      targetCarbsG = Math.floor(
        (targetCalories - targetProteinG * 4 - targetFatsG * 9) / 4,
      );
    }

    if (targetCarbsG < MIN_CARBS_G) {
      targetCarbsG = MIN_CARBS_G;
      targetCalories =
        targetProteinG * 4 + targetFatsG * 9 + targetCarbsG * 4;
      targetCaloriesAdjustedForCarbs = true;
    }
  }

  // 14 g fiber per 1,000 kcal, never below the 28 g product default.
  const targetFiberG = Math.max(
    MIN_FIBER_G,
    Math.round((targetCalories / 1000) * FIBER_G_PER_1000_KCAL),
  );

  const macroCaloriesKcal =
    targetProteinG * 4 + targetCarbsG * 4 + targetFatsG * 9;

  return {
    bmi: round1(adjustedWeight.bmi),
    idealWeightKg:
      adjustedWeight.idealWeightKg === null
        ? null
        : round1(adjustedWeight.idealWeightKg),
    calcWeightKg: round1(adjustedWeight.calcWeightKg),
    bmrKcal: energy.bmrKcal,
    tdeeKcal: energy.tdeeKcal,
    targetCalories,
    targetProteinG,
    targetCarbsG,
    targetFatsG,
    targetFiberG,
    macroCaloriesKcal,
    goalAdjustmentKcal,
    calorieFloorKcal,
    calorieFloorApplied,
    fatClampApplied: clampedFatsG !== rawFatsG,
    carbFloorApplied,
    targetCaloriesAdjustedForCarbs,
    deficitKcal: Math.max(0, energy.tdeeKcal - targetCalories),
    surplusKcal: Math.max(0, targetCalories - energy.tdeeKcal),
    safety,
  };
}
