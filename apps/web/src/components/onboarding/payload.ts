import {
  OnboardingInputSchema,
  type OnboardingInput,
  type SbdWorkingWeights,
} from '@coachos/shared';
import type { OnboardingDraft } from './types';

const COACH_CODE_PATTERN = /^COACH-[A-Z0-9]{5}$/;

function validateNumber(
  raw: string,
  label: string,
  minimum: number,
  maximum: number,
  integer: boolean,
): string | null {
  const value = Number(raw);
  if (raw.trim() === '' || !Number.isFinite(value)) {
    return `${label} is required.`;
  }
  if (integer && !Number.isInteger(value)) {
    return `${label} must be a whole number.`;
  }
  if (value < minimum || value > maximum) {
    return `${label} must be between ${minimum} and ${maximum}.`;
  }
  return null;
}

function validateSbdValue(raw: string, label: string): string | null {
  if (raw.trim() === '') {
    return null;
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0 || value > 500) {
    return `${label} must be a positive weight up to 500 kg.`;
  }
  return null;
}

export function validateStep(
  step: number,
  draft: OnboardingDraft,
  ownCoachCode: string | null,
): string | null {
  if (step === 1) {
    if (draft.coachMode === 'coach') {
      const code = draft.coachCode.trim().toUpperCase();
      if (!COACH_CODE_PATTERN.test(code)) {
        return 'Enter a Coach ID in the format COACH-XXXXX.';
      }
      if (ownCoachCode && code === ownCoachCode.toUpperCase()) {
        return 'That is your own Coach ID. Use a different coach, or train solo.';
      }
    }
    return null;
  }

  if (step === 2) {
    return (
      validateNumber(draft.age, 'Age', 14, 85, true) ??
      validateNumber(draft.heightCm, 'Height', 120, 250, false) ??
      validateNumber(draft.weightKg, 'Weight', 30, 350, false)
    );
  }

  if (step === 3) {
    const hasFlags =
      draft.healthConditions.length > 0 || draft.injuryFlags.length > 0;
    if (hasFlags && !draft.disclaimerAccepted) {
      return 'Please accept the non-medical disclaimer to continue.';
    }
    return null;
  }

  if (step === 4) {
    if (draft.includeSbd) {
      return (
        validateSbdValue(draft.squatKg, 'Squat') ??
        validateSbdValue(draft.benchKg, 'Bench') ??
        validateSbdValue(draft.deadliftKg, 'Deadlift')
      );
    }
    return null;
  }

  return null;
}

function optionalWeight(raw: string): number | undefined {
  if (raw.trim() === '') {
    return undefined;
  }
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

function buildSbd(draft: OnboardingDraft): SbdWorkingWeights | undefined {
  const squatKg = optionalWeight(draft.squatKg);
  const benchKg = optionalWeight(draft.benchKg);
  const deadliftKg = optionalWeight(draft.deadliftKg);
  if (
    squatKg === undefined &&
    benchKg === undefined &&
    deadliftKg === undefined
  ) {
    return undefined;
  }
  return { squatKg, benchKg, deadliftKg };
}

export function buildOnboardingPayload(
  draft: OnboardingDraft,
): OnboardingInput {
  const sbdEligible =
    draft.goal === 'powerlifting_sbd' ||
    draft.experienceLevel === 'advanced';
  const sbd = draft.includeSbd && sbdEligible ? buildSbd(draft) : undefined;
  return {
    gender: draft.gender,
    age: Number(draft.age),
    heightCm: Number(draft.heightCm),
    weightKg: Number(draft.weightKg),
    healthConditions: draft.healthConditions,
    injuryFlags: draft.injuryFlags,
    allergyFlags: draft.allergyFlags ?? [],
    medicalDisclaimerAccepted: draft.disclaimerAccepted,
    goal: draft.goal,
    experienceLevel: draft.experienceLevel,
    daysPerWeek: draft.daysPerWeek,
    sessionMinutes: draft.sessionMinutes,
    equipment: draft.equipment,
    priorityMuscles: draft.priorityMuscles,
    trackingMode: draft.trackingMode,
    dietType: draft.dietType,
    jainDiet: draft.jainDiet ?? false,
    kitchenSetup: draft.kitchenSetup,
    mealsPerDay: draft.mealsPerDay,
    budgetTier: draft.budgetTier,
    ...(sbd ? { sbdWorkingWeights: sbd } : {}),
  };
}

export type PayloadResult =
  | { ok: true; data: OnboardingInput }
  | { ok: false; message: string };

/** Final contract gate before the API call. */
export function validateDraft(draft: OnboardingDraft): PayloadResult {
  const parsed = OnboardingInputSchema.safeParse(buildOnboardingPayload(draft));
  if (parsed.success) {
    return { ok: true, data: parsed.data };
  }
  const issue = parsed.error.issues[0];
  const path = issue?.path.join('.') ?? '';
  const message = issue?.message ?? 'Please review your answers.';
  return {
    ok: false,
    message: path ? `${path}: ${message}` : message,
  };
}
