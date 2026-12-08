import {
  EXERCISES,
  MUSCLE_GROUPS,
  type EquipmentType,
  type ExerciseSeed,
  type MuscleGroup,
  type TrainingTier,
} from '../data/exercises.seed';
import type {
  DaysPerWeek,
  Equipment,
  ExperienceLevel,
  Goal,
  HealthCondition,
  InjuryFlag,
  PriorityMuscle,
  SessionMinutes,
} from '../schemas/onboarding.schema';
import {
  WorkoutPlanSchema,
  type TrainingMethod,
  type WorkoutDay,
  type WorkoutExercise,
  type WorkoutPlanJSON,
} from '../schemas/workout.schema';
import {
  evaluateSafetyGate,
  type SafetyGateResult,
} from './safetyGate';

/**
 * Deterministic split selection, exercise builder and method gate.
 * Source of truth: docs/05_COACHING_AND_ENGINEERING_RULES.md Part A and
 * docs/04_STEP_BY_STEP_IMPLEMENTATION_ROADMAP.md Task 1.4.
 */

export interface SplitEngineInput {
  daysPerWeek: DaysPerWeek;
  experienceLevel: ExperienceLevel;
  goal: Goal;
  sessionMinutes: SessionMinutes;
  equipment: Equipment;
  priorityMuscles?: readonly PriorityMuscle[];
  healthConditions?: readonly HealthCondition[];
  injuryFlags?: readonly InjuryFlag[];
}

export interface MethodGateInput {
  experienceLevel: ExperienceLevel;
  goal: Goal;
  sessionMinutes: SessionMinutes;
  tier: TrainingTier;
  safety: SafetyGateResult;
  /** Required for `drop_set`: last set of a priority isolation only. */
  isPriorityMuscle?: boolean;
}

export interface MethodRule {
  method: TrainingMethod;
  minExperience: ExperienceLevel;
  allowedTiers: readonly TrainingTier[];
  maxPerSession: number;
  label: string;
}

const EXPERIENCE_RANK: Record<ExperienceLevel, number> = {
  beginner: 0,
  intermediate: 1,
  advanced: 2,
};

const SESSION_EXERCISES: Record<SessionMinutes, number> = {
  40: 4,
  60: 5,
  80: 6,
};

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

const PRIORITY_TARGETS: Record<PriorityMuscle, readonly MuscleGroup[]> = {
  upper_chest: ['chest'],
  back_width: ['lats'],
  glutes: ['glutes'],
  arms: ['biceps', 'triceps'],
  shoulders: ['front_delts', 'side_delts', 'rear_delts'],
  quads: ['quads'],
};

const PRIORITY_PREFERRED_IDS: Record<PriorityMuscle, readonly string[]> = {
  upper_chest: ['barbell_incline_bench_press', 'incline_dumbbell_press'],
  back_width: [
    'lat_pulldown',
    'pull_up',
    'chin_up',
    'straight_arm_pulldown',
  ],
  glutes: [
    'barbell_hip_thrust',
    'hip_thrust_machine',
    'glute_bridge',
    'cable_glute_kickback',
  ],
  arms: [
    'barbell_curl',
    'dumbbell_curl',
    'hammer_curl',
    'triceps_rope_pushdown',
  ],
  shoulders: [
    'dumbbell_lateral_raise',
    'cable_lateral_raise',
    'dumbbell_rear_delt_fly',
    'face_pull',
  ],
  quads: [
    'barbell_back_squat',
    'barbell_front_squat',
    'leg_press',
    'hack_squat',
  ],
};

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

const SLOT_PATTERN_PREFERENCES: readonly {
  match: string;
  ids: readonly string[];
}[] = [
  {
    match: 'front squat',
    ids: [
      'barbell_front_squat',
      'hack_squat',
      'leg_press',
      'goblet_squat',
    ],
  },
  {
    match: 'romanian',
    ids: ['barbell_romanian_deadlift', 'dumbbell_romanian_deadlift'],
  },
  {
    match: 'lunge',
    ids: [
      'walking_lunge',
      'bulgarian_split_squat',
      'step_up',
      'reverse_lunge',
    ],
  },
  {
    match: 'squat',
    ids: [
      'barbell_back_squat',
      'barbell_front_squat',
      'goblet_squat',
      'leg_press',
      'hack_squat',
      'bodyweight_squat',
    ],
  },
  {
    match: 'deadlift',
    ids: [
      'conventional_deadlift',
      'sumo_deadlift',
      'trap_bar_deadlift',
      'barbell_romanian_deadlift',
      'dumbbell_romanian_deadlift',
    ],
  },
  {
    match: 'hinge',
    ids: [
      'conventional_deadlift',
      'sumo_deadlift',
      'trap_bar_deadlift',
      'barbell_romanian_deadlift',
      'dumbbell_romanian_deadlift',
      'barbell_hip_thrust',
      'hip_thrust_machine',
      'glute_bridge',
    ],
  },
  {
    match: 'incline',
    ids: ['barbell_incline_bench_press', 'incline_dumbbell_press'],
  },
  {
    match: 'close-grip',
    ids: [
      'close_grip_bench_press',
      'triceps_rope_pushdown',
      'skull_crusher',
    ],
  },
  {
    match: 'bench',
    ids: [
      'barbell_bench_press',
      'dumbbell_bench_press',
      'machine_chest_press',
      'push_up',
    ],
  },
  {
    match: 'horizontal press',
    ids: [
      'barbell_bench_press',
      'dumbbell_bench_press',
      'machine_chest_press',
      'push_up',
    ],
  },
  {
    match: 'chest isolation',
    ids: ['dumbbell_fly', 'cable_crossover', 'pec_deck_machine'],
  },
  {
    match: 'vertical pull',
    ids: ['lat_pulldown', 'pull_up', 'chin_up'],
  },
  {
    match: 'horizontal pull',
    ids: [
      'barbell_bent_over_row',
      'pendlay_row',
      'seated_cable_row',
      'chest_supported_row_machine',
      'dumbbell_one_arm_row',
      'inverted_row',
    ],
  },
  {
    match: 'row',
    ids: [
      'barbell_bent_over_row',
      'pendlay_row',
      'seated_cable_row',
      'chest_supported_row_machine',
      'dumbbell_one_arm_row',
      'inverted_row',
    ],
  },
  {
    match: 'pull',
    ids: [
      'lat_pulldown',
      'pull_up',
      'chin_up',
      'seated_cable_row',
      'chest_supported_row_machine',
      'inverted_row',
    ],
  },
  {
    match: 'overhead press',
    ids: [
      'barbell_overhead_press',
      'seated_dumbbell_shoulder_press',
      'machine_shoulder_press',
      'arnold_press',
    ],
  },
  {
    match: 'shoulder press',
    ids: [
      'barbell_overhead_press',
      'seated_dumbbell_shoulder_press',
      'machine_shoulder_press',
      'arnold_press',
    ],
  },
  {
    match: 'vertical press',
    ids: [
      'barbell_overhead_press',
      'seated_dumbbell_shoulder_press',
      'machine_shoulder_press',
      'arnold_press',
    ],
  },
  {
    match: 'side delt',
    ids: ['dumbbell_lateral_raise', 'cable_lateral_raise'],
  },
  {
    match: 'rear delt',
    ids: [
      'dumbbell_rear_delt_fly',
      'reverse_pec_deck',
      'face_pull',
    ],
  },
  {
    match: 'biceps',
    ids: [
      'barbell_curl',
      'dumbbell_curl',
      'hammer_curl',
      'cable_curl',
      'preacher_curl_machine',
    ],
  },
  {
    match: 'triceps',
    ids: [
      'triceps_rope_pushdown',
      'overhead_cable_extension',
      'skull_crusher',
      'dumbbell_overhead_extension',
      'close_grip_bench_press',
      'bench_dip',
    ],
  },
  {
    match: 'glute',
    ids: [
      'barbell_hip_thrust',
      'hip_thrust_machine',
      'glute_bridge',
      'cable_glute_kickback',
      'hip_abduction_machine',
    ],
  },
  {
    match: 'calv',
    ids: [
      'standing_calf_raise_machine',
      'seated_calf_raise_machine',
      'dumbbell_standing_calf_raise',
    ],
  },
];

const WEEKLY_SET_CAP: Record<ExperienceLevel, number> = {
  beginner: 10,
  intermediate: 16,
  advanced: 18,
};

export const METHOD_RULES: readonly MethodRule[] = [
  {
    method: 'straight',
    minExperience: 'beginner',
    allowedTiers: [1, 2, 3],
    maxPerSession: Number.POSITIVE_INFINITY,
    label: 'Straight sets',
  },
  {
    method: 'top_backoff',
    minExperience: 'intermediate',
    allowedTiers: [1],
    maxPerSession: 1,
    label: 'Top set + back-off',
  },
  {
    method: 'rpt',
    minExperience: 'intermediate',
    allowedTiers: [1, 2],
    maxPerSession: 1,
    label: 'Reverse pyramid',
  },
  {
    method: 'superset',
    minExperience: 'intermediate',
    allowedTiers: [2, 3],
    maxPerSession: 2,
    label: 'Antagonist superset',
  },
  {
    method: 'diamond_pyramid',
    minExperience: 'intermediate',
    allowedTiers: [2],
    maxPerSession: 1,
    label: 'Diamond pyramid',
  },
  {
    method: 'drop_set',
    minExperience: 'intermediate',
    allowedTiers: [3],
    maxPerSession: 1,
    label: 'Drop set',
  },
  {
    method: 'myo_reps',
    minExperience: 'advanced',
    allowedTiers: [3],
    maxPerSession: 1,
    label: 'Myo-reps',
  },
  {
    method: 'giant_set',
    minExperience: 'intermediate',
    allowedTiers: [3],
    maxPerSession: 1,
    label: 'Giant set',
  },
];

export function isMethodAllowed(
  method: TrainingMethod,
  input: MethodGateInput,
): boolean {
  const rule = METHOD_RULES.find((candidate) => candidate.method === method);
  if (!rule) {
    return false;
  }
  if (
    EXPERIENCE_RANK[input.experienceLevel] <
    EXPERIENCE_RANK[rule.minExperience]
  ) {
    return false;
  }
  if (!rule.allowedTiers.includes(input.tier)) {
    return false;
  }
  if (input.safety.bannedMethods.includes(method)) {
    return false;
  }
  if (method === 'top_backoff' || method === 'rpt') {
    // Restricted mode blocks maximal top sets and RPT loading.
    if (input.safety.isRestricted) {
      return false;
    }
  }
  if (method === 'superset') {
    const timeOptimized =
      input.sessionMinutes === 40 ||
      input.goal === 'fat_loss' ||
      input.goal === 'recomp';
    if (!timeOptimized) {
      return false;
    }
  }
  if (method === 'drop_set') {
    if (
      input.safety.hasPcos ||
      input.safety.hasHypothyroidism ||
      input.safety.isRestricted ||
      !input.isPriorityMuscle
    ) {
      return false;
    }
  }
  if (method === 'myo_reps') {
    if (
      input.safety.hasPcos ||
      input.safety.hasHypothyroidism ||
      input.safety.isRestricted
    ) {
      return false;
    }
  }
  if (method === 'giant_set') {
    if (input.goal !== 'fat_loss' || input.sessionMinutes !== 40) {
      return false;
    }
    if (input.safety.mode !== 'standard') {
      return false;
    }
  }
  return true;
}

export function getAllowedMethods(
  input: MethodGateInput,
): readonly TrainingMethod[] {
  return METHOD_RULES.filter((rule) =>
    isMethodAllowed(rule.method, input),
  ).map((rule) => rule.method);
}

interface ExerciseSlot {
  label: string;
  muscles: readonly MuscleGroup[];
  fallbackMuscles: readonly MuscleGroup[];
  tiers: readonly TrainingTier[];
  role: 'primary' | 'secondary' | 'isolation' | 'conditioning';
}

interface DayTemplate {
  title: string;
  slots: readonly ExerciseSlot[];
  maxExercises?: number;
  kind?: 'standard' | 'conditioning' | 'weak_point';
}

interface SplitTemplate {
  name: string;
  days: readonly DayTemplate[];
}

function slot(
  label: string,
  muscles: readonly MuscleGroup[],
  tiers: readonly TrainingTier[],
  role: ExerciseSlot['role'],
  fallbackMuscles: readonly MuscleGroup[] = [],
): ExerciseSlot {
  return { label, muscles, fallbackMuscles, tiers, role };
}

const fullBodyA: DayTemplate = {
  title: 'Full Body A (Squat Focus)',
  slots: [
    slot('Squat pattern', ['quads'], [1, 2], 'primary', ['glutes', 'hamstrings']),
    slot('Horizontal press', ['chest'], [1, 2], 'primary', ['front_delts', 'triceps']),
    slot('Horizontal pull', ['upper_back', 'lats'], [2], 'secondary', ['rear_delts', 'biceps']),
    slot('Hinge pattern', ['hamstrings', 'glutes'], [1, 2], 'primary', ['quads']),
    slot('Shoulder / arm accessory', ['side_delts', 'biceps', 'triceps'], [3], 'isolation', ['rear_delts', 'forearms']),
    slot('Core', ['core'], [3], 'isolation', ['calves']),
  ],
};

const fullBodyB: DayTemplate = {
  title: 'Full Body B (Hinge Focus)',
  slots: [
    slot('Hinge pattern', ['hamstrings', 'glutes'], [1, 2], 'primary', ['quads']),
    slot('Vertical press', ['front_delts'], [1, 2], 'primary', ['chest', 'triceps']),
    slot('Vertical pull', ['lats'], [2], 'secondary', ['upper_back', 'biceps']),
    slot('Squat / lunge', ['quads'], [2], 'secondary', ['glutes', 'hamstrings']),
    slot('Arms', ['biceps', 'triceps'], [3], 'isolation', ['forearms']),
    slot('Calves / core', ['calves', 'core'], [3], 'isolation', ['forearms']),
  ],
};

const fullBodyC: DayTemplate = {
  title: 'Full Body C (Press Focus)',
  slots: [
    slot('Squat variation', ['quads'], [1, 2], 'primary', ['glutes']),
    slot('Incline / horizontal press', ['chest'], [1, 2], 'primary', ['front_delts', 'triceps']),
    slot('Row / pull', ['upper_back', 'lats'], [2], 'secondary', ['rear_delts', 'biceps']),
    slot('Hip thrust / hinge', ['glutes', 'hamstrings'], [2], 'secondary', ['quads']),
    slot('Side / rear delts', ['side_delts', 'rear_delts'], [3], 'isolation', ['front_delts', 'traps']),
    slot('Core / calves', ['core', 'calves'], [3], 'isolation', ['forearms']),
  ],
};

const upperStrength: DayTemplate = {
  title: 'Upper Body A (Strength Focus)',
  slots: [
    slot('Horizontal press', ['chest'], [1, 2], 'primary', ['front_delts', 'triceps']),
    slot('Horizontal pull', ['upper_back'], [2], 'secondary', ['lats', 'biceps']),
    slot('Vertical press', ['front_delts'], [1, 2], 'primary', ['chest', 'triceps']),
    slot('Vertical pull', ['lats'], [2], 'secondary', ['upper_back', 'biceps']),
    slot('Triceps', ['triceps'], [3], 'isolation', ['chest']),
    slot('Biceps', ['biceps'], [3], 'isolation', ['forearms']),
  ],
};

const upperHypertrophy: DayTemplate = {
  title: 'Upper Body B (Hypertrophy Focus)',
  slots: [
    slot('Incline press', ['chest'], [1, 2, 3], 'secondary', ['front_delts', 'triceps']),
    slot('Vertical pull', ['lats'], [2, 3], 'secondary', ['upper_back', 'biceps']),
    slot('Chest isolation', ['chest'], [3], 'isolation', ['front_delts']),
    slot('Rear delt', ['rear_delts'], [3], 'isolation', ['side_delts']),
    slot('Biceps', ['biceps'], [3], 'isolation', ['forearms']),
    slot('Triceps', ['triceps'], [3], 'isolation', ['chest']),
  ],
};

const lowerSquat: DayTemplate = {
  title: 'Lower Body A (Squat Focus)',
  slots: [
    slot('Squat pattern', ['quads'], [1, 2], 'primary', ['glutes', 'hamstrings']),
    slot('Hinge', ['hamstrings'], [2], 'secondary', ['glutes']),
    slot('Glute', ['glutes'], [2, 3], 'secondary', ['hamstrings']),
    slot('Quad isolation', ['quads'], [3], 'isolation', ['glutes']),
    slot('Hamstring isolation', ['hamstrings'], [3], 'isolation', ['glutes']),
    slot('Calves / core', ['calves', 'core'], [3], 'isolation', ['forearms']),
  ],
};

const lowerHinge: DayTemplate = {
  title: 'Lower Body B (Hinge Focus)',
  slots: [
    slot('Hinge pattern', ['hamstrings', 'glutes'], [1, 2], 'primary', ['quads']),
    slot('Squat / lunge', ['quads'], [2], 'secondary', ['glutes', 'hamstrings']),
    slot('Glute', ['glutes'], [2, 3], 'secondary', ['hamstrings']),
    slot('Hamstring isolation', ['hamstrings'], [3], 'isolation', ['glutes']),
    slot('Calves', ['calves'], [3], 'isolation', ['core']),
    slot('Core', ['core'], [3], 'isolation', ['forearms']),
  ],
};

const pushA: DayTemplate = {
  title: 'Push Day A (Chest Focus)',
  slots: [
    slot('Horizontal press', ['chest'], [1, 2], 'primary', ['front_delts', 'triceps']),
    slot('Incline press', ['chest'], [2, 3], 'secondary', ['front_delts']),
    slot('Shoulder press', ['front_delts'], [1, 2], 'primary', ['chest', 'triceps']),
    slot('Side delt', ['side_delts'], [3], 'isolation', ['rear_delts']),
    slot('Triceps', ['triceps'], [3], 'isolation', ['chest']),
    slot('Chest / triceps accessory', ['chest', 'triceps'], [3], 'isolation', ['front_delts']),
  ],
};

const pullA: DayTemplate = {
  title: 'Pull Day A (Width Focus)',
  slots: [
    slot('Vertical pull', ['lats'], [2], 'primary', ['upper_back', 'biceps']),
    slot('Horizontal row', ['upper_back'], [2], 'secondary', ['lats', 'biceps']),
    slot('Rear delt', ['rear_delts'], [3], 'isolation', ['traps']),
    slot('Biceps', ['biceps'], [3], 'isolation', ['forearms']),
    slot('Traps / forearms', ['traps', 'forearms'], [2, 3], 'isolation', ['rear_delts']),
    slot('Core', ['core'], [3], 'isolation', ['calves']),
  ],
};

const legsA: DayTemplate = {
  title: 'Legs Day A (Squat Focus)',
  slots: [
    slot('Squat pattern', ['quads'], [1, 2], 'primary', ['glutes', 'hamstrings']),
    slot('Hinge', ['hamstrings', 'glutes'], [2], 'secondary', ['quads']),
    slot('Lunge / split squat', ['quads', 'glutes'], [2], 'secondary', ['hamstrings']),
    slot('Leg curl / extension', ['hamstrings', 'quads'], [3], 'isolation', ['glutes']),
    slot('Calves', ['calves'], [3], 'isolation', ['core']),
    slot('Core', ['core'], [3], 'isolation', ['calves']),
  ],
};

const pushB: DayTemplate = {
  title: 'Push Day B (Shoulder Focus)',
  slots: [
    slot('Incline press', ['chest'], [1, 2, 3], 'primary', ['front_delts', 'triceps']),
    slot('Shoulder press', ['front_delts'], [1, 2], 'secondary', ['chest', 'triceps']),
    slot('Chest isolation', ['chest'], [3], 'isolation', ['front_delts']),
    slot('Side delt', ['side_delts'], [3], 'isolation', ['rear_delts']),
    slot('Triceps', ['triceps'], [3], 'isolation', ['chest']),
    slot('Triceps / chest accessory', ['triceps', 'chest'], [3], 'isolation', ['front_delts']),
  ],
};

const pullB: DayTemplate = {
  title: 'Pull Day B (Thickness Focus)',
  slots: [
    slot('Horizontal row', ['upper_back'], [2], 'primary', ['lats', 'biceps']),
    slot('Vertical pull', ['lats'], [2, 3], 'secondary', ['upper_back', 'biceps']),
    slot('Rear delt', ['rear_delts'], [3], 'isolation', ['traps']),
    slot('Biceps', ['biceps'], [3], 'isolation', ['forearms']),
    slot('Forearms / traps', ['forearms', 'traps'], [3], 'isolation', ['rear_delts']),
    slot('Core', ['core'], [3], 'isolation', ['calves']),
  ],
};

const legsB: DayTemplate = {
  title: 'Legs Day B (Hinge Focus)',
  slots: [
    slot('Hinge pattern', ['hamstrings', 'glutes'], [1, 2], 'primary', ['quads']),
    slot('Squat / lunge', ['quads'], [2], 'secondary', ['glutes', 'hamstrings']),
    slot('Glute', ['glutes'], [2, 3], 'secondary', ['hamstrings']),
    slot('Hamstring isolation', ['hamstrings'], [3], 'isolation', ['glutes']),
    slot('Calves', ['calves'], [3], 'isolation', ['core']),
    slot('Core', ['core'], [3], 'isolation', ['calves']),
  ],
};

const conditioningDay: DayTemplate = {
  title: 'Light Conditioning & Core',
  maxExercises: 4,
  kind: 'conditioning',
  slots: [
    slot('Core', ['core'], [2, 3], 'conditioning', ['calves']),
    slot('Calves', ['calves'], [3], 'conditioning', ['core']),
    slot('Forearms / traps', ['forearms', 'traps'], [3], 'conditioning', ['core']),
    slot('Bodyweight legs / arms', ['quads', 'glutes', 'chest'], [2, 3], 'conditioning', ['core']),
  ],
};

const sbdFullA: DayTemplate = {
  title: 'SBD Full Body A (Squat + Bench)',
  slots: [
    slot('Squat', ['quads'], [1, 2], 'primary', ['glutes']),
    slot('Bench', ['chest'], [1, 2], 'primary', ['front_delts', 'triceps']),
    slot('Row', ['upper_back', 'lats'], [2], 'secondary', ['rear_delts']),
    slot('Core', ['core'], [3], 'isolation', ['calves']),
    slot('Shoulder / triceps accessory', ['side_delts', 'triceps'], [3], 'isolation', ['rear_delts']),
    slot('Biceps / calves', ['biceps', 'calves'], [3], 'isolation', ['forearms']),
  ],
};

const sbdFullB: DayTemplate = {
  title: 'SBD Full Body B (Bench + Deadlift)',
  slots: [
    slot('Bench', ['chest'], [1, 2], 'primary', ['front_delts', 'triceps']),
    slot('Deadlift', ['hamstrings', 'glutes'], [1, 2], 'primary', ['quads']),
    slot('Vertical press', ['front_delts'], [1, 2], 'secondary', ['chest', 'triceps']),
    slot('Pull', ['lats', 'upper_back'], [2], 'secondary', ['biceps']),
    slot('Triceps', ['triceps'], [3], 'isolation', ['chest']),
    slot('Core', ['core'], [3], 'isolation', ['calves']),
  ],
};

const sbdFullC: DayTemplate = {
  title: 'SBD Full Body C (Squat + Bench)',
  slots: [
    slot('Squat variation', ['quads'], [1, 2], 'primary', ['glutes']),
    slot('Bench', ['chest'], [1, 2], 'primary', ['front_delts', 'triceps']),
    slot('Row / pull', ['upper_back', 'lats'], [2], 'secondary', ['biceps']),
    slot('Side delt', ['side_delts'], [3], 'isolation', ['rear_delts']),
    slot('Biceps', ['biceps'], [3], 'isolation', ['forearms']),
    slot('Calves / core', ['calves', 'core'], [3], 'isolation', ['forearms']),
  ],
};

const sbdUpperPrimary: DayTemplate = {
  title: 'SBD Upper Primary (Bench Focus)',
  slots: [
    slot('Bench', ['chest'], [1, 2], 'primary', ['front_delts', 'triceps']),
    slot('Overhead press', ['front_delts'], [1, 2], 'primary', ['chest', 'triceps']),
    slot('Row', ['upper_back'], [2], 'secondary', ['lats', 'biceps']),
    slot('Vertical pull', ['lats'], [2], 'secondary', ['upper_back', 'biceps']),
    slot('Triceps', ['triceps'], [3], 'isolation', ['chest']),
    slot('Biceps', ['biceps'], [3], 'isolation', ['forearms']),
  ],
};

const sbdLowerPrimary: DayTemplate = {
  title: 'SBD Lower Primary (Squat + Deadlift)',
  slots: [
    slot('Squat', ['quads'], [1, 2], 'primary', ['glutes']),
    slot('Deadlift', ['hamstrings', 'glutes'], [1, 2], 'primary', ['quads']),
    slot('Romanian deadlift', ['hamstrings'], [2], 'secondary', ['glutes']),
    slot('Core', ['core'], [3], 'isolation', ['calves']),
    slot('Calves', ['calves'], [3], 'isolation', ['core']),
    slot('Quad / ham accessory', ['quads', 'hamstrings'], [3], 'isolation', ['glutes']),
  ],
};

const sbdUpperSecondary: DayTemplate = {
  title: 'SBD Upper Secondary (Volume Bench)',
  slots: [
    slot('Incline bench', ['chest'], [1, 2], 'primary', ['front_delts', 'triceps']),
    slot('Close-grip / bench', ['triceps', 'chest'], [2], 'secondary', ['front_delts']),
    slot('Pull', ['lats', 'upper_back'], [2], 'secondary', ['biceps']),
    slot('Rear delt', ['rear_delts'], [3], 'isolation', ['traps']),
    slot('Biceps', ['biceps'], [3], 'isolation', ['forearms']),
    slot('Core', ['core'], [3], 'isolation', ['calves']),
  ],
};

const sbdLowerSecondary: DayTemplate = {
  title: 'SBD Lower Secondary (Volume Squat)',
  slots: [
    slot('Front squat', ['quads'], [1, 2], 'primary', ['glutes']),
    slot('Trap-bar deadlift', ['hamstrings', 'glutes'], [1, 2], 'secondary', ['quads']),
    slot('Lunge', ['quads', 'glutes'], [2], 'secondary', ['hamstrings']),
    slot('Hamstring isolation', ['hamstrings'], [3], 'isolation', ['glutes']),
    slot('Calves', ['calves'], [3], 'isolation', ['core']),
    slot('Core', ['core'], [3], 'isolation', ['calves']),
  ],
};

const sbdHigh1: DayTemplate = {
  title: 'High-Frequency SBD 1 (Squat Focus)',
  maxExercises: 4,
  slots: [
    slot('Squat', ['quads'], [1, 2], 'primary', ['glutes']),
    slot('Bench', ['chest'], [2], 'secondary', ['front_delts', 'triceps']),
    slot('Row', ['upper_back'], [2], 'secondary', ['lats']),
    slot('Core', ['core'], [3], 'isolation', ['calves']),
  ],
};

const sbdHigh2: DayTemplate = {
  title: 'High-Frequency SBD 2 (Bench Focus)',
  maxExercises: 4,
  slots: [
    slot('Bench', ['chest'], [1, 2], 'primary', ['front_delts', 'triceps']),
    slot('Overhead press', ['front_delts'], [2], 'secondary', ['chest', 'triceps']),
    slot('Pull', ['lats'], [2], 'secondary', ['upper_back', 'biceps']),
    slot('Triceps', ['triceps'], [3], 'isolation', ['chest']),
  ],
};

const sbdHigh3: DayTemplate = {
  title: 'High-Frequency SBD 3 (Deadlift Focus)',
  maxExercises: 4,
  slots: [
    slot('Deadlift', ['hamstrings', 'glutes'], [1, 2], 'primary', ['quads']),
    slot('Squat variation', ['quads'], [2], 'secondary', ['glutes']),
    slot('Row', ['upper_back'], [2], 'secondary', ['lats']),
    slot('Core', ['core'], [3], 'isolation', ['calves']),
  ],
};

const sbdHigh4: DayTemplate = {
  title: 'High-Frequency SBD 4 (Squat Accessory)',
  maxExercises: 4,
  slots: [
    slot('Front squat', ['quads'], [2], 'secondary', ['glutes']),
    slot('Lunge', ['quads', 'glutes'], [2], 'secondary', ['hamstrings']),
    slot('Hamstring isolation', ['hamstrings'], [3], 'isolation', ['glutes']),
    slot('Calves', ['calves'], [3], 'isolation', ['core']),
  ],
};

const sbdHigh5: DayTemplate = {
  title: 'High-Frequency SBD 5 (Bench Accessory)',
  maxExercises: 4,
  slots: [
    slot('Incline bench', ['chest'], [2, 3], 'secondary', ['front_delts', 'triceps']),
    slot('Chest isolation', ['chest'], [3], 'isolation', ['front_delts']),
    slot('Side delt', ['side_delts'], [3], 'isolation', ['rear_delts']),
    slot('Triceps', ['triceps'], [3], 'isolation', ['chest']),
  ],
};

const sbdHigh6: DayTemplate = {
  title: 'High-Frequency SBD 6 (Deadlift Accessory)',
  maxExercises: 4,
  slots: [
    slot('Romanian deadlift', ['hamstrings'], [2], 'secondary', ['glutes']),
    slot('Glute', ['glutes'], [2, 3], 'secondary', ['hamstrings']),
    slot('Hamstring isolation', ['hamstrings'], [3], 'isolation', ['glutes']),
    slot('Upper back', ['upper_back'], [3], 'isolation', ['rear_delts']),
  ],
};

function buildWeakPointDay(
  input: SplitEngineInput,
  maxExercises: number,
): DayTemplate {
  const slots: ExerciseSlot[] = [];
  for (const priority of input.priorityMuscles ?? []) {
    switch (priority) {
      case 'upper_chest':
        slots.push(slot('Priority upper chest', ['chest'], [2, 3], 'isolation', ['front_delts', 'triceps']));
        break;
      case 'back_width':
        slots.push(slot('Priority back width', ['lats'], [2, 3], 'isolation', ['upper_back', 'biceps']));
        break;
      case 'glutes':
        slots.push(slot('Priority glutes', ['glutes'], [2, 3], 'isolation', ['hamstrings']));
        break;
      case 'arms':
        slots.push(slot('Priority biceps', ['biceps'], [3], 'isolation', ['forearms']));
        slots.push(slot('Priority triceps', ['triceps'], [3], 'isolation', ['chest']));
        break;
      case 'shoulders':
        slots.push(slot('Priority side delts', ['side_delts'], [3], 'isolation', ['rear_delts']));
        slots.push(slot('Priority rear delts', ['rear_delts'], [3], 'isolation', ['traps']));
        break;
      case 'quads':
        slots.push(slot('Priority quads', ['quads'], [2, 3], 'isolation', ['glutes']));
        break;
    }
  }

  const fillers: readonly ExerciseSlot[] = [
    slot('Core', ['core'], [3], 'isolation', ['calves']),
    slot('Calves', ['calves'], [3], 'isolation', ['core']),
    slot('Side delts', ['side_delts'], [3], 'isolation', ['rear_delts']),
    slot('Rear delts', ['rear_delts'], [3], 'isolation', ['traps']),
    slot('Biceps', ['biceps'], [3], 'isolation', ['forearms']),
    slot('Triceps', ['triceps'], [3], 'isolation', ['chest']),
  ];

  for (const filler of fillers) {
    if (slots.length >= maxExercises) {
      break;
    }
    slots.push(filler);
  }

  return {
    title: 'Weak-Point & Accessory Day',
    slots: slots.slice(0, maxExercises),
    maxExercises,
    kind: 'weak_point',
  };
}

function isSbdGoal(input: SplitEngineInput): boolean {
  return (
    input.goal === 'powerlifting_sbd' ||
    (input.experienceLevel === 'advanced' &&
      input.goal === 'general_strength')
  );
}

function capDays(
  days: readonly DayTemplate[],
  cap: number,
): readonly DayTemplate[] {
  return days.map((day) => ({
    ...day,
    maxExercises: Math.min(day.maxExercises ?? 6, cap),
  }));
}

function getSplitTemplate(input: SplitEngineInput): SplitTemplate {
  if (input.experienceLevel === 'beginner') {
    switch (input.daysPerWeek) {
      case 3:
        return {
          name: 'Full Body A/B/C',
          days: [fullBodyA, fullBodyB, fullBodyC],
        };
      case 4:
        return {
          name: 'Upper / Lower ×2',
          days: [upperStrength, lowerSquat, upperHypertrophy, lowerHinge],
        };
      case 5:
        return {
          name: 'Upper / Lower / Full Body + Weak-Point',
          days: [
            upperStrength,
            lowerSquat,
            fullBodyA,
            buildWeakPointDay(input, 4),
            conditioningDay,
          ],
        };
      case 6:
        return {
          name: 'Low-Volume Push / Pull / Legs ×2',
          days: capDays([pushA, pullA, legsA, pushB, pullB, legsB], 4),
        };
    }
  }

  if (isSbdGoal(input)) {
    switch (input.daysPerWeek) {
      case 3:
        return {
          name: 'SBD Full Body',
          days: [sbdFullA, sbdFullB, sbdFullC],
        };
      case 4:
        return {
          name: 'SBD Upper / Lower',
          days: [
            sbdUpperPrimary,
            sbdLowerPrimary,
            sbdUpperSecondary,
            sbdLowerSecondary,
          ],
        };
      case 5:
        return {
          name: '4-Day SBD Core + Weak-Point',
          days: [
            sbdUpperPrimary,
            sbdLowerPrimary,
            sbdUpperSecondary,
            sbdLowerSecondary,
            buildWeakPointDay(input, 5),
          ],
        };
      case 6:
        return {
          name: 'High-Frequency SBD + Accessories',
          days: [sbdHigh1, sbdHigh2, sbdHigh3, sbdHigh4, sbdHigh5, sbdHigh6],
        };
    }
  }

  switch (input.daysPerWeek) {
    case 3:
      return {
        name: 'Full Body A/B/C',
        days: [fullBodyA, fullBodyB, fullBodyC],
      };
    case 4:
      return {
        name: 'Upper / Lower ×2',
        days: [upperStrength, lowerSquat, upperHypertrophy, lowerHinge],
      };
    case 5:
      return {
        name: 'Upper / Lower / Push / Pull / Legs (ULPPL)',
        days: [upperStrength, lowerSquat, pushA, pullA, legsA],
      };
    case 6:
      return {
        name: 'Push / Pull / Legs ×2',
        days: capDays([pushA, pullA, legsA, pushB, pullB, legsB], 5),
      };
  }
}

const EXERCISE_BY_ID = new Map(
  EXERCISES.map((exercise) => [exercise.id, exercise]),
);
const CATALOG_INDEX = new Map(
  EXERCISES.map((exercise, index) => [exercise.id, index]),
);

const GOAL_LABELS: Record<Goal, string> = {
  fat_loss: 'Fat Loss',
  hypertrophy: 'Hypertrophy',
  recomp: 'Recomposition',
  powerlifting_sbd: 'Powerlifting SBD',
  general_strength: 'General Strength',
};

interface SelectionContext {
  input: SplitEngineInput;
  safety: SafetyGateResult;
  equipment: ReadonlySet<EquipmentType>;
  priorityMuscles: ReadonlySet<MuscleGroup>;
  preferredIds: ReadonlySet<string>;
  useCounts: Map<string, number>;
}

function createSelectionContext(
  input: SplitEngineInput,
  safety: SafetyGateResult,
): SelectionContext {
  const priorityMuscles = new Set<MuscleGroup>();
  const preferredIds = new Set<string>();

  for (const priority of input.priorityMuscles ?? []) {
    for (const muscle of PRIORITY_TARGETS[priority]) {
      priorityMuscles.add(muscle);
    }
    for (const id of PRIORITY_PREFERRED_IDS[priority]) {
      preferredIds.add(id);
    }
  }

  return {
    input,
    safety,
    equipment: new Set(EQUIPMENT_ACCESS[input.equipment]),
    priorityMuscles,
    preferredIds,
    useCounts: new Map(),
  };
}

function isSafe(
  exercise: ExerciseSeed,
  safety: SafetyGateResult,
): boolean {
  return exercise.contraindicatedInjuries.every(
    (flag) => !safety.activeInjuryFlags.includes(flag),
  );
}

function scoreExercise(
  exercise: ExerciseSeed,
  slotSpec: ExerciseSlot,
  context: SelectionContext,
): number {
  let score = 0;

  if (slotSpec.muscles.includes(exercise.primaryMuscle)) {
    score += 100;
  }
  if (slotSpec.fallbackMuscles.includes(exercise.primaryMuscle)) {
    score += 40;
  }
  if (context.priorityMuscles.has(exercise.primaryMuscle)) {
    score += 60;
  }
  if (context.preferredIds.has(exercise.id)) {
    score += 50;
  }
  if (slotSpec.tiers.includes(exercise.tier)) {
    score += 30;
  }

  const label = slotSpec.label.toLowerCase();
  for (const preference of SLOT_PATTERN_PREFERENCES) {
    if (label.includes(preference.match)) {
      if (preference.ids.includes(exercise.id)) {
        score += 120;
      }
      break;
    }
  }

  if (slotSpec.role === 'primary') {
    score += (4 - exercise.tier) * 5;
  } else if (slotSpec.role === 'isolation') {
    score += exercise.tier * 5;
  } else if (slotSpec.role === 'conditioning') {
    score += exercise.tier * 2;
  }

  score -= (context.useCounts.get(exercise.id) ?? 0) * 5;
  return score;
}

function selectExercise(
  slotSpec: ExerciseSlot,
  context: SelectionContext,
  usedIds: ReadonlySet<string>,
  dayFocus: ReadonlySet<MuscleGroup>,
): ExerciseSeed | null {
  const attempts: readonly {
    muscles: ReadonlySet<MuscleGroup> | null;
    tiers: ReadonlySet<TrainingTier> | null;
  }[] = [
    { muscles: new Set(slotSpec.muscles), tiers: new Set(slotSpec.tiers) },
    { muscles: new Set(slotSpec.muscles), tiers: null },
    {
      muscles: new Set([...slotSpec.muscles, ...slotSpec.fallbackMuscles]),
      tiers: null,
    },
    { muscles: dayFocus, tiers: null },
    { muscles: null, tiers: null },
  ];

  for (const attempt of attempts) {
    const candidates = EXERCISES.filter(
      (exercise) =>
        exercise.equipment.some((equipment) =>
          context.equipment.has(equipment),
        ) &&
        isSafe(exercise, context.safety) &&
        !usedIds.has(exercise.id) &&
        (attempt.muscles === null ||
          attempt.muscles.has(exercise.primaryMuscle)) &&
        (attempt.tiers === null || attempt.tiers.has(exercise.tier)),
    );

    if (candidates.length === 0) {
      continue;
    }

    const ranked = candidates
      .map((exercise) => ({
        exercise,
        score: scoreExercise(exercise, slotSpec, context),
      }))
      .sort((left, right) => {
        if (right.score !== left.score) {
          return right.score - left.score;
        }
        return (
          (CATALOG_INDEX.get(left.exercise.id) ?? 0) -
          (CATALOG_INDEX.get(right.exercise.id) ?? 0)
        );
      });

    return ranked[0]?.exercise ?? null;
  }

  return null;
}

function baseSets(
  tier: TrainingTier,
  input: SplitEngineInput,
  kind: DayTemplate['kind'],
): number {
  if (kind === 'conditioning') {
    return 2;
  }
  if (input.experienceLevel === 'beginner') {
    return tier === 3 ? 2 : 3;
  }
  if (input.experienceLevel === 'intermediate') {
    return 3;
  }
  return tier === 1 ? 4 : 3;
}

function getRepRange(
  tier: TrainingTier,
  input: SplitEngineInput,
  kind: DayTemplate['kind'],
): string {
  if (kind === 'conditioning') {
    return '12-15';
  }
  if (kind === 'weak_point') {
    return tier === 3 ? '12-15' : '8-12';
  }

  switch (input.goal) {
    case 'powerlifting_sbd':
      return tier === 1 ? '3-5' : tier === 2 ? '5-8' : '8-12';
    case 'general_strength':
      return tier === 1 ? '5-8' : tier === 2 ? '6-10' : '10-15';
    case 'hypertrophy':
      return tier === 1 ? '5-8' : tier === 2 ? '8-12' : '10-15';
    case 'fat_loss':
    case 'recomp':
      return tier === 1 ? '6-10' : tier === 2 ? '8-12' : '12-15';
  }
}

function getBaseRpe(
  input: SplitEngineInput,
  kind: DayTemplate['kind'],
): number {
  if (kind === 'conditioning') {
    return 6.5;
  }
  return input.experienceLevel === 'beginner' ? 7 : 8;
}

function getRestSeconds(
  tier: TrainingTier,
  input: SplitEngineInput,
  kind: DayTemplate['kind'],
): number {
  if (kind === 'conditioning') {
    return 45;
  }
  if (kind === 'weak_point') {
    return tier === 3 ? 60 : 90;
  }
  if (tier === 1) {
    return input.goal === 'powerlifting_sbd' ||
      input.goal === 'general_strength'
      ? 180
      : 150;
  }
  if (tier === 2) {
    return 120;
  }
  return 75;
}

function createWorkoutExercise(
  exercise: ExerciseSeed,
  order: number,
  template: DayTemplate,
  context: SelectionContext,
): WorkoutExercise {
  const baseRpe = getBaseRpe(context.input, template.kind);
  const targetRpe =
    context.safety.rpeCap === null
      ? baseRpe
      : Math.min(baseRpe, context.safety.rpeCap);

  return {
    order,
    exerciseId: exercise.id,
    name: exercise.name,
    tier: exercise.tier,
    method: 'straight',
    supersetGroup: null,
    sets: baseSets(exercise.tier, context.input, template.kind),
    repRange: getRepRange(exercise.tier, context.input, template.kind),
    targetRpe,
    restSeconds: getRestSeconds(exercise.tier, context.input, template.kind),
    progressionHint:
      'Add 1.25-2.5 kg when all sets hit the top of the range at RPE ≤ 8.5.',
    shortCue: exercise.shortCue,
  };
}

function methodGateInput(
  tier: TrainingTier,
  context: SelectionContext,
  isPriorityMuscle = false,
): MethodGateInput {
  return {
    experienceLevel: context.input.experienceLevel,
    goal: context.input.goal,
    sessionMinutes: context.input.sessionMinutes,
    tier,
    safety: context.safety,
    isPriorityMuscle,
  };
}

function primaryMuscleOf(exercise: WorkoutExercise): MuscleGroup {
  return EXERCISE_BY_ID.get(exercise.exerciseId)?.primaryMuscle ?? 'core';
}

const FINISHER_MUSCLES: ReadonlySet<MuscleGroup> = new Set<MuscleGroup>([
  'chest',
  'lats',
  'upper_back',
  'front_delts',
  'side_delts',
  'rear_delts',
  'biceps',
  'triceps',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
]);

/** Drop sets and myo-reps only make sense on tier-3 isolation work. */
function isFinisherEligible(exercise: WorkoutExercise): boolean {
  return (
    exercise.tier === 3 &&
    FINISHER_MUSCLES.has(primaryMuscleOf(exercise))
  );
}

function findSupersetPair(
  exercises: readonly WorkoutExercise[],
): readonly [WorkoutExercise, WorkoutExercise] | null {
  for (let left = 0; left < exercises.length; left += 1) {
    for (let right = left + 1; right < exercises.length; right += 1) {
      const first = exercises[left];
      const second = exercises[right];
      if (
        first === undefined ||
        second === undefined ||
        first.method !== 'straight' ||
        second.method !== 'straight' ||
        first.tier === 1 ||
        second.tier === 1
      ) {
        continue;
      }
      const antagonists = ANTAGONISTS[primaryMuscleOf(first)] ?? [];
      if (antagonists.includes(primaryMuscleOf(second))) {
        return [first, second];
      }
    }
  }
  return null;
}

function assignMethods(
  exercises: readonly WorkoutExercise[],
  context: SelectionContext,
): void {
  const wantsTopBackoff =
    context.input.goal === 'hypertrophy' ||
    context.input.goal === 'powerlifting_sbd' ||
    context.input.goal === 'general_strength';

  if (wantsTopBackoff) {
    const top = exercises.find(
      (exercise) =>
        exercise.tier === 1 &&
        exercise.method === 'straight' &&
        isMethodAllowed('top_backoff', methodGateInput(1, context)),
    );
    if (top) {
      top.method = 'top_backoff';
    }
  }

  if (isSbdGoal(context.input)) {
    const rpt = exercises.find(
      (exercise) =>
        exercise.tier <= 2 &&
        exercise.method === 'straight' &&
        isMethodAllowed(
          'rpt',
          methodGateInput(exercise.tier, context),
        ),
    );
    if (rpt) {
      rpt.method = 'rpt';
    }
  }

  if (isMethodAllowed('superset', methodGateInput(2, context))) {
    const pair = findSupersetPair(exercises);
    if (pair) {
      const [first, second] = pair;
      first.method = 'superset';
      second.method = 'superset';
      first.supersetGroup = 'SS1';
      second.supersetGroup = 'SS1';
    }
  }

  let finisherAssigned = false;

  if (isMethodAllowed('drop_set', methodGateInput(3, context, true))) {
    const drop = [...exercises]
      .reverse()
      .find(
        (exercise) =>
          isFinisherEligible(exercise) &&
          exercise.method === 'straight' &&
          context.priorityMuscles.has(primaryMuscleOf(exercise)),
      );
    if (drop) {
      drop.method = 'drop_set';
      finisherAssigned = true;
    }
  }

  if (
    !finisherAssigned &&
    isMethodAllowed('myo_reps', methodGateInput(3, context))
  ) {
    const myo = exercises.find(
      (exercise) =>
        isFinisherEligible(exercise) && exercise.method === 'straight',
    );
    if (myo) {
      myo.method = 'myo_reps';
      finisherAssigned = true;
    }
  }

  if (
    !finisherAssigned &&
    context.input.goal === 'hypertrophy' &&
    isMethodAllowed('diamond_pyramid', methodGateInput(2, context))
  ) {
    const diamond = exercises.find(
      (exercise) =>
        exercise.tier === 2 && exercise.method === 'straight',
    );
    if (diamond) {
      diamond.method = 'diamond_pyramid';
    }
  }
}

function getProgressionHint(
  method: TrainingMethod,
  template: DayTemplate,
  input: SplitEngineInput,
): string {
  switch (method) {
    case 'top_backoff':
      return 'Top set 1x5 @ RPE 8, then 2-3 back-off sets at -15% weight.';
    case 'rpt':
      return 'Heaviest set first, then drop 10% and add 2 reps per set.';
    case 'superset':
      return 'Alternate with the paired antagonist; rest 60-90 seconds between rounds.';
    case 'drop_set':
      return 'Last set: drop 20-30% and rep out with controlled form.';
    case 'myo_reps':
      return 'Activation set to RPE 9, then mini-sets of 3-5 reps with short rests.';
    case 'diamond_pyramid':
      return 'Work up to a top set, then reverse the pyramid with higher reps.';
    case 'giant_set':
      return 'Move through the block with minimal rest and strict form.';
    case 'straight':
      break;
  }

  if (template.kind === 'conditioning') {
    return 'Keep the pace steady and stop 1-2 reps short of failure.';
  }
  if (input.experienceLevel === 'beginner') {
    return 'Add weight only when every rep is clean at the target RPE.';
  }
  return 'Add 1.25-2.5 kg when all sets hit the top of the range at RPE ≤ 8.5.';
}

function buildDay(
  template: DayTemplate,
  dayIndex: number,
  context: SelectionContext,
): WorkoutDay {
  const requested = Math.min(
    SESSION_EXERCISES[context.input.sessionMinutes],
    template.maxExercises ?? 6,
    template.slots.length,
  );
  const exerciseCount = Math.max(4, requested);
  const usedIds = new Set<string>();
  const dayFocus = new Set<MuscleGroup>();

  for (const slotSpec of template.slots) {
    for (const muscle of slotSpec.muscles) {
      dayFocus.add(muscle);
    }
    for (const muscle of slotSpec.fallbackMuscles) {
      dayFocus.add(muscle);
    }
  }

  const selected: ExerciseSeed[] = [];

  for (const slotSpec of template.slots) {
    if (selected.length >= exerciseCount) {
      break;
    }
    const exercise = selectExercise(slotSpec, context, usedIds, dayFocus);
    if (exercise) {
      selected.push(exercise);
      usedIds.add(exercise.id);
      context.useCounts.set(
        exercise.id,
        (context.useCounts.get(exercise.id) ?? 0) + 1,
      );
    }
  }

  while (selected.length < exerciseCount) {
    const filler = slot(
      'Accessory',
      [...dayFocus],
      [2, 3],
      'isolation',
      ['core', 'calves'],
    );
    const exercise =
      selectExercise(filler, context, usedIds, dayFocus) ??
      selectExercise(
        slot('Accessory', [], [1, 2, 3], 'isolation'),
        context,
        usedIds,
        new Set(MUSCLE_GROUPS),
      );
    if (!exercise) {
      break;
    }
    selected.push(exercise);
    usedIds.add(exercise.id);
    context.useCounts.set(
      exercise.id,
      (context.useCounts.get(exercise.id) ?? 0) + 1,
    );
  }

  if (selected.length < 4) {
    for (const exercise of EXERCISES) {
      if (selected.length >= 4) {
        break;
      }
      if (usedIds.has(exercise.id)) {
        continue;
      }
      if (
        !exercise.equipment.some((equipment) =>
          context.equipment.has(equipment),
        ) ||
        !isSafe(exercise, context.safety)
      ) {
        continue;
      }
      selected.push(exercise);
      usedIds.add(exercise.id);
      context.useCounts.set(
        exercise.id,
        (context.useCounts.get(exercise.id) ?? 0) + 1,
      );
    }
  }

  const exercises = selected.map((exercise, index) =>
    createWorkoutExercise(exercise, index + 1, template, context),
  );

  assignMethods(exercises, context);

  for (const exercise of exercises) {
    exercise.progressionHint = getProgressionHint(
      exercise.method,
      template,
      context.input,
    );
  }

  return {
    dayIndex,
    dayTitle: template.title,
    estimatedMinutes: context.input.sessionMinutes,
    exercises,
  };
}

function applyWeeklySetCaps(
  days: readonly WorkoutDay[],
  context: SelectionContext,
): void {
  const exercises = days.flatMap((day) => day.exercises);
  const baseCap = WEEKLY_SET_CAP[context.input.experienceLevel];

  for (const muscle of MUSCLE_GROUPS) {
    let total = exercises
      .filter(
        (exercise) => primaryMuscleOf(exercise) === muscle,
      )
      .reduce((sum, exercise) => sum + exercise.sets, 0);
    const cap =
      context.input.experienceLevel === 'intermediate' &&
      context.priorityMuscles.has(muscle)
        ? 18
        : baseCap;

    if (total <= cap) {
      continue;
    }

    for (
      let index = exercises.length - 1;
      index >= 0 && total > cap;
      index -= 1
    ) {
      const exercise = exercises[index];
      if (
        exercise === undefined ||
        primaryMuscleOf(exercise) !== muscle
      ) {
        continue;
      }
      while (exercise.sets > 1 && total > cap) {
        exercise.sets -= 1;
        total -= 1;
      }
    }
  }
}

function applyMedicalVolumeReduction(
  days: readonly WorkoutDay[],
  safety: SafetyGateResult,
): void {
  if (safety.volumeReductionPercent <= 0) {
    return;
  }

  const exercises = days.flatMap((day) => day.exercises);
  const total = exercises.reduce(
    (sum, exercise) => sum + exercise.sets,
    0,
  );
  const target = Math.round(
    total * (1 - safety.volumeReductionPercent / 100),
  );
  let current = total;

  const ordered = [...exercises].sort((left, right) => {
    const leftTier = EXERCISE_BY_ID.get(left.exerciseId)?.tier ?? 3;
    const rightTier = EXERCISE_BY_ID.get(right.exerciseId)?.tier ?? 3;
    return rightTier - leftTier;
  });

  for (const exercise of ordered) {
    while (exercise.sets > 1 && current > target) {
      exercise.sets -= 1;
      current -= 1;
    }
  }
}

export function buildSafetyBanner(safety: SafetyGateResult): string {
  const injuryNote =
    safety.activeInjuryFlags.length > 0
      ? ` Injury-safe substitutions applied for: ${safety.activeInjuryFlags.join(', ')}.`
      : '';

  if (safety.isPregnancy) {
    return `${safety.pregnancyBanner}${injuryNote}`;
  }

  if (safety.isYouthLowBmi) {
    return `${safety.youthLowBmiBanner}${injuryNote}`;
  }

  if (safety.isRestricted) {
    return `Consult Your Doctor Before Starting. Training is locked to light-moderate effort (RPE ≤ 7.0); maximal lifting and high-intensity methods are blocked.${injuryNote}`;
  }

  if (safety.isModifiedRecovery) {
    const condition =
      safety.hasPcos && safety.hasHypothyroidism
        ? 'PCOS + hypothyroid modifiers active: volume capped at -20%, RPE capped at 8.0'
        : safety.hasPcos
          ? 'PCOS modifier active: volume -15%, RPE capped at 8.0'
          : 'hypothyroid modifier active: volume -15%, RPE capped at 8.0';
    return `Recovery-buffered plan (${condition}).${injuryNote}`;
  }

  return injuryNote.trim();
}

export function buildWorkoutPlan(
  input: SplitEngineInput & { age: number; bmi: number },
): WorkoutPlanJSON {
  const safety = evaluateSafetyGate({
    healthConditions: input.healthConditions ?? [],
    injuryFlags: input.injuryFlags ?? [],
    age: input.age,
    bmi: input.bmi,
  });
  const template = getSplitTemplate(input);
  const context = createSelectionContext(input, safety);
  const days = template.days.map((day, index) =>
    buildDay(day, index + 1, context),
  );

  applyWeeklySetCaps(days, context);
  applyMedicalVolumeReduction(days, safety);

  return WorkoutPlanSchema.parse({
    splitName: `${template.name} (${input.daysPerWeek}-Day ${GOAL_LABELS[input.goal]})`,
    safetyBanner: buildSafetyBanner(safety),
    days,
  });
}
