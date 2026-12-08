import { describe, expect, it } from 'vitest';
import {
  calculateE1rm,
  checkProgression,
  detectStall,
  getCalendarDeloadThreshold,
  getProgressionIncrementKg,
  isLowerBodyCompoundExercise,
  type ProgressionContext,
  type ProgressionExerciseInput,
  type ProgressionSessionInput,
  type ProgressionSetInput,
} from '../index';

const CONTEXT: ProgressionContext = {
  experienceLevel: 'intermediate',
  goal: 'hypertrophy',
  weeksSinceLastDeload: 1,
};

function set(
  weightKg: number,
  reps: number,
  rpe = 8,
): ProgressionSetInput {
  return { weightKg, reps, rpe };
}

function exercise(
  overrides: Partial<ProgressionExerciseInput> = {},
): ProgressionExerciseInput {
  return {
    exerciseId: 'barbell_bench_press',
    tier: 1,
    method: 'straight',
    repRangeMin: 5,
    repRangeMax: 8,
    sets: [set(80, 8), set(80, 8), set(80, 8)],
    ...overrides,
  };
}

function session(
  sessionDate: string,
  exercises: readonly ProgressionExerciseInput[],
  isLowEnergyMode = false,
): ProgressionSessionInput {
  return { sessionDate, isLowEnergyMode, exercises };
}

describe('Fractional increments', () => {
  it('uses +0.5 kg for SBD upper work', () => {
    expect(
      getProgressionIncrementKg({
        experienceLevel: 'advanced',
        goal: 'powerlifting_sbd',
        isLowerBodyCompound: false,
        isIsolation: false,
      }),
    ).toBe(0.5);
  });

  it('uses +1.25 kg for advanced SBD lower compounds', () => {
    expect(
      getProgressionIncrementKg({
        experienceLevel: 'advanced',
        goal: 'powerlifting_sbd',
        isLowerBodyCompound: true,
        isIsolation: false,
      }),
    ).toBe(1.25);
  });

  it('uses +2.5 kg for standard lower compounds', () => {
    expect(
      getProgressionIncrementKg({
        experienceLevel: 'intermediate',
        goal: 'hypertrophy',
        isLowerBodyCompound: true,
        isIsolation: false,
      }),
    ).toBe(2.5);
  });

  it('uses +2.5 kg for standard upper compounds and +1.25 kg for isolations', () => {
    expect(
      getProgressionIncrementKg({
        experienceLevel: 'beginner',
        goal: 'general_strength',
        isLowerBodyCompound: false,
        isIsolation: false,
      }),
    ).toBe(2.5);
    expect(
      getProgressionIncrementKg({
        experienceLevel: 'beginner',
        goal: 'general_strength',
        isLowerBodyCompound: false,
        isIsolation: true,
      }),
    ).toBe(1.25);
  });

  it('classifies catalog exercises for lower-body compound progression', () => {
    expect(isLowerBodyCompoundExercise('barbell_back_squat')).toBe(true);
    expect(isLowerBodyCompoundExercise('conventional_deadlift')).toBe(true);
    expect(isLowerBodyCompoundExercise('barbell_bench_press')).toBe(false);
    expect(isLowerBodyCompoundExercise('triceps_rope_pushdown')).toBe(false);
  });

  it('calculates E1RM with the Epley formula', () => {
    expect(calculateE1rm(100, 8)).toBe(126.67);
    expect(calculateE1rm(0, 8)).toBe(0);
  });
});

describe('Double progression', () => {
  it('adds weight only when every working set hits the top at RPE ≤ 8.5', () => {
    const result = checkProgression(CONTEXT, [
      session('2026-01-05', [exercise()]),
    ]);
    const target = result.targets[0];

    expect(target?.action).toBe('increase');
    expect(target?.incrementKg).toBe(2.5);
    expect(target?.currentWeightKg).toBe(80);
    expect(target?.nextWeightKg).toBe(82.5);
    expect(result.shouldDeload).toBe(false);
  });

  it('holds the load when one set misses the top of the range', () => {
    const result = checkProgression(CONTEXT, [
      session('2026-01-05', [
        exercise({ sets: [set(80, 8), set(80, 7), set(80, 8)] }),
      ]),
    ]);

    expect(result.targets[0]?.action).toBe('hold');
    expect(result.targets[0]?.nextWeightKg).toBe(80);
  });

  it('holds the load when any set is above RPE 8.5', () => {
    const result = checkProgression(CONTEXT, [
      session('2026-01-05', [
        exercise({ sets: [set(80, 8), set(80, 8), set(80, 8, 9)] }),
      ]),
    ]);

    expect(result.targets[0]?.action).toBe('hold');
  });

  it('progresses RPT from the top set even when back-off sets are lighter', () => {
    const result = checkProgression(CONTEXT, [
      session('2026-01-05', [
        exercise({
          method: 'rpt',
          sets: [set(90, 8), set(80, 6), set(72, 6)],
        }),
      ]),
    ]);

    expect(result.targets[0]?.action).toBe('increase');
    expect(result.targets[0]?.nextWeightKg).toBe(92.5);
  });

  it('progresses top-set + back-off from the top set only', () => {
    const result = checkProgression(CONTEXT, [
      session('2026-01-05', [
        exercise({
          method: 'top_backoff',
          sets: [set(100, 8), set(85, 8), set(85, 8)],
        }),
      ]),
    ]);

    expect(result.targets[0]?.action).toBe('increase');
    expect(result.targets[0]?.nextWeightKg).toBe(102.5);
  });

  it('holds when no completed working sets are available', () => {
    const result = checkProgression(CONTEXT, [
      session('2026-01-05', [
        exercise({
          sets: [
            { weightKg: null, reps: null, rpe: null },
            { weightKg: 80, reps: 8, rpe: 8, isCompleted: false },
          ],
        }),
      ]),
    ]);

    expect(result.targets[0]?.action).toBe('hold');
    expect(result.targets[0]?.currentWeightKg).toBeNull();
  });
});

describe('Auto-deload triggers', () => {
  it('uses a 6-week calendar threshold for intermediate and a 5-week threshold for advanced/Powerlifting', () => {
    expect(getCalendarDeloadThreshold('beginner', 'hypertrophy')).toBe(6);
    expect(getCalendarDeloadThreshold('intermediate', 'fat_loss')).toBe(6);
    expect(getCalendarDeloadThreshold('advanced', 'hypertrophy')).toBe(5);
    expect(getCalendarDeloadThreshold('intermediate', 'powerlifting_sbd')).toBe(5);
  });

  it('triggers a calendar deload at the threshold', () => {
    const intermediate = checkProgression(
      { ...CONTEXT, weeksSinceLastDeload: 6 },
      [session('2026-01-05', [exercise()])],
    );
    expect(intermediate.shouldDeload).toBe(true);
    expect(intermediate.calendarDeloadDue).toBe(true);
    expect(intermediate.reasons.join(' ')).toContain('Calendar deload due');

    const advanced = checkProgression(
      {
        experienceLevel: 'advanced',
        goal: 'powerlifting_sbd',
        weeksSinceLastDeload: 5,
      },
      [session('2026-01-05', [exercise()])],
    );
    expect(advanced.shouldDeload).toBe(true);
  });

  it('does not trigger before the threshold', () => {
    const result = checkProgression(
      { ...CONTEXT, weeksSinceLastDeload: 5 },
      [session('2026-01-05', [exercise()])],
    );
    expect(result.shouldDeload).toBe(false);
  });

  it('triggers when the primary Tier-1 E1RM stalls across two non-recovery sessions', () => {
    const result = checkProgression(CONTEXT, [
      session('2026-01-01', [exercise({ sets: [set(100, 5)] })]),
      session('2026-01-04', [exercise({ sets: [set(100, 5)] })]),
    ]);

    expect(result.shouldDeload).toBe(true);
    expect(result.stallDetected).toBe(true);
    expect(result.stalledExerciseIds).toContain('barbell_bench_press');
  });

  it('does not trigger when E1RM improves', () => {
    const result = checkProgression(CONTEXT, [
      session('2026-01-01', [exercise({ sets: [set(100, 5)] })]),
      session('2026-01-04', [exercise({ sets: [set(102.5, 5)] })]),
    ]);

    expect(result.shouldDeload).toBe(false);
    expect(result.stallDetected).toBe(false);
  });

  it('ignores low-energy sessions in stall math', () => {
    const result = checkProgression(CONTEXT, [
      session('2026-01-01', [exercise({ sets: [set(100, 5)] })]),
      session(
        '2026-01-03',
        [exercise({ sets: [set(60, 5)] })],
        true,
      ),
      session(
        '2026-01-05',
        [exercise({ sets: [set(60, 5)] })],
        true,
      ),
      session('2026-01-08', [exercise({ sets: [set(102.5, 5)] })]),
    ]);

    expect(result.ignoredLowEnergySessions).toBe(2);
    expect(result.stallDetected).toBe(false);
    expect(result.shouldDeload).toBe(false);
  });

  it('detects a stall without a calendar trigger', () => {
    const stall = detectStall([
      session('2026-01-01', [exercise({ sets: [set(100, 5)] })]),
      session('2026-01-04', [exercise({ sets: [set(97.5, 5)] })]),
      session(
        '2026-01-06',
        [exercise({ sets: [set(60, 5)] })],
        true,
      ),
    ]);

    expect(stall.stallDetected).toBe(true);
    expect(stall.ignoredLowEnergySessions).toBe(1);
  });

  it('cuts total working sets by 40–50% and caps RPE at 6.5 during deload', () => {
    const exercises = Array.from({ length: 5 }, (_, index) =>
      exercise({
        exerciseId: `exercise_${index + 1}`,
        sets: [set(80, 8), set(80, 8), set(80, 8)],
      }),
    );
    const result = checkProgression(
      { ...CONTEXT, weeksSinceLastDeload: 6 },
      [session('2026-01-05', exercises)],
    );

    expect(result.shouldDeload).toBe(true);
    expect(result.deloadActive).toBe(true);
    expect(result.deload.setsMultiplier).toBe(0.55);
    expect(result.deload.rpeCap).toBe(6.5);

    const totalSets = result.targets.reduce(
      (sum, target) => sum + target.nextSets,
      0,
    );
    expect(totalSets).toBe(8);
    expect(totalSets).toBeLessThanOrEqual(15 * 0.6);
    expect(totalSets).toBeGreaterThanOrEqual(15 * 0.5);
    for (const target of result.targets) {
      expect(target.action).toBe('deload');
      expect(target.targetRpe).toBe(6.5);
      expect(target.nextWeightKg).toBe(80);
    }
  });

  it('does not re-trigger while a deload week is already active', () => {
    const result = checkProgression(
      { ...CONTEXT, weeksSinceLastDeload: 7, isDeloadWeek: true },
      [session('2026-01-05', [exercise()])],
    );

    expect(result.shouldDeload).toBe(false);
    expect(result.deloadActive).toBe(true);
    expect(result.targets[0]?.action).toBe('deload');
  });
});
