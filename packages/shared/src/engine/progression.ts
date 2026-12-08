import { EXERCISES } from '../data/exercises.seed';
import type {
  ExperienceLevel,
  Goal,
} from '../schemas/onboarding.schema';
import type {
  ExerciseTier,
  TrainingMethod,
} from '../schemas/workout.schema';

/**
 * Deterministic progression and auto-deload engine.
 * Source of truth: docs/05_COACHING_AND_ENGINEERING_RULES.md §A.5.
 *
 * All math is pure TypeScript. Low-energy / cycle-mode sessions are never
 * allowed to influence stall detection.
 */

export interface ProgressionSetInput {
  weightKg: number | null;
  reps: number | null;
  rpe: number | null;
  isCompleted?: boolean;
}

export interface ProgressionExerciseInput {
  exerciseId: string;
  tier: ExerciseTier;
  method: TrainingMethod;
  repRangeMin: number;
  repRangeMax: number;
  sets: readonly ProgressionSetInput[];
}

export interface ProgressionSessionInput {
  sessionDate: string;
  isLowEnergyMode: boolean;
  exercises: readonly ProgressionExerciseInput[];
}

export interface ProgressionContext {
  experienceLevel: ExperienceLevel;
  goal: Goal;
  /** Weeks elapsed since the last completed deload week. */
  weeksSinceLastDeload: number;
  /** True when the caller is already inside a deload week. */
  isDeloadWeek?: boolean;
}

export interface ProgressionTarget {
  exerciseId: string;
  method: TrainingMethod;
  action: 'increase' | 'hold' | 'deload';
  currentWeightKg: number | null;
  nextWeightKg: number | null;
  incrementKg: number;
  nextSets: number;
  targetReps: number;
  targetRpe: number;
  reason: string;
}

export interface DeloadPrescription {
  /** Keep ~55% of working sets: a 45% cut, inside the 40–50% rule. */
  setsMultiplier: number;
  rpeCap: number;
  weightMultiplier: number;
  note: string;
}

export interface ProgressionCheckResult {
  shouldDeload: boolean;
  deloadActive: boolean;
  calendarDeloadDue: boolean;
  stallDetected: boolean;
  stalledExerciseIds: readonly string[];
  ignoredLowEnergySessions: number;
  reasons: readonly string[];
  targets: readonly ProgressionTarget[];
  deload: DeloadPrescription;
}

export interface IncrementInput {
  experienceLevel: ExperienceLevel;
  goal: Goal;
  isLowerBodyCompound: boolean;
  isIsolation: boolean;
}

const DELOAD_SETS_MULTIPLIER = 0.55;
const DELOAD_RPE_CAP = 6.5;
const DELOAD_WEIGHT_MULTIPLIER = 1;

export const DELOAD_PRESCRIPTION: DeloadPrescription = {
  setsMultiplier: DELOAD_SETS_MULTIPLIER,
  rpeCap: DELOAD_RPE_CAP,
  weightMultiplier: DELOAD_WEIGHT_MULTIPLIER,
  note: 'Maintain load (or reduce up to 10%), cut working sets by 40–50%, and cap RPE at 6.5.',
};

const LOWER_BODY_MUSCLES = new Set([
  'quads',
  'hamstrings',
  'glutes',
  'abductors',
  'adductors',
]);

const EXERCISE_BY_ID = new Map(
  EXERCISES.map((exercise) => [exercise.id, exercise]),
);

export function calculateE1rm(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) {
    return 0;
  }
  return Math.round(weightKg * (1 + reps / 30) * 100) / 100;
}

export function isLowerBodyCompoundExercise(exerciseId: string): boolean {
  const exercise = EXERCISE_BY_ID.get(exerciseId);
  if (!exercise) {
    return false;
  }
  return (
    exercise.tier <= 2 && LOWER_BODY_MUSCLES.has(exercise.primaryMuscle)
  );
}

export function isSbdStrengthGoal(
  experienceLevel: ExperienceLevel,
  goal: Goal,
): boolean {
  return (
    goal === 'powerlifting_sbd' ||
    (experienceLevel === 'advanced' && goal === 'general_strength')
  );
}

/**
 * Exact fractional increments from §A.5:
 * - SBD upper / isolation: +0.5 kg
 * - Advanced SBD lower compound: +1.25 kg
 * - Standard lower compound / upper compound: +2.5 kg
 * - Standard isolation: +1.25 kg
 */
export function getProgressionIncrementKg(input: IncrementInput): number {
  const sbd = isSbdStrengthGoal(input.experienceLevel, input.goal);

  if (input.isLowerBodyCompound) {
    return sbd && input.experienceLevel === 'advanced' ? 1.25 : 2.5;
  }

  if (sbd) {
    return 0.5;
  }

  return input.isIsolation ? 1.25 : 2.5;
}

export function getDeloadPrescription(): DeloadPrescription {
  return DELOAD_PRESCRIPTION;
}

export function getCalendarDeloadThreshold(
  experienceLevel: ExperienceLevel,
  goal: Goal,
): number {
  return experienceLevel === 'advanced' || goal === 'powerlifting_sbd' ? 5 : 6;
}

function isWorkingSet(set: ProgressionSetInput): boolean {
  return (
    set.isCompleted !== false &&
    set.weightKg !== null &&
    set.weightKg > 0 &&
    set.reps !== null &&
    set.reps > 0 &&
    set.rpe !== null
  );
}

function getWorkingSets(
  exercise: ProgressionExerciseInput,
): readonly ProgressionSetInput[] {
  return exercise.sets.filter(isWorkingSet);
}

function topSet(
  exercise: ProgressionExerciseInput,
): ProgressionSetInput | null {
  const working = getWorkingSets(exercise);
  if (working.length === 0) {
    return null;
  }
  return [...working].sort(
    (left, right) => (right.weightKg ?? 0) - (left.weightKg ?? 0),
  )[0] ?? null;
}

function allSetsHitTop(exercise: ProgressionExerciseInput): boolean {
  const working = getWorkingSets(exercise);
  if (working.length === 0) {
    return false;
  }
  return working.every(
    (set) =>
      (set.reps ?? 0) >= exercise.repRangeMax &&
      (set.rpe ?? 10) <= 8.5,
  );
}

function rptTopSetHitTop(exercise: ProgressionExerciseInput): boolean {
  const top = topSet(exercise);
  if (!top) {
    return false;
  }
  return (
    (top.reps ?? 0) >= exercise.repRangeMax &&
    (top.rpe ?? 10) <= 8.5
  );
}

function shouldProgress(exercise: ProgressionExerciseInput): boolean {
  if (exercise.method === 'rpt' || exercise.method === 'top_backoff') {
    return rptTopSetHitTop(exercise);
  }
  return allSetsHitTop(exercise);
}

function roundToQuarter(value: number): number {
  return Math.round(value * 4) / 4;
}

function buildTarget(
  exercise: ProgressionExerciseInput,
  context: ProgressionContext,
  deload: boolean,
  nextSets: number,
): ProgressionTarget {
  const top = topSet(exercise);
  const currentWeightKg = top?.weightKg ?? null;
  const incrementKg = getProgressionIncrementKg({
    experienceLevel: context.experienceLevel,
    goal: context.goal,
    isLowerBodyCompound: isLowerBodyCompoundExercise(exercise.exerciseId),
    isIsolation: exercise.tier === 3,
  });
  const targetReps = exercise.repRangeMax;

  if (deload) {
    return {
      exerciseId: exercise.exerciseId,
      method: exercise.method,
      action: 'deload',
      currentWeightKg,
      nextWeightKg:
        currentWeightKg === null
          ? null
          : roundToQuarter(currentWeightKg * DELOAD_WEIGHT_MULTIPLIER),
      incrementKg: 0,
      nextSets,
      targetReps,
      targetRpe: DELOAD_RPE_CAP,
      reason: 'Deload week: maintain load, cut sets and cap RPE at 6.5.',
    };
  }

  if (currentWeightKg === null) {
    return {
      exerciseId: exercise.exerciseId,
      method: exercise.method,
      action: 'hold',
      currentWeightKg: null,
      nextWeightKg: null,
      incrementKg,
      nextSets,
      targetReps,
      targetRpe: 8,
      reason: 'No completed working sets were logged; repeat the target.',
    };
  }

  const progressed = shouldProgress(exercise);
  const nextWeightKg = progressed
    ? roundToQuarter(currentWeightKg + incrementKg)
    : currentWeightKg;

  return {
    exerciseId: exercise.exerciseId,
    method: exercise.method,
    action: progressed ? 'increase' : 'hold',
    currentWeightKg,
    nextWeightKg,
    incrementKg: progressed ? incrementKg : 0,
    nextSets,
    targetReps,
    targetRpe: progressed ? 8 : 8.5,
    reason: progressed
      ? exercise.method === 'rpt' || exercise.method === 'top_backoff'
        ? `Top set hit ${targetReps} reps at RPE ≤ 8.5: add ${incrementKg} kg.`
        : `All sets hit ${targetReps} reps at RPE ≤ 8.5: add ${incrementKg} kg.`
      : exercise.method === 'rpt' || exercise.method === 'top_backoff'
        ? 'Top set has not hit the top of the range at RPE ≤ 8.5 yet; repeat the load.'
        : 'Not every set hit the top of the range at RPE ≤ 8.5; repeat the load.',
  };
}

function distributeDeloadSets(
  counts: readonly number[],
): readonly number[] {
  if (counts.length === 0) {
    return [];
  }
  const total = counts.reduce((sum, count) => sum + count, 0);
  const target = Math.max(
    counts.length,
    Math.min(total, Math.round(total * DELOAD_SETS_MULTIPLIER)),
  );
  const result = counts.map(() => 1);
  let remaining = target - counts.length;

  // Give extra sets to the exercises that originally had the most volume.
  const order = counts
    .map((count, index) => ({ count, index }))
    .sort((left, right) => right.count - left.count || left.index - right.index);

  while (remaining > 0) {
    let assigned = false;
    for (const entry of order) {
      if (remaining <= 0) {
        break;
      }
      const current = result[entry.index] ?? 1;
      if (current < (counts[entry.index] ?? 1)) {
        result[entry.index] = current + 1;
        remaining -= 1;
        assigned = true;
      }
    }
    if (!assigned) {
      break;
    }
  }

  return result;
}

interface SessionLiftE1rm {
  sessionDate: string;
  e1rm: number;
}

function collectPrimaryLiftHistory(
  sessions: readonly ProgressionSessionInput[],
  exerciseId: string,
): readonly SessionLiftE1rm[] {
  const history: SessionLiftE1rm[] = [];

  for (const session of sessions) {
    if (session.isLowEnergyMode) {
      continue;
    }
    const exercise = session.exercises.find(
      (candidate) => candidate.exerciseId === exerciseId,
    );
    if (!exercise) {
      continue;
    }
    let best = 0;
    for (const set of getWorkingSets(exercise)) {
      const e1rm = calculateE1rm(set.weightKg ?? 0, set.reps ?? 0);
      if (e1rm > best) {
        best = e1rm;
      }
    }
    if (best > 0) {
      history.push({ sessionDate: session.sessionDate, e1rm: best });
    }
  }

  return history.sort((left, right) =>
    left.sessionDate.localeCompare(right.sessionDate),
  );
}

function findPrimaryTierOneIds(
  sessions: readonly ProgressionSessionInput[],
): readonly string[] {
  const ids = new Set<string>();
  for (const session of sessions) {
    for (const exercise of session.exercises) {
      if (exercise.tier === 1) {
        ids.add(exercise.exerciseId);
      }
    }
  }
  return [...ids];
}

export function detectStall(
  sessions: readonly ProgressionSessionInput[],
): {
  stallDetected: boolean;
  stalledExerciseIds: readonly string[];
  ignoredLowEnergySessions: number;
} {
  const ignoredLowEnergySessions = sessions.filter(
    (session) => session.isLowEnergyMode,
  ).length;
  const nonRecoverySessions = sessions.filter(
    (session) => !session.isLowEnergyMode,
  );
  const stalled: string[] = [];

  for (const exerciseId of findPrimaryTierOneIds(nonRecoverySessions)) {
    const history = collectPrimaryLiftHistory(
      nonRecoverySessions,
      exerciseId,
    );
    if (history.length < 2) {
      continue;
    }
    const latest = history[history.length - 1];
    const previous = history[history.length - 2];
    if (
      latest !== undefined &&
      previous !== undefined &&
      latest.e1rm <= previous.e1rm
    ) {
      stalled.push(exerciseId);
    }
  }

  return {
    stallDetected: stalled.length > 0,
    stalledExerciseIds: stalled,
    ignoredLowEnergySessions,
  };
}

/**
 * Evaluates calendar and stall deload rules, then returns next-session
 * targets for every exercise in the most recent session.
 */
export function checkProgression(
  context: ProgressionContext,
  sessions: readonly ProgressionSessionInput[],
): ProgressionCheckResult {
  const threshold = getCalendarDeloadThreshold(
    context.experienceLevel,
    context.goal,
  );
  const calendarDeloadDue =
    context.weeksSinceLastDeload >= threshold && !context.isDeloadWeek;
  const stall = detectStall(sessions);
  const shouldDeload =
    !context.isDeloadWeek && (calendarDeloadDue || stall.stallDetected);
  const deloadActive = shouldDeload || context.isDeloadWeek === true;

  const reasons: string[] = [];
  if (context.isDeloadWeek) {
    reasons.push('A deload week is already in progress.');
  } else {
    if (calendarDeloadDue) {
      reasons.push(
        `Calendar deload due: ${context.weeksSinceLastDeload} weeks since the last deload (threshold ${threshold}).`,
      );
    }
    if (stall.stallDetected) {
      reasons.push(
        `Primary Tier-1 lift E1RM stalled across 2 consecutive non-recovery sessions: ${stall.stalledExerciseIds.join(', ')}.`,
      );
    }
  }

  const latestSession = [...sessions]
    .filter((session) => !session.isLowEnergyMode)
    .sort((left, right) =>
      left.sessionDate.localeCompare(right.sessionDate),
    )
    .at(-1);

  const latestExercises = latestSession?.exercises ?? [];
  const deloadCounts = distributeDeloadSets(
    latestExercises.map((exercise) => Math.max(1, exercise.sets.length)),
  );

  const targets = latestExercises.map((exercise, index) =>
    buildTarget(
      exercise,
      context,
      deloadActive,
      deloadActive
        ? (deloadCounts[index] ?? 1)
        : Math.max(1, exercise.sets.length),
    ),
  );

  if (!shouldDeload && !context.isDeloadWeek) {
    reasons.push('No deload trigger fired; continue normal progression.');
  }

  return {
    shouldDeload,
    deloadActive,
    calendarDeloadDue,
    stallDetected: stall.stallDetected,
    stalledExerciseIds: stall.stalledExerciseIds,
    ignoredLowEnergySessions: stall.ignoredLowEnergySessions,
    reasons,
    targets,
    deload: DELOAD_PRESCRIPTION,
  };
}
