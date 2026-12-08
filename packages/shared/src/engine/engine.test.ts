import { describe, expect, it } from 'vitest';
import {
  ACTIVITY_MULTIPLIERS,
  CALORIE_FLOORS,
  DOCTOR_CLEARANCE_BANNER,
  INDIAN_FOODS,
  MEDICAL_DISCLAIMER,
  buildDietFallback,
  calculateAdjustedWeight,
  calculateBmi,
  calculateEnergyExpenditure,
  calculateMacros,
  evaluateSafetyGate,
  getCalorieFloor,
  type MacroEngineInput,
} from '../index';

interface ExpectedMacros {
  bmrKcal: number;
  tdeeKcal: number;
  targetCalories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  floorApplied: boolean;
}

interface ProfileCase {
  label: string;
  input: MacroEngineInput;
  expected: ExpectedMacros;
}

/**
 * Ten spec-locked profiles from roadmap Task 1.3.
 * Expected values are hand-computed from §C.1 of the coaching rules.
 */
const PROFILES = {
  pcosHypothyroidBmi34: {
    label: 'Female BMI 34 + PCOS + Hypothyroidism (fat loss, 4 days)',
    input: {
      gender: 'female',
      age: 32,
      heightCm: 160,
      weightKg: 88,
      goal: 'fat_loss',
      daysPerWeek: 4,
      dietType: 'non_veg',
      budgetTier: 'moderate',
      healthConditions: ['pcos_pcod', 'hypothyroidism'],
    },
    expected: {
      bmrKcal: 1559,
      tdeeKcal: 2102,
      targetCalories: 1802,
      proteinG: 116,
      carbsG: 226,
      fatsG: 48,
      floorApplied: false,
    },
  },
  petiteFemaleFatLoss: {
    label: 'Petite female 48 kg (fat loss, 3 days, veg budget)',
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
    expected: {
      bmrKcal: 1168,
      tdeeKcal: 1606,
      targetCalories: 1200,
      proteinG: 70,
      carbsG: 128,
      fatsG: 45,
      floorApplied: true,
    },
  },
  malePowerlifter: {
    label: 'Male powerlifter (SBD, 6 days)',
    input: {
      gender: 'male',
      age: 28,
      heightCm: 180,
      weightKg: 95,
      goal: 'powerlifting_sbd',
      daysPerWeek: 6,
      dietType: 'non_veg',
      budgetTier: 'flexible',
      healthConditions: [],
    },
    expected: {
      bmrKcal: 1940,
      tdeeKcal: 3104,
      targetCalories: 3354,
      proteinG: 162,
      carbsG: 525,
      fatsG: 67,
      floorApplied: false,
    },
  },
  pregnantRedFlag: {
    label: 'Pregnant red-flag profile (general strength, 4 days)',
    input: {
      gender: 'female',
      age: 30,
      heightCm: 165,
      weightKg: 65,
      goal: 'general_strength',
      daysPerWeek: 4,
      dietType: 'non_veg',
      budgetTier: 'moderate',
      healthConditions: ['pregnancy'],
    },
    expected: {
      bmrKcal: 1370,
      tdeeKcal: 1987,
      targetCalories: 1987,
      proteinG: 111,
      carbsG: 282,
      fatsG: 46,
      floorApplied: false,
    },
  },
  bmi30Boundary: {
    label: 'Male BMI exactly 30 (recomp, 5 days)',
    input: {
      gender: 'male',
      age: 35,
      heightCm: 175,
      weightKg: 91.875,
      goal: 'recomp',
      daysPerWeek: 5,
      dietType: 'non_veg',
      budgetTier: 'moderate',
      healthConditions: [],
    },
    expected: {
      bmrKcal: 1843,
      tdeeKcal: 2810,
      targetCalories: 2660,
      proteinG: 156,
      carbsG: 365,
      fatsG: 64,
      floorApplied: false,
    },
  },
  femalePcosOnly: {
    label: 'Female PCOS only (fat loss, 4 days, veg)',
    input: {
      gender: 'female',
      age: 26,
      heightCm: 162,
      weightKg: 62,
      goal: 'fat_loss',
      daysPerWeek: 4,
      dietType: 'veg',
      budgetTier: 'moderate',
      healthConditions: ['pcos_pcod'],
    },
    expected: {
      bmrKcal: 1342,
      tdeeKcal: 1945,
      targetCalories: 1595,
      proteinG: 105,
      carbsG: 192,
      fatsG: 45,
      floorApplied: false,
    },
  },
  maleHypothyroidOnly: {
    label: 'Male hypothyroid only (fat loss, 5 days)',
    input: {
      gender: 'male',
      age: 40,
      heightCm: 172,
      weightKg: 78,
      goal: 'fat_loss',
      daysPerWeek: 5,
      dietType: 'non_veg',
      budgetTier: 'moderate',
      healthConditions: ['hypothyroidism'],
    },
    expected: {
      bmrKcal: 1660,
      tdeeKcal: 2354,
      targetCalories: 2054,
      proteinG: 133,
      carbsG: 256,
      fatsG: 55,
      floorApplied: false,
    },
  },
  vegBudgetRecomp: {
    label: 'Vegetarian budget male (recomp, 4 days)',
    input: {
      gender: 'male',
      age: 30,
      heightCm: 175,
      weightKg: 70,
      goal: 'recomp',
      daysPerWeek: 4,
      dietType: 'veg',
      budgetTier: 'budget',
      healthConditions: [],
    },
    expected: {
      bmrKcal: 1649,
      tdeeKcal: 2391,
      targetCalories: 2241,
      proteinG: 102,
      carbsG: 348,
      fatsG: 49,
      floorApplied: false,
    },
  },
  olderFemaleStrength: {
    label: 'Older female general strength (3 days, eggetarian)',
    input: {
      gender: 'female',
      age: 55,
      heightCm: 158,
      weightKg: 68,
      goal: 'general_strength',
      daysPerWeek: 3,
      dietType: 'eggetarian',
      budgetTier: 'moderate',
      healthConditions: [],
    },
    expected: {
      bmrKcal: 1232,
      tdeeKcal: 1693,
      targetCalories: 1543,
      proteinG: 116,
      carbsG: 161,
      fatsG: 48,
      floorApplied: false,
    },
  },
  maleFatLoss: {
    label: 'Male fat loss (5 days)',
    input: {
      gender: 'male',
      age: 33,
      heightCm: 178,
      weightKg: 82,
      goal: 'fat_loss',
      daysPerWeek: 5,
      dietType: 'non_veg',
      budgetTier: 'moderate',
      healthConditions: [],
    },
    expected: {
      bmrKcal: 1773,
      tdeeKcal: 2703,
      targetCalories: 2253,
      proteinG: 139,
      carbsG: 296,
      fatsG: 57,
      floorApplied: false,
    },
  },
} as const satisfies Record<string, ProfileCase>;

const PROFILE_CASES: readonly ProfileCase[] = Object.values(PROFILES);

describe('BMI and adjusted body weight', () => {
  it('computes BMI from exact height in metres', () => {
    expect(calculateBmi(88, 160)).toBeCloseTo(34.375, 5);
    expect(calculateBmi(91.875, 175)).toBeCloseTo(30, 10);
  });

  it('does not adjust weight at a BMI of exactly 30', () => {
    const adjusted = calculateAdjustedWeight(91.875, 175);
    expect(adjusted.bmi).toBeCloseTo(30, 10);
    expect(adjusted.idealWeightKg).toBeNull();
    expect(adjusted.calcWeightKg).toBe(91.875);
  });

  it('uses the ideal-weight + 25% excess formula when BMI > 30', () => {
    const adjusted = calculateAdjustedWeight(88, 160);
    const heightM = 1.6;
    const idealWeightKg = 24 * heightM * heightM;

    expect(adjusted.bmi).toBeGreaterThan(30);
    expect(adjusted.idealWeightKg).toBeCloseTo(idealWeightKg, 10);
    expect(adjusted.calcWeightKg).toBeCloseTo(
      idealWeightKg + 0.25 * (88 - idealWeightKg),
      10,
    );
  });
});

describe('Energy expenditure', () => {
  it('uses the exact days-per-week activity multipliers', () => {
    expect(ACTIVITY_MULTIPLIERS).toEqual({
      3: 1.375,
      4: 1.45,
      5: 1.525,
      6: 1.6,
    });
  });

  it('uses the male Mifflin-St Jeor constant', () => {
    const energy = calculateEnergyExpenditure({
      gender: 'male',
      age: 28,
      heightCm: 180,
      weightKg: 95,
      daysPerWeek: 6,
      healthConditions: [],
    });

    expect(energy.bmrKcal).toBe(1940);
    expect(energy.tdeeKcal).toBe(3104);
    expect(energy.hypothyroidMultiplier).toBe(1);
  });

  it('uses the female/other Mifflin-St Jeor constant', () => {
    const energy = calculateEnergyExpenditure({
      gender: 'other',
      age: 30,
      heightCm: 165,
      weightKg: 65,
      daysPerWeek: 4,
      healthConditions: [],
    });

    expect(energy.bmrKcal).toBe(1370);
    expect(energy.tdeeKcal).toBe(1987);
  });

  it('applies the -7% hypothyroid TDEE adjustment', () => {
    const energy = calculateEnergyExpenditure({
      gender: 'male',
      age: 40,
      heightCm: 172,
      weightKg: 78,
      daysPerWeek: 5,
      healthConditions: ['hypothyroidism'],
    });

    expect(energy.hypothyroidMultiplier).toBe(0.93);
    expect(energy.tdeeKcal).toBe(2354);
  });
});

describe('Medical safety gate', () => {
  it('keeps a profile with no flags in standard mode', () => {
    const safety = evaluateSafetyGate({ healthConditions: [], age: 30, bmi: 22 });

    expect(safety.mode).toBe('standard');
    expect(safety.isRestricted).toBe(false);
    expect(safety.isModifiedRecovery).toBe(false);
    expect(safety.lowGiMode).toBe(false);
    expect(safety.deficitCapKcal).toBeNull();
    expect(safety.volumeReductionPercent).toBe(0);
    expect(safety.rpeCap).toBeNull();
    expect(safety.bannedMethods).toEqual([]);
    expect(safety.hypothyroidTdeeMultiplier).toBe(1);
    expect(safety.proteinFloorGPerKg).toBeNull();
    expect(safety.neatStepRange).toBeNull();
    expect(safety.requiresMedicalDisclaimer).toBe(false);
    expect(safety.requiresDoctorClearance).toBe(false);
    expect(safety.isYouthLowBmi).toBe(false);
    expect(safety.isPregnancy).toBe(false);
    expect(safety.blocksCalorieTargets).toBe(false);
  });

  it('applies the PCOS modified-recovery rules', () => {
    const safety = evaluateSafetyGate({ healthConditions: ['pcos_pcod'], age: 30, bmi: 22 });

    expect(safety.mode).toBe('modified_recovery');
    expect(safety.lowGiMode).toBe(true);
    expect(safety.deficitCapKcal).toBe(350);
    expect(safety.volumeReductionPercent).toBe(15);
    expect(safety.rpeCap).toBe(8);
    expect([...safety.bannedMethods].sort()).toEqual([
      'drop_set',
      'giant_set',
      'myo_reps',
    ]);
    expect(safety.proteinFloorGPerKg).toBe(1.6);
    expect(safety.neatStepRange).toEqual({ min: 7000, max: 8000 });
    expect(safety.requiresMedicalDisclaimer).toBe(true);
    expect(safety.requiresDoctorClearance).toBe(false);
    expect(safety.isYouthLowBmi).toBe(false);
    expect(safety.isPregnancy).toBe(false);
  });

  it('applies the hypothyroid cap and TDEE multiplier', () => {
    const safety = evaluateSafetyGate({ healthConditions: ['hypothyroidism'], age: 30, bmi: 22 });

    expect(safety.mode).toBe('modified_recovery');
    expect(safety.lowGiMode).toBe(false);
    expect(safety.deficitCapKcal).toBe(300);
    expect(safety.volumeReductionPercent).toBe(15);
    expect(safety.rpeCap).toBe(8);
    expect(safety.bannedMethods).toHaveLength(3);
    expect(safety.hypothyroidTdeeMultiplier).toBe(0.93);
    expect(safety.proteinFloorGPerKg).toBeNull();
    expect(safety.neatStepRange).toBeNull();
  });

  it('never stacks PCOS + hypothyroid modifiers', () => {
    const safety = evaluateSafetyGate({
      healthConditions: ['pcos_pcod', 'hypothyroidism'],
      age: 30,
      bmi: 22,
    });

    expect(safety.mode).toBe('modified_recovery');
    expect(safety.deficitCapKcal).toBe(300);
    expect(safety.volumeReductionPercent).toBe(20);
    expect(safety.rpeCap).toBe(8);
    expect(safety.bannedMethods).toHaveLength(3);
    expect(safety.lowGiMode).toBe(true);
    expect(safety.hypothyroidTdeeMultiplier).toBe(0.93);
  });

  it('hard-gates every red-flag condition to maintenance', () => {
    for (const condition of [
      'pregnancy',
      'hyperthyroidism',
      'heart_hypertension',
      'diabetes_insulin',
    ] as const) {
      const safety = evaluateSafetyGate({ healthConditions: [condition], age: 30, bmi: 22 });

      expect(safety.mode, condition).toBe('restricted_general');
      expect(safety.isRestricted, condition).toBe(true);
      expect(safety.deficitCapKcal, condition).toBe(0);
      expect(safety.rpeCap, condition).toBe(7);
      expect([...safety.bannedMethods].sort(), condition).toEqual([
        'drop_set',
        'giant_set',
        'rpt',
      ]);
      expect(safety.requiresDoctorClearance, condition).toBe(true);
      expect(safety.doctorClearanceBanner, condition).toBe(
        DOCTOR_CLEARANCE_BANNER,
      );
      expect(safety.disclaimerText, condition).toBe(MEDICAL_DISCLAIMER);
    }
  });

  it('lets a red flag outrank a metabolic modifier', () => {
    const safety = evaluateSafetyGate({
      healthConditions: ['pcos_pcod', 'pregnancy'],
      age: 30,
      bmi: 22,
    });

    expect(safety.mode).toBe('restricted_general');
    expect(safety.deficitCapKcal).toBe(0);
    expect(safety.rpeCap).toBe(7);
    expect(safety.blocksCalorieTargets).toBe(true);
    // PCOS nutrition support still applies while training stays restricted.
    expect(safety.lowGiMode).toBe(true);
    expect(safety.isPregnancy).toBe(true);
  });

  it('records injuries without changing the medical mode', () => {
    const safety = evaluateSafetyGate({
      healthConditions: ['none'],
      injuryFlags: ['lower_back', 'knee'],
      age: 30,
      bmi: 22,
    });

    expect(safety.mode).toBe('standard');
    expect(safety.activeInjuryFlags).toEqual(['lower_back', 'knee']);
    expect(safety.requiresMedicalDisclaimer).toBe(true);
    expect(safety.requiresDoctorClearance).toBe(false);
  });

  it("drops the 'none' sentinel from injury flags", () => {
    const safety = evaluateSafetyGate({
      healthConditions: [],
      injuryFlags: ['none'],
      age: 30,
      bmi: 22,
    });

    expect(safety.activeInjuryFlags).toEqual([]);
    expect(safety.requiresMedicalDisclaimer).toBe(false);
  });

  // Youth / Low-BMI gate tests
  describe('Youth / Low-BMI safety gate', () => {
    it('triggers for age 17 (under 18)', () => {
      const safety = evaluateSafetyGate({ healthConditions: [], age: 17, bmi: 22 });

      expect(safety.isYouthLowBmi).toBe(true);
      expect(safety.isRestricted).toBe(true);
      expect(safety.deficitCapKcal).toBe(0);
      expect(safety.rpeCap).toBe(7);
      expect(safety.bannedMethods).toContain('rpt');
      expect(safety.bannedMethods).toContain('top_backoff');
      expect(safety.youthLowBmiBanner).toContain('Train under adult and professional supervision');
      expect(safety.requiresDoctorClearance).toBe(true);
      expect(safety.requiresMedicalDisclaimer).toBe(true);
    });

    it('does not trigger for age 18 (18 is allowed)', () => {
      const safety = evaluateSafetyGate({ healthConditions: [], age: 18, bmi: 22 });

      expect(safety.isYouthLowBmi).toBe(false);
      expect(safety.isRestricted).toBe(false);
      expect(safety.deficitCapKcal).toBeNull();
      expect(safety.rpeCap).toBeNull();
    });

    it('triggers for BMI 18.4 (under 18.5)', () => {
      const safety = evaluateSafetyGate({ healthConditions: [], age: 25, bmi: 18.4 });

      expect(safety.isYouthLowBmi).toBe(true);
      expect(safety.deficitCapKcal).toBe(0);
      expect(safety.rpeCap).toBe(7);
    });

    it('does not trigger for BMI 18.5 (18.5 is allowed)', () => {
      const safety = evaluateSafetyGate({ healthConditions: [], age: 25, bmi: 18.5 });

      expect(safety.isYouthLowBmi).toBe(false);
      expect(safety.deficitCapKcal).toBeNull();
      expect(safety.rpeCap).toBeNull();
    });

    it('blocks calorie deficit for 14-year-old with fat_loss goal', () => {
      const macros = calculateMacros({
        gender: 'male',
        age: 14,
        heightCm: 165,
        weightKg: 55,
        goal: 'fat_loss',
        daysPerWeek: 4,
        dietType: 'non_veg',
        budgetTier: 'moderate',
        healthConditions: [],
        injuryFlags: [],
      });

      expect(macros.safety.isYouthLowBmi).toBe(true);
      expect(macros.safety.deficitCapKcal).toBe(0);
      expect(macros.targetCalories).toBe(macros.tdeeKcal); // Maintenance only
      expect(macros.deficitKcal).toBe(0);
    });
  });

  // Pregnancy tests
  describe('Pregnancy safety gate', () => {
    it('blocks calorie targets and diet plan generation', () => {
      const safety = evaluateSafetyGate({ healthConditions: ['pregnancy'], age: 28, bmi: 23 });

      expect(safety.isPregnancy).toBe(true);
      expect(safety.blocksCalorieTargets).toBe(true);
      expect(safety.deficitCapKcal).toBe(0);
      expect(safety.rpeCap).toBe(7);
      expect(safety.pregnancyBanner).toContain('follow your doctor or dietitian');
    });

    it('returns maintenance calories in macro engine', () => {
      const macros = calculateMacros({
        gender: 'female',
        age: 28,
        heightCm: 165,
        weightKg: 65,
        goal: 'fat_loss',
        daysPerWeek: 4,
        dietType: 'veg',
        budgetTier: 'moderate',
        healthConditions: ['pregnancy'],
        injuryFlags: [],
      });

      expect(macros.safety.blocksCalorieTargets).toBe(true);
      expect(macros.targetCalories).toBe(macros.tdeeKcal);
      expect(macros.goalAdjustmentKcal).toBe(0);
      expect(macros.safety.pregnancyBanner).toContain('follow your doctor or dietitian');
    });
  });

  // Allergen tests
  describe('Allergen filtering', () => {
    it('filters milk allergen from diet fallback', () => {
      const target = {
        calories: 2000,
        proteinG: 120,
        carbsG: 200,
        fatsG: 70,
        fiberG: 28,
      };

      const plan = buildDietFallback({
        dailyTarget: target,
        dietType: 'veg',
        kitchenSetup: 'home_food',
        lowGiMode: false,
        budgetTier: 'moderate',
        mealsPerDay: 4,
        allergyFlags: ['milk'],
        jainDiet: false,
      });

      for (const meal of plan.meals) {
        for (const option of [meal.primary, ...meal.swaps]) {
          for (const item of option.items) {
            const food = INDIAN_FOODS.find((f) => f.id === item.foodId);
            if (food) {
              expect(food.allergens).not.toContain('milk');
            }
          }
        }
      }
    });

    it('filters peanut allergen from diet fallback', () => {
      const target = {
        calories: 2000,
        proteinG: 120,
        carbsG: 200,
        fatsG: 70,
        fiberG: 28,
      };

      const plan = buildDietFallback({
        dailyTarget: target,
        dietType: 'veg',
        kitchenSetup: 'home_food',
        lowGiMode: false,
        budgetTier: 'moderate',
        mealsPerDay: 4,
        allergyFlags: ['peanut'],
        jainDiet: false,
      });

      for (const meal of plan.meals) {
        for (const option of [meal.primary, ...meal.swaps]) {
          for (const item of option.items) {
            const food = INDIAN_FOODS.find((f) => f.id === item.foodId);
            if (food) {
              expect(food.allergens).not.toContain('peanut');
            }
          }
        }
      }
    });

    it('filters tree_nut allergen from diet fallback', () => {
      const target = {
        calories: 2000,
        proteinG: 120,
        carbsG: 200,
        fatsG: 70,
        fiberG: 28,
      };

      const plan = buildDietFallback({
        dailyTarget: target,
        dietType: 'veg',
        kitchenSetup: 'home_food',
        lowGiMode: false,
        budgetTier: 'moderate',
        mealsPerDay: 4,
        allergyFlags: ['tree_nut'],
        jainDiet: false,
      });

      for (const meal of plan.meals) {
        for (const option of [meal.primary, ...meal.swaps]) {
          for (const item of option.items) {
            const food = INDIAN_FOODS.find((f) => f.id === item.foodId);
            if (food) {
              expect(food.allergens).not.toContain('tree_nut');
            }
          }
        }
      }
    });

    it('filters soy allergen from diet fallback', () => {
      const target = {
        calories: 2000,
        proteinG: 120,
        carbsG: 200,
        fatsG: 70,
        fiberG: 28,
      };

      const plan = buildDietFallback({
        dailyTarget: target,
        dietType: 'veg',
        kitchenSetup: 'home_food',
        lowGiMode: false,
        budgetTier: 'moderate',
        mealsPerDay: 4,
        allergyFlags: ['soy'],
        jainDiet: false,
      });

      for (const meal of plan.meals) {
        for (const option of [meal.primary, ...meal.swaps]) {
          for (const item of option.items) {
            const food = INDIAN_FOODS.find((f) => f.id === item.foodId);
            if (food) {
              expect(food.allergens).not.toContain('soy');
            }
          }
        }
      }
    });

    it('filters gluten allergen from diet fallback', () => {
      const target = {
        calories: 2000,
        proteinG: 120,
        carbsG: 200,
        fatsG: 70,
        fiberG: 28,
      };

      const plan = buildDietFallback({
        dailyTarget: target,
        dietType: 'veg',
        kitchenSetup: 'home_food',
        lowGiMode: false,
        budgetTier: 'moderate',
        mealsPerDay: 4,
        allergyFlags: ['gluten'],
        jainDiet: false,
      });

      for (const meal of plan.meals) {
        for (const option of [meal.primary, ...meal.swaps]) {
          for (const item of option.items) {
            const food = INDIAN_FOODS.find((f) => f.id === item.foodId);
            if (food) {
              expect(food.allergens).not.toContain('gluten');
            }
          }
        }
      }
    });

    it('filters egg allergen from diet fallback', () => {
      const target = {
        calories: 2000,
        proteinG: 120,
        carbsG: 200,
        fatsG: 70,
        fiberG: 28,
      };

      const plan = buildDietFallback({
        dailyTarget: target,
        dietType: 'eggetarian',
        kitchenSetup: 'home_food',
        lowGiMode: false,
        budgetTier: 'moderate',
        mealsPerDay: 4,
        allergyFlags: ['egg'],
        jainDiet: false,
      });

      for (const meal of plan.meals) {
        for (const option of [meal.primary, ...meal.swaps]) {
          for (const item of option.items) {
            const food = INDIAN_FOODS.find((f) => f.id === item.foodId);
            if (food) {
              expect(food.allergens).not.toContain('egg');
            }
          }
        }
      }
    });

    it('filters fish allergen from diet fallback', () => {
      const target = {
        calories: 2000,
        proteinG: 120,
        carbsG: 200,
        fatsG: 70,
        fiberG: 28,
      };

      const plan = buildDietFallback({
        dailyTarget: target,
        dietType: 'non_veg',
        kitchenSetup: 'home_food',
        lowGiMode: false,
        budgetTier: 'moderate',
        mealsPerDay: 4,
        allergyFlags: ['fish'],
        jainDiet: false,
      });

      for (const meal of plan.meals) {
        for (const option of [meal.primary, ...meal.swaps]) {
          for (const item of option.items) {
            const food = INDIAN_FOODS.find((f) => f.id === item.foodId);
            if (food) {
              expect(food.allergens).not.toContain('fish');
            }
          }
        }
      }
    });
  });

  // Jain diet tests
  describe('Jain diet filtering', () => {
    it('excludes non-Jain foods from diet fallback', () => {
      const target = {
        calories: 2000,
        proteinG: 120,
        carbsG: 200,
        fatsG: 70,
        fiberG: 28,
      };

      const plan = buildDietFallback({
        dailyTarget: target,
        dietType: 'veg',
        kitchenSetup: 'home_food',
        lowGiMode: false,
        budgetTier: 'moderate',
        mealsPerDay: 4,
        allergyFlags: [],
        jainDiet: true,
      });

      for (const meal of plan.meals) {
        for (const option of [meal.primary, ...meal.swaps]) {
          for (const item of option.items) {
            const food = INDIAN_FOODS.find((f) => f.id === item.foodId);
            if (food) {
              expect(food.jainSafe).toBe(true);
            }
          }
        }
      }
    });

    it('excludes root vegetables (potato, sweet_potato) in Jain mode', () => {
      const target = {
        calories: 2000,
        proteinG: 120,
        carbsG: 200,
        fatsG: 70,
        fiberG: 28,
      };

      const plan = buildDietFallback({
        dailyTarget: target,
        dietType: 'veg',
        kitchenSetup: 'home_food',
        lowGiMode: false,
        budgetTier: 'moderate',
        mealsPerDay: 4,
        allergyFlags: [],
        jainDiet: true,
      });

      for (const meal of plan.meals) {
        for (const option of [meal.primary, ...meal.swaps]) {
          for (const item of option.items) {
            expect(item.foodId).not.toBe('potato_boiled');
            expect(item.foodId).not.toBe('sweet_potato');
          }
        }
      }
    });

    it('excludes fermented foods (curd, idli, sprouts) in Jain mode', () => {
      const target = {
        calories: 2000,
        proteinG: 120,
        carbsG: 200,
        fatsG: 70,
        fiberG: 28,
      };

      const plan = buildDietFallback({
        dailyTarget: target,
        dietType: 'veg',
        kitchenSetup: 'home_food',
        lowGiMode: false,
        budgetTier: 'moderate',
        mealsPerDay: 4,
        allergyFlags: [],
        jainDiet: true,
      });

      for (const meal of plan.meals) {
        for (const option of [meal.primary, ...meal.swaps]) {
          for (const item of option.items) {
            expect(item.foodId).not.toBe('curd');
            expect(item.foodId).not.toBe('idli');
            expect(item.foodId).not.toBe('sprouts');
          }
        }
      }
    });

    it('excludes animal products (egg, chicken, fish) in Jain mode', () => {
      const target = {
        calories: 2000,
        proteinG: 120,
        carbsG: 200,
        fatsG: 70,
        fiberG: 28,
      };

      const plan = buildDietFallback({
        dailyTarget: target,
        dietType: 'non_veg',
        kitchenSetup: 'home_food',
        lowGiMode: false,
        budgetTier: 'moderate',
        mealsPerDay: 4,
        allergyFlags: [],
        jainDiet: true,
      });

      for (const meal of plan.meals) {
        for (const option of [meal.primary, ...meal.swaps]) {
          for (const item of option.items) {
            const food = INDIAN_FOODS.find((f) => f.id === item.foodId);
            if (food) {
              expect(food.jainSafe).toBe(true);
            }
          }
        }
      }
    });
  });
});

describe('Macro engine — 10 verified profiles', () => {
  it('matches the hand-computed BMR, TDEE and macro table', () => {
    for (const profile of PROFILE_CASES) {
      const result = calculateMacros(profile.input);

      expect(result.bmrKcal, profile.label).toBe(profile.expected.bmrKcal);
      expect(result.tdeeKcal, profile.label).toBe(profile.expected.tdeeKcal);
      expect(result.targetCalories, profile.label).toBe(
        profile.expected.targetCalories,
      );
      expect(result.targetProteinG, profile.label).toBe(
        profile.expected.proteinG,
      );
      expect(result.targetCarbsG, profile.label).toBe(profile.expected.carbsG);
      expect(result.targetFatsG, profile.label).toBe(profile.expected.fatsG);
      expect(result.calorieFloorApplied, profile.label).toBe(
        profile.expected.floorApplied,
      );
    }
  });

  it('computes BMR from actual body weight for every profile', () => {
    for (const profile of PROFILE_CASES) {
      const result = calculateMacros(profile.input);
      const { weightKg, heightCm, age, gender } = profile.input;
      const expectedBmr =
        10 * weightKg +
        6.25 * heightCm -
        5 * age +
        (gender === 'male' ? 5 : -161);

      expect(result.bmrKcal, profile.label).toBe(Math.round(expectedBmr));
    }
  });

  it('applies adjusted body weight only above BMI 30', () => {
    for (const profile of PROFILE_CASES) {
      const result = calculateMacros(profile.input);
      const { weightKg, heightCm } = profile.input;
      const heightM = heightCm / 100;
      const bmi = weightKg / (heightM * heightM);

      expect(result.bmi, profile.label).toBeCloseTo(bmi, 1);

      if (bmi > 30) {
        const idealWeightKg = 24 * heightM * heightM;
        const calcWeightKg =
          idealWeightKg + 0.25 * (weightKg - idealWeightKg);

        expect(result.idealWeightKg, profile.label).not.toBeNull();
        expect(result.calcWeightKg, profile.label).toBeCloseTo(
          calcWeightKg,
          1,
        );
      } else {
        expect(result.idealWeightKg, profile.label).toBeNull();
        expect(result.calcWeightKg, profile.label).toBeCloseTo(weightKg, 1);
      }
    }
  });

  it('never breaches a calorie floor', () => {
    for (const profile of PROFILE_CASES) {
      const result = calculateMacros(profile.input);
      const floor = getCalorieFloor(profile.input.gender);

      expect(result.calorieFloorKcal, profile.label).toBe(floor);
      expect(result.targetCalories, profile.label).toBeGreaterThanOrEqual(
        floor,
      );
    }

    expect(CALORIE_FLOORS).toEqual({
      female: 1200,
      male: 1500,
      other: 1200,
    });
  });

  it('never drops carbs below 80 g/day and keeps fats within 45–80 g', () => {
    for (const profile of PROFILE_CASES) {
      const result = calculateMacros(profile.input);

      expect(result.targetCarbsG, profile.label).toBeGreaterThanOrEqual(80);
      expect(result.targetFatsG, profile.label).toBeGreaterThanOrEqual(45);
      expect(result.targetFatsG, profile.label).toBeLessThanOrEqual(80);
      expect(result.targetProteinG, profile.label).toBeGreaterThan(0);
      expect(result.targetFiberG, profile.label).toBeGreaterThanOrEqual(28);
    }
  });

  it('keeps macro calories reconciled with target calories', () => {
    for (const profile of PROFILE_CASES) {
      const result = calculateMacros(profile.input);
      const macroCalories =
        result.targetProteinG * 4 +
        result.targetCarbsG * 4 +
        result.targetFatsG * 9;

      expect(result.macroCaloriesKcal, profile.label).toBe(macroCalories);
      expect(
        result.targetCalories - macroCalories,
        profile.label,
      ).toBeGreaterThanOrEqual(0);
      expect(result.targetCalories - macroCalories, profile.label).toBeLessThan(
        4,
      );
    }
  });

  it('applies the documented protein rules', () => {
    for (const profile of PROFILE_CASES) {
      const result = calculateMacros(profile.input);
      const { calcWeightKg } = calculateAdjustedWeight(
        profile.input.weightKg,
        profile.input.heightCm,
      );
      const basePerKg =
        profile.input.dietType === 'veg' &&
        profile.input.budgetTier === 'budget'
          ? 1.45
          : 1.7;
      const proteinPerKg = profile.input.healthConditions.includes('pcos_pcod')
        ? Math.max(basePerKg, 1.6)
        : basePerKg;

      expect(result.targetProteinG, profile.label).toBe(
        Math.round(proteinPerKg * calcWeightKg),
      );
    }
  });

  it('caps fat-loss deficits for PCOS and hypothyroid clients', () => {
    for (const key of [
      'pcosHypothyroidBmi34',
      'femalePcosOnly',
      'maleHypothyroidOnly',
    ] as const) {
      const result = calculateMacros(PROFILES[key].input);

      expect(result.safety.deficitCapKcal).not.toBeNull();
      expect(result.deficitKcal, key).toBeLessThanOrEqual(
        result.safety.deficitCapKcal ?? 0,
      );
    }

    expect(calculateMacros(PROFILES.maleFatLoss.input).deficitKcal).toBe(450);
  });
});

describe('Macro engine — named roadmap profiles', () => {
  it('Female BMI 34 + PCOS + Hypothyroid uses adjusted weight and strictest caps', () => {
    const result = calculateMacros(PROFILES.pcosHypothyroidBmi34.input);

    expect(result.bmi).toBeCloseTo(34.4, 1);
    expect(result.idealWeightKg).toBeCloseTo(61.4, 1);
    expect(result.calcWeightKg).toBeCloseTo(68.1, 1);
    expect(result.targetCalories).toBe(1802);
    expect(result.deficitKcal).toBe(300);
    expect(result.carbFloorApplied).toBe(false);

    const safety = result.safety;
    expect(safety.mode).toBe('modified_recovery');
    expect(safety.deficitCapKcal).toBe(300);
    expect(safety.volumeReductionPercent).toBe(20);
    expect(safety.rpeCap).toBe(8);
    expect(safety.lowGiMode).toBe(true);
    expect(safety.hypothyroidTdeeMultiplier).toBe(0.93);
    expect(safety.bannedMethods).toHaveLength(3);
  });

  it('Petite female 48 kg fat loss respects the 1,200 kcal floor', () => {
    const result = calculateMacros(PROFILES.petiteFemaleFatLoss.input);

    expect(result.targetCalories).toBe(1200);
    expect(result.calorieFloorApplied).toBe(true);
    expect(result.targetFatsG).toBe(45);
    expect(result.targetCarbsG).toBe(128);
    expect(result.deficitKcal).toBe(406);
    expect(result.safety.mode).toBe('standard');
  });

  it('Male powerlifter receives the +250 kcal surplus', () => {
    const result = calculateMacros(PROFILES.malePowerlifter.input);

    expect(result.targetCalories).toBe(3354);
    expect(result.goalAdjustmentKcal).toBe(250);
    expect(result.surplusKcal).toBe(250);
    expect(result.deficitKcal).toBe(0);
    expect(result.targetProteinG).toBe(162);
    expect(result.targetCarbsG).toBe(525);
  });

  it('Pregnant red-flag profile is locked to maintenance with a doctor banner', () => {
    const result = calculateMacros(PROFILES.pregnantRedFlag.input);

    expect(result.targetCalories).toBe(result.tdeeKcal);
    expect(result.goalAdjustmentKcal).toBe(0);
    expect(result.deficitKcal).toBe(0);
    expect(result.surplusKcal).toBe(0);
    expect(result.safety.mode).toBe('restricted_general');
    expect(result.safety.rpeCap).toBe(7);
    expect(result.safety.deficitCapKcal).toBe(0);
    expect(result.safety.doctorClearanceBanner).toBe(
      DOCTOR_CLEARANCE_BANNER,
    );
    expect([...result.safety.bannedMethods].sort()).toEqual([
      'drop_set',
      'giant_set',
      'rpt',
    ]);
  });

  it('blocks fat-loss deficits and hypertrophy surpluses for red-flag clients', () => {
    const base = PROFILES.pregnantRedFlag.input;

    for (const goal of ['fat_loss', 'hypertrophy'] as const) {
      const result = calculateMacros({ ...base, goal });

      expect(result.targetCalories, goal).toBe(result.tdeeKcal);
      expect(result.goalAdjustmentKcal, goal).toBe(0);
      expect(result.deficitKcal, goal).toBe(0);
      expect(result.surplusKcal, goal).toBe(0);
    }
  });

  it('Vegetarian budget clients use the 1.45 g/kg protein rule', () => {
    const result = calculateMacros(PROFILES.vegBudgetRecomp.input);

    expect(result.targetProteinG).toBe(102);
    expect(result.targetProteinG).toBe(
      Math.round(1.45 * PROFILES.vegBudgetRecomp.input.weightKg),
    );
  });
});
