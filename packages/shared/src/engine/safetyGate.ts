import type {
  HealthCondition,
  InjuryFlag,
  MedicalSafetyMode,
} from '../schemas/onboarding.schema';
import type { TrainingMethod } from '../schemas/workout.schema';

/**
 * Deterministic medical safety gate.
 * Source of truth: docs/05_COACHING_AND_ENGINEERING_RULES.md §B.1–B.2.
 *
 * This file contains zero medical diagnosis logic. It only converts the
 * onboarding flags into the exact programming restrictions defined in the
 * product specification.
 */

export const MEDICAL_DISCLAIMER =
  'This app provides general fitness and nutrition guidance only. It is NOT medical advice, diagnosis, or treatment. Consult your doctor or registered dietitian before starting any exercise or nutrition program, especially if you have PCOS/PCOD, thyroid disorders, injuries, or chronic conditions.';

export const DOCTOR_CLEARANCE_BANNER = 'Consult Your Doctor Before Starting';

export const RED_FLAG_CONDITIONS = [
  'pregnancy',
  'hyperthyroidism',
  'heart_hypertension',
  'diabetes_insulin',
] as const satisfies readonly HealthCondition[];

export type RedFlagCondition = (typeof RED_FLAG_CONDITIONS)[number];

export const METABOLIC_CONDITIONS = [
  'pcos_pcod',
  'hypothyroidism',
] as const satisfies readonly HealthCondition[];

export type MetabolicCondition = (typeof METABOLIC_CONDITIONS)[number];

export interface SafetyGateInput {
  healthConditions: readonly HealthCondition[];
  injuryFlags?: readonly InjuryFlag[];
}

export interface NeatStepRange {
  readonly min: number;
  readonly max: number;
}

export interface SafetyGateResult {
  mode: MedicalSafetyMode;
  isRestricted: boolean;
  isModifiedRecovery: boolean;
  lowGiMode: boolean;
  hasPcos: boolean;
  hasHypothyroidism: boolean;
  hasRedFlagCondition: boolean;
  redFlagConditions: readonly RedFlagCondition[];
  activeInjuryFlags: readonly Exclude<InjuryFlag, 'none'>[];
  /** Maximum daily deficit allowed by the medical rules; 0 = maintenance only. */
  deficitCapKcal: number | null;
  volumeReductionPercent: number;
  /** 8.0 for modified recovery, 7.0 for restricted general. */
  rpeCap: number | null;
  bannedMethods: readonly TrainingMethod[];
  hypothyroidTdeeMultiplier: number;
  proteinFloorGPerKg: number | null;
  neatStepRange: NeatStepRange | null;
  requiresMedicalDisclaimer: boolean;
  requiresDoctorClearance: boolean;
  disclaimerText: string;
  doctorClearanceBanner: string | null;
}

const MODIFIED_RECOVERY_BANNED_METHODS = [
  'drop_set',
  'giant_set',
  'myo_reps',
] as const satisfies readonly TrainingMethod[];

const RESTRICTED_GENERAL_BANNED_METHODS = [
  'drop_set',
  'giant_set',
  'rpt',
] as const satisfies readonly TrainingMethod[];

function getActiveHealthConditions(
  conditions: readonly HealthCondition[],
): Set<HealthCondition> {
  return new Set(conditions.filter((condition) => condition !== 'none'));
}

function getActiveInjuryFlags(
  flags: readonly InjuryFlag[],
): Set<Exclude<InjuryFlag, 'none'>> {
  const active = new Set<Exclude<InjuryFlag, 'none'>>();
  for (const flag of flags) {
    if (flag !== 'none') {
      active.add(flag);
    }
  }
  return active;
}

export function evaluateSafetyGate(input: SafetyGateInput): SafetyGateResult {
  const activeHealth = getActiveHealthConditions(input.healthConditions);
  const activeInjuries = getActiveInjuryFlags(input.injuryFlags ?? []);

  const hasPcos = activeHealth.has('pcos_pcod');
  const hasHypothyroidism = activeHealth.has('hypothyroidism');

  const redFlagConditions = RED_FLAG_CONDITIONS.filter((condition) =>
    activeHealth.has(condition),
  );
  const hasRedFlagCondition = redFlagConditions.length > 0;

  // A red-flag condition always outranks a metabolic modifier.
  const mode: MedicalSafetyMode = hasRedFlagCondition
    ? 'restricted_general'
    : hasPcos || hasHypothyroidism
      ? 'modified_recovery'
      : 'standard';

  const lowGiMode = hasPcos;

  // Both metabolic conditions take the strictest cap (300), never 350 + 300.
  const deficitCapKcal = hasRedFlagCondition
    ? 0
    : hasPcos && hasHypothyroidism
      ? 300
      : hasHypothyroidism
        ? 300
        : hasPcos
          ? 350
          : null;

  // Non-stacking: both conditions cap the cut at 20%, not 15% + 15%.
  const volumeReductionPercent =
    hasPcos && hasHypothyroidism ? 20 : hasPcos || hasHypothyroidism ? 15 : 0;

  const rpeCap =
    mode === 'restricted_general'
      ? 7
      : mode === 'modified_recovery'
        ? 8
        : null;

  const bannedMethods: readonly TrainingMethod[] =
    mode === 'restricted_general'
      ? RESTRICTED_GENERAL_BANNED_METHODS
      : mode === 'modified_recovery'
        ? MODIFIED_RECOVERY_BANNED_METHODS
        : [];

  const requiresMedicalDisclaimer =
    activeHealth.size > 0 || activeInjuries.size > 0;
  const requiresDoctorClearance = mode === 'restricted_general';

  return {
    mode,
    isRestricted: requiresDoctorClearance,
    isModifiedRecovery: mode === 'modified_recovery',
    lowGiMode,
    hasPcos,
    hasHypothyroidism,
    hasRedFlagCondition,
    redFlagConditions,
    activeInjuryFlags: [...activeInjuries],
    deficitCapKcal,
    volumeReductionPercent,
    rpeCap,
    bannedMethods,
    hypothyroidTdeeMultiplier: hasHypothyroidism ? 0.93 : 1,
    proteinFloorGPerKg: hasPcos ? 1.6 : null,
    neatStepRange: hasPcos ? { min: 7000, max: 8000 } : null,
    requiresMedicalDisclaimer,
    requiresDoctorClearance,
    disclaimerText: MEDICAL_DISCLAIMER,
    doctorClearanceBanner: requiresDoctorClearance
      ? DOCTOR_CLEARANCE_BANNER
      : null,
  };
}
