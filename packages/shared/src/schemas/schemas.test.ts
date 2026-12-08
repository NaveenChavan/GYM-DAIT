import { describe, expect, it } from 'vitest';
import {
  CoachPlanUpdateInputSchema,
  DietPlanSchema,
  OnboardingInputSchema,
  RegisterInputSchema,
  SyncBatchInputSchema,
  WorkoutPlanSchema,
} from '../index';
import type {
  ChangePasswordInput,
  CoachPlanUpdateInput,
  DietPlanJSON,
  LoginInput,
  OnboardingInput,
  RegisterInput,
  SyncBatchInput,
  WorkoutPlanJSON,
} from '../index';

/** Compile-time proof that every Task 1.1 contract is exported from the barrel. */
type ExportedContracts = {
  register: RegisterInput;
  login: LoginInput;
  changePassword: ChangePasswordInput;
  onboarding: OnboardingInput;
  workout: WorkoutPlanJSON;
  diet: DietPlanJSON;
  sync: SyncBatchInput;
  coachPlan: CoachPlanUpdateInput;
};
const exportedContracts: ExportedContracts | null = null;
void exportedContracts;

function first<T>(values: readonly T[]): T {
  const value = values[0];
  if (value === undefined) {
    throw new Error('Fixture array is unexpectedly empty');
  }
  return value;
}

function makeExercise(order: number) {
  return {
    order,
    exerciseId: `exercise_${order}`,
    name: `Exercise ${order}`,
    tier: 1 as const,
    method: 'straight' as const,
    supersetGroup: null,
    sets: 3,
    repRange: '5-8',
    targetRpe: 8,
    restSeconds: 150,
    progressionHint: 'Add 2.5 kg once all sets reach the top of the range.',
    shortCue: 'Brace hard and control the eccentric.',
  };
}

function makeWorkoutPlan() {
  return {
    splitName: 'Upper / Lower (3-Day)',
    safetyBanner: '',
    days: [1, 2, 3].map((dayIndex) => ({
      dayIndex,
      dayTitle: `Training Day ${dayIndex}`,
      estimatedMinutes: 55,
      exercises: [1, 2, 3, 4].map(makeExercise),
    })),
  };
}

function makeMealOption(label: string) {
  return {
    label,
    items: [{ foodId: 'rolled_oats', gramsOrUnits: '80g' }],
    calories: 600,
    proteinG: 25,
    carbsG: 80,
    fatsG: 15,
  };
}

function makeDietPlan() {
  return {
    dailyTarget: {
      calories: 2150,
      proteinG: 135,
      carbsG: 240,
      fatsG: 65,
      fiberG: 30,
    },
    lowGiMode: true,
    coachingSummary: 'High-protein, kitchen-realistic Indian blueprint.',
    meals: ['meal_1', 'meal_2', 'meal_3'].map((mealSlot, index) => ({
      mealSlot,
      slotLabel: `Meal ${index + 1}`,
      primary: makeMealOption('Oats + milk + banana'),
      swaps: [
        makeMealOption('Eggs + toast'),
        makeMealOption('Soya chunks + roti'),
      ],
    })),
  };
}

function makeOnboardingInput() {
  return {
    gender: 'female',
    age: 29,
    heightCm: 162,
    weightKg: 74,
    healthConditions: ['pcos_pcod'],
    injuryFlags: ['none'],
    medicalDisclaimerAccepted: true,
    goal: 'fat_loss',
    experienceLevel: 'beginner',
    daysPerWeek: 4,
    sessionMinutes: 60,
    equipment: 'full_commercial_gym',
    priorityMuscles: ['glutes'],
    trackingMode: 'simple',
    dietType: 'veg',
    kitchenSetup: 'home_food',
    mealsPerDay: 4,
    budgetTier: 'moderate',
  };
}

function makeSyncBatch() {
  const sessionId = 'client_1_2026-12-07_d1';
  return {
    sessions: [
      { id: sessionId, logDate: '2026-12-07', dayIndex: 1 },
    ],
    setLogs: [
      {
        id: `${sessionId}_barbell_bench_press_s1`,
        sessionId,
        exerciseId: 'barbell_bench_press',
        setNumber: 1,
        weightKg: 62.5,
        reps: 5,
        rpe: 8,
      },
    ],
    dietLogs: [
      {
        id: 'client_1_2026-12-07_meal_1',
        logDate: '2026-12-07',
        mealSlot: 'meal_1',
        status: 'eaten',
        selectedLabel: 'Oats + milk + banana',
        caloriesKcal: 600,
        proteinG: 24,
      },
    ],
    checkins: [
      {
        id: 'client_1_2026-12-07',
        logDate: '2026-12-07',
        weightKg: 74.2,
        energyScore: 4,
      },
    ],
  };
}

describe('Auth contracts', () => {
  it('accepts a valid registration and normalizes the email', () => {
    const parsed = RegisterInputSchema.parse({
      name: 'Naveen',
      email: '  NAVEEN@Example.COM ',
      password: 'strong-pass-123',
      role: 'coach',
      phoneWhatsapp: '9876543210',
    });

    expect(parsed.email).toBe('naveen@example.com');
  });

  it('rejects unknown fields and invalid Indian phone numbers', () => {
    const base = {
      name: 'Naveen',
      email: 'naveen@example.com',
      password: 'strong-pass-123',
      role: 'client',
    };

    expect(
      RegisterInputSchema.safeParse({ ...base, isAdmin: true }).success,
    ).toBe(false);
    expect(
      RegisterInputSchema.safeParse({ ...base, phoneWhatsapp: '12345' }).success,
    ).toBe(false);
  });
});

describe('Onboarding contract', () => {
  it('accepts a valid PCOS profile with disclaimer consent', () => {
    const parsed = OnboardingInputSchema.parse(makeOnboardingInput());
    expect(parsed.healthConditions).toEqual(['pcos_pcod']);
    expect(parsed.mealsPerDay).toBe(4);
  });

  it('requires the disclaimer when any health or injury flag is set', () => {
    const input = { ...makeOnboardingInput(), medicalDisclaimerAccepted: false };
    expect(OnboardingInputSchema.safeParse(input).success).toBe(false);
  });

  it("rejects 'none' mixed with other health conditions", () => {
    const input = {
      ...makeOnboardingInput(),
      healthConditions: ['none', 'pcos_pcod'],
    };
    expect(OnboardingInputSchema.safeParse(input).success).toBe(false);
  });
});

describe('WorkoutPlan contract', () => {
  it('accepts a structurally valid 3-day plan', () => {
    const parsed = WorkoutPlanSchema.parse(makeWorkoutPlan());
    expect(parsed.days).toHaveLength(3);
    expect(first(parsed.days).exercises).toHaveLength(4);
  });

  it('rejects fewer than 4 exercises per day', () => {
    const plan = makeWorkoutPlan();
    const day = first(plan.days);
    day.exercises = day.exercises.slice(0, 3);
    expect(WorkoutPlanSchema.safeParse(plan).success).toBe(false);
  });

  it('rejects inverted rep ranges and duplicate day indexes', () => {
    const inverted = makeWorkoutPlan();
    first(first(inverted.days).exercises).repRange = '8-5';
    expect(WorkoutPlanSchema.safeParse(inverted).success).toBe(false);

    const duplicateDay = makeWorkoutPlan();
    first(duplicateDay.days).dayIndex = 2;
    expect(WorkoutPlanSchema.safeParse(duplicateDay).success).toBe(false);
  });
});

describe('DietPlan contract', () => {
  it('accepts a valid 3-meal plan with exactly 2 swaps per meal', () => {
    const parsed = DietPlanSchema.parse(makeDietPlan());
    expect(parsed.meals).toHaveLength(3);
    expect(first(parsed.meals).swaps).toHaveLength(2);
    expect(parsed.dailyTarget.carbsG).toBeGreaterThanOrEqual(80);
  });

  it('rejects a meal without 2 swap options', () => {
    const plan = makeDietPlan();
    first(plan.meals).swaps = [makeMealOption('Only one swap')];
    expect(DietPlanSchema.safeParse(plan).success).toBe(false);
  });
});

describe('SyncBatch contract', () => {
  it('defaults omitted arrays and fills session defaults', () => {
    const parsed = SyncBatchInputSchema.parse({});
    expect(parsed.sessions).toEqual([]);
    expect(parsed.setLogs).toEqual([]);
    expect(parsed.dietLogs).toEqual([]);
    expect(parsed.checkins).toEqual([]);

    const withBatch = SyncBatchInputSchema.parse(makeSyncBatch());
    expect(first(withBatch.sessions).status).toBe('in_progress');
    expect(first(withBatch.sessions).isLowEnergyMode).toBe(false);
  });

  it('rejects non-fractional weights and impossible calendar dates', () => {
    const badWeight = makeSyncBatch();
    first(badWeight.setLogs).weightKg = 60.1;
    expect(SyncBatchInputSchema.safeParse(badWeight).success).toBe(false);

    const badDate = makeSyncBatch();
    first(badDate.checkins).logDate = '2026-02-30';
    expect(SyncBatchInputSchema.safeParse(badDate).success).toBe(false);
  });
});

describe('CoachPlanUpdate contract', () => {
  it('discriminates workout and diet plan updates', () => {
    expect(
      CoachPlanUpdateInputSchema.safeParse({
        planType: 'workout',
        plan: makeWorkoutPlan(),
      }).success,
    ).toBe(true);

    expect(
      CoachPlanUpdateInputSchema.safeParse({
        planType: 'diet',
        plan: makeDietPlan(),
      }).success,
    ).toBe(true);
  });

  it('rejects a mismatched plan type', () => {
    expect(
      CoachPlanUpdateInputSchema.safeParse({
        planType: 'workout',
        plan: makeDietPlan(),
      }).success,
    ).toBe(false);
  });
});
