import { describe, expect, it } from 'vitest';
import {
  EXERCISES,
  WorkoutPlanSchema,
  buildDietFallback,
  buildWorkoutPlan,
  evaluateSafetyGate,
  getAllowedMethods,
  isMethodAllowed,
  validateDietPlanSafety,
  validateWorkoutPlanSafety,
  type DaysPerWeek,
  type DietPlanJSON,
  type Equipment,
  type EquipmentType,
  type ExperienceLevel,
  type Goal,
  type InjuryFlag,
  type MethodGateInput,
  type MuscleGroup,
  type PriorityMuscle,
  type SessionMinutes,
  type SplitEngineInput,
  type WorkoutPlanJSON,
} from '../index';

const EXPERIENCES: readonly ExperienceLevel[] = [
  'beginner',
  'intermediate',
  'advanced',
];
const GOALS: readonly Goal[] = [
  'fat_loss',
  'hypertrophy',
  'recomp',
  'powerlifting_sbd',
  'general_strength',
];
const DAY_COUNTS: readonly DaysPerWeek[] = [3, 4, 5, 6];
const SESSION_MINUTES: readonly SessionMinutes[] = [40, 60, 80];

const EQUIPMENT_ACCESS: Record<Equipment, readonly EquipmentType[]> = {
  full_commercial_gym: [
    'barbell',
    'dumbbell',
    'machine',
    'cable',
    'bodyweight',
    'ez_bar',
    'trap_bar',
    'ab_wheel',
  ],
  basic_free_weights: ['barbell', 'dumbbell', 'bodyweight', 'ez_bar'],
  home_dumbbells: ['dumbbell', 'bodyweight'],
};

const EXERCISE_BY_ID = new Map(
  EXERCISES.map((exercise) => [exercise.id, exercise]),
);

function makeInput(
  overrides: Partial<SplitEngineInput & { age: number; bmi: number }> = {},
): SplitEngineInput & { age: number; bmi: number } {
  return {
    daysPerWeek: 4,
    experienceLevel: 'intermediate',
    goal: 'hypertrophy',
    sessionMinutes: 60,
    equipment: 'full_commercial_gym',
    priorityMuscles: [],
    healthConditions: [],
    injuryFlags: [],
    age: 30,
    bmi: 22,
    ...overrides,
  };
}

function allExercises(plan: WorkoutPlanJSON) {
  return plan.days.flatMap((day) => day.exercises);
}

function totalSets(plan: WorkoutPlanJSON): number {
  return allExercises(plan).reduce(
    (sum, exercise) => sum + exercise.sets,
    0,
  );
}

function weeklySets(plan: WorkoutPlanJSON): Map<MuscleGroup, number> {
  const counts = new Map<MuscleGroup, number>();
  for (const exercise of allExercises(plan)) {
    const muscle = EXERCISE_BY_ID.get(exercise.exerciseId)?.primaryMuscle;
    if (!muscle) {
      continue;
    }
    counts.set(muscle, (counts.get(muscle) ?? 0) + exercise.sets);
  }
  return counts;
}

function expectValidPlan(
  plan: WorkoutPlanJSON,
  input: SplitEngineInput,
): void {
  expect(plan.days).toHaveLength(input.daysPerWeek);
  expect(plan.splitName.length).toBeGreaterThan(0);
  expect(plan.safetyBanner.length).toBeLessThanOrEqual(400);

  for (const day of plan.days) {
    expect(day.exercises.length).toBeGreaterThanOrEqual(4);
    expect(day.exercises.length).toBeLessThanOrEqual(6);
    expect(day.estimatedMinutes).toBe(input.sessionMinutes);
    expect(new Set(day.exercises.map((exercise) => exercise.exerciseId)).size).toBe(
      day.exercises.length,
    );

    const methodCounts = new Map<string, number>();
    for (const exercise of day.exercises) {
      methodCounts.set(
        exercise.method,
        (methodCounts.get(exercise.method) ?? 0) + 1,
      );
      if (exercise.method === 'superset') {
        expect(exercise.supersetGroup).not.toBeNull();
      } else {
        expect(exercise.supersetGroup).toBeNull();
      }
    }

    for (const method of [
      'top_backoff',
      'rpt',
      'drop_set',
      'myo_reps',
      'diamond_pyramid',
      'giant_set',
    ] as const) {
      expect(methodCounts.get(method) ?? 0).toBeLessThanOrEqual(1);
    }
    expect(methodCounts.get('superset') ?? 0).toBeLessThanOrEqual(4);

    day.exercises.forEach((exercise, index) => {
      expect(exercise.order).toBe(index + 1);
      const seed = EXERCISE_BY_ID.get(exercise.exerciseId);
      expect(seed, exercise.exerciseId).toBeDefined();
      if (!seed) {
        return;
      }

      expect(exercise.name).toBe(seed.name);
      expect(exercise.tier).toBe(seed.tier);
      expect(exercise.shortCue).toBe(seed.shortCue);
      expect(
        seed.equipment.some((equipment) =>
          EQUIPMENT_ACCESS[input.equipment].includes(equipment),
        ),
        `${seed.id} needs unavailable equipment`,
      ).toBe(true);

      for (const flag of input.injuryFlags ?? []) {
        if (flag === 'none') {
          continue;
        }
        expect(
          seed.contraindicatedInjuries.filter(
            (injury) => injury === flag,
          ),
          `${seed.id} is unsafe for ${flag}`,
        ).toHaveLength(0);
      }
    });
  }

  expect(() => WorkoutPlanSchema.parse(plan)).not.toThrow();
}

describe('Split matrix', () => {
  it('builds a valid plan for every days × experience × goal combination', () => {
    for (const daysPerWeek of DAY_COUNTS) {
      for (const experienceLevel of EXPERIENCES) {
        for (const goal of GOALS) {
          const input = makeInput({
            daysPerWeek,
            experienceLevel,
            goal,
          });
          const label = `${daysPerWeek}d ${experienceLevel} ${goal}`;
          const plan = buildWorkoutPlan(input);

          expect(plan.days, label).toHaveLength(daysPerWeek);
          expectValidPlan(plan, input);
        }
      }
    }
  });

  it('honours the 40 / 60 / 80 minute exercise counts', () => {
    for (const sessionMinutes of SESSION_MINUTES) {
      const input = makeInput({ sessionMinutes });
      const plan = buildWorkoutPlan(input);
      const expected =
        sessionMinutes === 40 ? 4 : sessionMinutes === 60 ? 5 : 6;

      for (const day of plan.days) {
        expect(day.exercises, `${sessionMinutes} min`).toHaveLength(expected);
      }
    }
  });

  it('caps beginner six-day PPL at four exercises per day', () => {
    const input = makeInput({
      daysPerWeek: 6,
      experienceLevel: 'beginner',
      sessionMinutes: 80,
    });
    const plan = buildWorkoutPlan(input);

    expect(plan.days).toHaveLength(6);
    for (const day of plan.days) {
      expect(day.exercises).toHaveLength(4);
    }
  });
});

describe('Experience method gating', () => {
  it('never gives a beginner anything except straight sets', () => {
    for (const daysPerWeek of DAY_COUNTS) {
      for (const goal of GOALS) {
        const input = makeInput({
          daysPerWeek,
          goal,
          experienceLevel: 'beginner',
        });
        const plan = buildWorkoutPlan(input);

        for (const exercise of allExercises(plan)) {
          expect(
            exercise.method,
            `${daysPerWeek}d ${goal} ${exercise.exerciseId}`,
          ).toBe('straight');
        }
      }
    }
  });

  it('allows only straight sets for beginners at every tier', () => {
    const safety = evaluateSafetyGate({ healthConditions: [], age: 30, bmi: 22 });
    for (const tier of [1, 2, 3] as const) {
      const allowed = getAllowedMethods({
        experienceLevel: 'beginner',
        goal: 'hypertrophy',
        sessionMinutes: 60,
        tier,
        safety,
      });
      expect(allowed).toEqual(['straight']);
    }
  });
});

describe('Injury substitutions', () => {
  it('never gives a lower-back client a lower-back-contraindicated lift', () => {
    for (const daysPerWeek of DAY_COUNTS) {
      for (const equipment of [
        'full_commercial_gym',
        'home_dumbbells',
      ] as const) {
        const input = makeInput({
          daysPerWeek,
          equipment,
          injuryFlags: ['lower_back'],
        });
        const plan = buildWorkoutPlan(input);

        expectValidPlan(plan, input);
        expect(
          allExercises(plan).some(
            (exercise) => exercise.exerciseId === 'conventional_deadlift',
          ),
          `${daysPerWeek}d ${equipment}`,
        ).toBe(false);
      }
    }
  });

  it('keeps every exercise safe for knee, shoulder and wrist flags', () => {
    for (const injury of [
      'knee',
      'shoulder',
      'wrist',
    ] as const satisfies readonly InjuryFlag[]) {
      const input = makeInput({
        daysPerWeek: 5,
        injuryFlags: [injury],
      });
      const plan = buildWorkoutPlan(input);

      expectValidPlan(plan, input);
      for (const exercise of allExercises(plan)) {
        const seed = EXERCISE_BY_ID.get(exercise.exerciseId);
        expect(seed?.contraindicatedInjuries, injury).not.toContain(injury);
      }
    }
  });

  it('still returns four exercises per day when all four joints are flagged', () => {
    const input = makeInput({
      daysPerWeek: 4,
      equipment: 'home_dumbbells',
      injuryFlags: ['lower_back', 'knee', 'shoulder', 'wrist'],
    });
    const plan = buildWorkoutPlan(input);

    expectValidPlan(plan, input);
    for (const day of plan.days) {
      expect(day.exercises.length).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('Equipment constraints', () => {
  it('uses only available equipment for every setup', () => {
    for (const equipment of [
      'full_commercial_gym',
      'basic_free_weights',
      'home_dumbbells',
    ] as const) {
      const input = makeInput({ equipment });
      const plan = buildWorkoutPlan(input);

      expectValidPlan(plan, input);
      for (const exercise of allExercises(plan)) {
        const seed = EXERCISE_BY_ID.get(exercise.exerciseId);
        expect(seed).toBeDefined();
        expect(
          seed?.equipment.some((item) =>
            EQUIPMENT_ACCESS[equipment].includes(item),
          ),
        ).toBe(true);
      }
    }
  });

  it('never gives home-dumbbell clients machines, cables or barbells', () => {
    const plan = buildWorkoutPlan(
      makeInput({ equipment: 'home_dumbbells' }),
    );

    for (const exercise of allExercises(plan)) {
      const seed = EXERCISE_BY_ID.get(exercise.exerciseId);
      expect(seed).toBeDefined();
      expect(seed?.equipment).not.toContain('machine');
      expect(seed?.equipment).not.toContain('cable');
      expect(seed?.equipment).not.toContain('barbell');
      expect(seed?.equipment).not.toContain('ez_bar');
      expect(seed?.equipment).not.toContain('trap_bar');
      expect(seed?.equipment).not.toContain('ab_wheel');
    }
  });
});

const ANTAGONISTS: Partial<Record<MuscleGroup, readonly MuscleGroup[]>> = {
  chest: ['lats', 'upper_back'],
  lats: ['chest'],
  upper_back: ['chest'],
  biceps: ['triceps'],
  triceps: ['biceps'],
  quads: ['hamstrings'],
  hamstrings: ['quads'],
  front_delts: ['rear_delts'],
  rear_delts: ['front_delts'],
};

function gateInput(
  overrides: Partial<MethodGateInput> = {},
): MethodGateInput {
  return {
    experienceLevel: 'intermediate',
    goal: 'hypertrophy',
    sessionMinutes: 60,
    tier: 2,
    safety: evaluateSafetyGate({ healthConditions: [], age: 30, bmi: 22 }),
    isPriorityMuscle: false,
    ...overrides,
  };
}

describe('Medical volume and RPE caps', () => {
  it('cuts PCOS + hypothyroid volume by 20%, not 30%', () => {
    const standardInput = makeInput({
      daysPerWeek: 5,
      experienceLevel: 'advanced',
      goal: 'hypertrophy',
      priorityMuscles: ['arms'],
    });
    const combinedInput = makeInput({
      ...standardInput,
      healthConditions: ['pcos_pcod', 'hypothyroidism'],
    });
    const standard = buildWorkoutPlan(standardInput);
    const combined = buildWorkoutPlan(combinedInput);
    const standardTotal = totalSets(standard);
    const combinedTotal = totalSets(combined);

    expect(combinedTotal).toBe(Math.round(standardTotal * 0.8));
    expect(combinedTotal).toBeLessThan(standardTotal);
    expect(combinedTotal).toBeGreaterThan(Math.round(standardTotal * 0.7));

    for (const exercise of allExercises(combined)) {
      expect(exercise.targetRpe).toBeLessThanOrEqual(8);
      expect(['drop_set', 'myo_reps', 'giant_set']).not.toContain(
        exercise.method,
      );
    }

    expect(combined.safetyBanner).toContain('PCOS + hypothyroid');
  });

  it('applies the 15% PCOS-only and hypothyroid-only volume cuts', () => {
    const standardInput = makeInput({
      daysPerWeek: 5,
      experienceLevel: 'advanced',
      goal: 'hypertrophy',
      priorityMuscles: ['arms'],
    });
    const standardTotal = totalSets(buildWorkoutPlan(standardInput));

    for (const condition of ['pcos_pcod', 'hypothyroidism'] as const) {
      const plan = buildWorkoutPlan({
        ...standardInput,
        healthConditions: [condition],
      });

      expect(totalSets(plan), condition).toBe(
        Math.round(standardTotal * 0.85),
      );
      expect(plan.safetyBanner).toContain(
        condition === 'pcos_pcod' ? 'PCOS modifier' : 'hypothyroid modifier',
      );
      for (const exercise of allExercises(plan)) {
        expect(exercise.targetRpe).toBeLessThanOrEqual(8);
        expect(['drop_set', 'myo_reps', 'giant_set']).not.toContain(
          exercise.method,
        );
      }
    }
  });

  it('hard-gates red-flag clients to RPE 7 and no maximal methods', () => {
    const input = makeInput({
      daysPerWeek: 4,
      experienceLevel: 'advanced',
      goal: 'powerlifting_sbd',
      healthConditions: ['pregnancy'],
    });
    const plan = buildWorkoutPlan(input);

    expect(plan.safetyBanner).toContain('Please follow your doctor or dietitian');
    for (const exercise of allExercises(plan)) {
      expect(exercise.targetRpe).toBeLessThanOrEqual(7);
      expect([
        'drop_set',
        'rpt',
        'giant_set',
        'top_backoff',
      ]).not.toContain(exercise.method);
    }
  });
});

describe('Method permission matrix', () => {
  it('blocks every special method for beginners', () => {
    for (const method of [
      'top_backoff',
      'rpt',
      'superset',
      'diamond_pyramid',
      'drop_set',
      'myo_reps',
      'giant_set',
    ] as const) {
      expect(
        isMethodAllowed(
          method,
          gateInput({ experienceLevel: 'beginner', isPriorityMuscle: true }),
        ),
        method,
      ).toBe(false);
    }
  });

  it('enforces tier and experience gates', () => {
    expect(
      isMethodAllowed(
        'top_backoff',
        gateInput({ experienceLevel: 'intermediate', tier: 1 }),
      ),
    ).toBe(true);
    expect(
      isMethodAllowed(
        'top_backoff',
        gateInput({ experienceLevel: 'intermediate', tier: 2 }),
      ),
    ).toBe(false);
    expect(
      isMethodAllowed(
        'rpt',
        gateInput({ experienceLevel: 'intermediate', tier: 1 }),
      ),
    ).toBe(true);
    expect(
      isMethodAllowed(
        'diamond_pyramid',
        gateInput({ experienceLevel: 'intermediate', tier: 2 }),
      ),
    ).toBe(true);
    expect(
      isMethodAllowed(
        'diamond_pyramid',
        gateInput({ experienceLevel: 'intermediate', tier: 1 }),
      ),
    ).toBe(false);
    expect(
      isMethodAllowed(
        'myo_reps',
        gateInput({ experienceLevel: 'intermediate', tier: 3 }),
      ),
    ).toBe(false);
    expect(
      isMethodAllowed(
        'myo_reps',
        gateInput({ experienceLevel: 'advanced', tier: 3 }),
      ),
    ).toBe(true);
  });

  it('gates drop sets on priority isolation and medical status', () => {
    const pcos = evaluateSafetyGate({ healthConditions: ['pcos_pcod'], age: 30, bmi: 22 });
    const both = evaluateSafetyGate({
      healthConditions: ['pcos_pcod', 'hypothyroidism'],
      age: 30,
      bmi: 22,
    });
    const restricted = evaluateSafetyGate({
      healthConditions: ['pregnancy'],
      age: 30,
      bmi: 22,
    });

    expect(
      isMethodAllowed(
        'drop_set',
        gateInput({ tier: 3, isPriorityMuscle: true }),
      ),
    ).toBe(true);
    expect(
      isMethodAllowed(
        'drop_set',
        gateInput({ tier: 3, isPriorityMuscle: false }),
      ),
    ).toBe(false);
    expect(
      isMethodAllowed(
        'drop_set',
        gateInput({
          tier: 3,
          isPriorityMuscle: true,
          safety: pcos,
        }),
      ),
    ).toBe(false);
    expect(
      isMethodAllowed(
        'drop_set',
        gateInput({
          tier: 3,
          isPriorityMuscle: true,
          safety: both,
        }),
      ),
    ).toBe(false);
    expect(
      isMethodAllowed(
        'drop_set',
        gateInput({
          tier: 3,
          isPriorityMuscle: true,
          safety: restricted,
        }),
      ),
    ).toBe(false);
  });

  it('allows giant sets only for healthy 40-minute fat-loss clients', () => {
    const pcos = evaluateSafetyGate({ healthConditions: ['pcos_pcod'], age: 30, bmi: 22 });
    const restricted = evaluateSafetyGate({
      healthConditions: ['pregnancy'],
      age: 30,
      bmi: 22,
    });

    expect(
      isMethodAllowed(
        'giant_set',
        gateInput({
          goal: 'fat_loss',
          sessionMinutes: 40,
          tier: 3,
        }),
      ),
    ).toBe(true);
    expect(
      isMethodAllowed(
        'giant_set',
        gateInput({
          goal: 'hypertrophy',
          sessionMinutes: 40,
          tier: 3,
        }),
      ),
    ).toBe(false);
    expect(
      isMethodAllowed(
        'giant_set',
        gateInput({
          goal: 'fat_loss',
          sessionMinutes: 60,
          tier: 3,
        }),
      ),
    ).toBe(false);
    expect(
      isMethodAllowed(
        'giant_set',
        gateInput({
          goal: 'fat_loss',
          sessionMinutes: 40,
          tier: 3,
          safety: pcos,
        }),
      ),
    ).toBe(false);
    expect(
      isMethodAllowed(
        'giant_set',
        gateInput({
          goal: 'fat_loss',
          sessionMinutes: 40,
          tier: 3,
          safety: restricted,
        }),
      ),
    ).toBe(false);
  });

  it('gates supersets on time optimization or fat loss/recomp', () => {
    expect(
      isMethodAllowed(
        'superset',
        gateInput({ sessionMinutes: 40, tier: 2 }),
      ),
    ).toBe(true);
    expect(
      isMethodAllowed(
        'superset',
        gateInput({ sessionMinutes: 60, tier: 2 }),
      ),
    ).toBe(false);
    expect(
      isMethodAllowed(
        'superset',
        gateInput({
          sessionMinutes: 60,
          goal: 'fat_loss',
          tier: 2,
        }),
      ),
    ).toBe(true);
    expect(
      isMethodAllowed(
        'superset',
        gateInput({
          sessionMinutes: 60,
          goal: 'recomp',
          tier: 2,
        }),
      ),
    ).toBe(true);
  });

  it('blocks RPT and top-back-off in restricted mode', () => {
    const restricted = evaluateSafetyGate({
      healthConditions: ['pregnancy'],
      age: 30,
      bmi: 22,
    });

    expect(
      isMethodAllowed(
        'rpt',
        gateInput({
          experienceLevel: 'advanced',
          tier: 1,
          safety: restricted,
        }),
      ),
    ).toBe(false);
    expect(
      isMethodAllowed(
        'top_backoff',
        gateInput({
          experienceLevel: 'advanced',
          tier: 1,
          safety: restricted,
        }),
      ),
    ).toBe(false);
  });

  it('removes blocked methods from the allowed-method list', () => {
    const both = evaluateSafetyGate({
      healthConditions: ['pcos_pcod', 'hypothyroidism'],
      age: 30,
      bmi: 22,
    });
    const restricted = evaluateSafetyGate({
      healthConditions: ['pregnancy'],
      age: 30,
      bmi: 22,
    });

    const bothTierThree = getAllowedMethods(
      gateInput({ tier: 3, safety: both }),
    );
    expect(bothTierThree).not.toContain('drop_set');
    expect(bothTierThree).not.toContain('myo_reps');
    expect(bothTierThree).not.toContain('giant_set');

    const restrictedTierOne = getAllowedMethods(
      gateInput({
        experienceLevel: 'advanced',
        goal: 'powerlifting_sbd',
        tier: 1,
        safety: restricted,
      }),
    );
    expect(restrictedTierOne).not.toContain('rpt');
    expect(restrictedTierOne).not.toContain('top_backoff');
    expect(restrictedTierOne).not.toContain('drop_set');
    expect(restrictedTierOne).not.toContain('giant_set');
  });
});

describe('Priority muscles', () => {
  it('includes direct work for every priority option', () => {
    const cases: readonly {
      priority: PriorityMuscle;
      muscles: readonly MuscleGroup[];
      ids?: readonly string[];
    }[] = [
      {
        priority: 'upper_chest',
        muscles: ['chest'],
        ids: ['barbell_incline_bench_press', 'incline_dumbbell_press'],
      },
      {
        priority: 'back_width',
        muscles: ['lats'],
        ids: [
          'lat_pulldown',
          'pull_up',
          'chin_up',
          'straight_arm_pulldown',
        ],
      },
      { priority: 'glutes', muscles: ['glutes'] },
      { priority: 'arms', muscles: ['biceps'] },
      { priority: 'arms', muscles: ['triceps'] },
      { priority: 'shoulders', muscles: ['side_delts', 'rear_delts'] },
      { priority: 'quads', muscles: ['quads'] },
    ];

    for (const testCase of cases) {
      const plan = buildWorkoutPlan(
        makeInput({ priorityMuscles: [testCase.priority] }),
      );
      let covered = false;

      for (const exercise of allExercises(plan)) {
        const seed = EXERCISE_BY_ID.get(exercise.exerciseId);
        if (!seed || !testCase.muscles.includes(seed.primaryMuscle)) {
          continue;
        }
        if (testCase.ids && !testCase.ids.includes(seed.id)) {
          continue;
        }
        covered = true;
        break;
      }

      expect(
        covered,
        `${testCase.priority} -> ${testCase.muscles.join(',')}`,
      ).toBe(true);
    }
  });
});

describe('Weekly volume caps', () => {
  it('keeps primary-muscle sets inside the experience ranges', () => {
    const cases = [
      {
        input: makeInput({
          daysPerWeek: 3,
          experienceLevel: 'beginner',
        }),
        cap: 10,
      },
      {
        input: makeInput({
          daysPerWeek: 6,
          experienceLevel: 'intermediate',
          sessionMinutes: 80,
        }),
        cap: 16,
      },
      {
        input: makeInput({
          daysPerWeek: 4,
          experienceLevel: 'advanced',
        }),
        cap: 18,
      },
    ] as const;

    for (const testCase of cases) {
      const counts = weeklySets(buildWorkoutPlan(testCase.input));
      for (const [muscle, sets] of counts) {
        expect(
          sets,
          `${testCase.input.experienceLevel} ${muscle}`,
        ).toBeLessThanOrEqual(testCase.cap);
      }
    }
  });

  it('allows intermediate priority muscles up to 18 weekly sets', () => {
    const input = makeInput({
      daysPerWeek: 6,
      experienceLevel: 'intermediate',
      sessionMinutes: 80,
      priorityMuscles: ['arms'],
    });
    const counts = weeklySets(buildWorkoutPlan(input));

    expect(counts.get('biceps') ?? 0).toBeLessThanOrEqual(18);
    expect(counts.get('triceps') ?? 0).toBeLessThanOrEqual(18);
  });
});

describe('Superset pairing', () => {
  it('pairs antagonist exercises with a shared group id', () => {
    const input = makeInput({
      daysPerWeek: 4,
      goal: 'fat_loss',
      sessionMinutes: 40,
    });
    const plan = buildWorkoutPlan(input);

    expect(
      allExercises(plan).some(
        (exercise) => exercise.method === 'superset',
      ),
    ).toBe(true);

    for (const day of plan.days) {
      const groups = new Map<string, string[]>();

      for (const exercise of day.exercises) {
        if (exercise.method !== 'superset') {
          expect(exercise.supersetGroup).toBeNull();
          continue;
        }
        expect(exercise.supersetGroup).not.toBeNull();
        const group = exercise.supersetGroup ?? '';
        groups.set(group, [
          ...(groups.get(group) ?? []),
          exercise.exerciseId,
        ]);
      }

      for (const ids of groups.values()) {
        expect(ids).toHaveLength(2);
        const first = ids[0];
        const second = ids[1];
        if (!first || !second) {
          continue;
        }
        const firstMuscle = EXERCISE_BY_ID.get(first)?.primaryMuscle;
        const secondMuscle = EXERCISE_BY_ID.get(second)?.primaryMuscle;
        expect(firstMuscle).toBeDefined();
        expect(secondMuscle).toBeDefined();
        if (!firstMuscle || !secondMuscle) {
          continue;
        }
        expect(
          (ANTAGONISTS[firstMuscle] ?? []).includes(secondMuscle),
        ).toBe(true);
      }
    }
  });
});

// Coach plan edit safety validation tests
describe('Coach plan edit safety validation', () => {
  const standardSafety = evaluateSafetyGate({
    healthConditions: [],
    age: 30,
    bmi: 22,
  });

  function baseWorkoutPlan(): WorkoutPlanJSON {
    return buildWorkoutPlan(makeInput());
  }

  function baseDietPlan(): DietPlanJSON {
    return buildDietFallback({
      dailyTarget: {
        calories: 2000,
        proteinG: 120,
        carbsG: 200,
        fatsG: 70,
        fiberG: 28,
      },
      dietType: 'veg',
      kitchenSetup: 'home_food',
      lowGiMode: false,
      budgetTier: 'moderate',
      mealsPerDay: 4,
      allergyFlags: [],
      jainDiet: false,
    });
  }

  function dietContext(
    overrides: Partial<Parameters<typeof validateDietPlanSafety>[1]> = {},
  ): Parameters<typeof validateDietPlanSafety>[1] {
    return {
      safety: standardSafety,
      calorieFloorKcal: 1200,
      tdeeKcal: 2200,
      allergyFlags: [],
      jainDiet: false,
      ...overrides,
    };
  }

  it('accepts a plan produced by the engine', () => {
    expect(
      validateWorkoutPlanSafety(baseWorkoutPlan(), standardSafety),
    ).toBeNull();
    expect(validateDietPlanSafety(baseDietPlan(), dietContext())).toBeNull();
  });

  it('rejects a banned training method', () => {
    const safety = evaluateSafetyGate({
      healthConditions: ['pregnancy'],
      age: 30,
      bmi: 23,
    });
    const plan = baseWorkoutPlan();
    plan.days[0]!.exercises[0]!.method = 'drop_set';

    expect(validateWorkoutPlanSafety(plan, safety)?.message).toContain(
      'drop_set',
    );
  });

  it('rejects an RPE above the safety cap', () => {
    const safety = evaluateSafetyGate({
      healthConditions: [],
      age: 17,
      bmi: 22,
    });
    const plan = baseWorkoutPlan();
    // Strip methods the youth gate also bans so the RPE check is reached.
    for (const day of plan.days) {
      for (const exercise of day.exercises) {
        exercise.method = 'straight';
      }
    }
    plan.days[0]!.exercises[0]!.targetRpe = 8;

    expect(validateWorkoutPlanSafety(plan, safety)?.message).toContain(
      'safety cap of 7',
    );
  });

  it('rejects an exercise contraindicated by an active injury', () => {
    const safety = evaluateSafetyGate({
      healthConditions: [],
      injuryFlags: ['lower_back'],
      age: 30,
      bmi: 22,
    });
    const plan = baseWorkoutPlan();
    const exercise = plan.days[0]!.exercises[0]!;
    exercise.exerciseId = 'conventional_deadlift';
    exercise.name = 'Conventional Deadlift';

    expect(validateWorkoutPlanSafety(plan, safety)?.message).toContain(
      'lower_back',
    );
  });

  it('rejects a diet plan below the calorie floor', () => {
    const plan = baseDietPlan();

    expect(
      validateDietPlanSafety(plan, dietContext({ calorieFloorKcal: 2100 }))
        ?.message,
    ).toContain('daily floor of 2100');
  });

  it('rejects a diet plan with a deficit when the deficit cap is zero', () => {
    const safety = evaluateSafetyGate({
      healthConditions: [],
      age: 17,
      bmi: 22,
    });
    const plan = baseDietPlan();

    expect(
      validateDietPlanSafety(plan, dietContext({ safety, tdeeKcal: 2200 }))
        ?.message,
    ).toContain('deficit');
  });

  it('rejects any diet plan for a pregnant client', () => {
    const safety = evaluateSafetyGate({
      healthConditions: ['pregnancy'],
      age: 28,
      bmi: 23,
    });
    const plan = baseDietPlan();

    expect(
      validateDietPlanSafety(plan, dietContext({ safety }))?.message,
    ).toContain('blocked for pregnancy');
  });

  const ALLERGEN_FOODS = [
    ['milk', 'paneer'],
    ['peanut', 'peanut_butter'],
    ['tree_nut', 'almonds'],
    ['soy', 'soya_chunks'],
    ['gluten', 'wheat_roti'],
    ['egg', 'whole_egg'],
    ['fish', 'fish_rohu'],
  ] as const;

  it.each(ALLERGEN_FOODS)(
    'rejects %s allergen in a primary meal',
    (allergen, foodId) => {
      const plan = baseDietPlan();
      plan.meals[0]!.primary.items[0]!.foodId = foodId;

      const violation = validateDietPlanSafety(
        plan,
        dietContext({ allergyFlags: [allergen] }),
      );

      expect(violation?.message).toContain(allergen);
    },
  );

  it.each(ALLERGEN_FOODS)(
    'rejects %s allergen in a swap',
    (allergen, foodId) => {
      const plan = baseDietPlan();
      plan.meals[0]!.swaps[0]!.items[0]!.foodId = foodId;

      const violation = validateDietPlanSafety(
        plan,
        dietContext({ allergyFlags: [allergen] }),
      );

      expect(violation?.message).toContain(allergen);
    },
  );

  it('rejects non-Jain food in a primary meal', () => {
    const plan = baseDietPlan();
    plan.meals[0]!.primary.items[0]!.foodId = 'potato_boiled';

    const violation = validateDietPlanSafety(
      plan,
      dietContext({ jainDiet: true }),
    );

    expect(violation?.message).toContain('not Jain-safe');
  });

  it('rejects non-Jain food in a swap', () => {
    const plan = baseDietPlan();
    plan.meals[0]!.swaps[0]!.items[0]!.foodId = 'curd';

    const violation = validateDietPlanSafety(
      plan,
      dietContext({ jainDiet: true }),
    );

    expect(violation?.message).toContain('not Jain-safe');
  });
});
