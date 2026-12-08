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

export const YOUTH_LOW_BMI_BANNER =
  'Train under adult and professional supervision. No calorie deficit, no 1RM testing, RPE capped at 7.';

export const PREGNANCY_BANNER =
  'Please follow your doctor or dietitian for nutrition and exercise guidance during pregnancy.';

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
  age: number;
  bmi: number;
}

export interface NeatStepRange {
  readonly min: number;
  readonly max: number;
}

export interface SafetyGateResult {
  mode: MedicalSafetyMode;
  isRestricted: boolean;
  isModifiedRecovery: boolean;
  isYouthLowBmi: boolean;
  isPregnancy: boolean;
  lowGiMode: boolean;
  hasPcos: boolean;
  hasHypothyroidism: boolean;
  hasRedFlagCondition: boolean;
  redFlagConditions: readonly RedFlagCondition[];
  activeInjuryFlags: readonly Exclude<InjuryFlag, 'none'>[];
  /** Maximum daily deficit allowed by the medical rules; 0 = maintenance only. */
  deficitCapKcal: number | null;
  volumeReductionPercent: number;
  /** 8.0 for modified recovery, 7.0 for restricted general, 7.0 for youth/low-BMI. */
  rpeCap: number | null;
  bannedMethods: readonly TrainingMethod[];
  hypothyroidTdeeMultiplier: number;
  proteinFloorGPerKg: number | null;
  neatStepRange: NeatStepRange | null;
  requiresMedicalDisclaimer: boolean;
  requiresDoctorClearance: boolean;
  disclaimerText: string;
  doctorClearanceBanner: string | null;
  youthLowBmiBanner: string | null;
  pregnancyBanner: string | null;
  /** Blocks calorie targets and diet plan generation entirely. */
  blocksCalorieTargets: boolean;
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
  const hasPregnancy = activeHealth.has('pregnancy');

  const redFlagConditions = RED_FLAG_CONDITIONS.filter((condition) =>
    activeHealth.has(condition),
  );
  const hasRedFlagCondition = redFlagConditions.length > 0;

  // Check youth/low-BMI gate: under 18 OR BMI < 18.5
  const isYouthLowBmi = input.age < 18 || input.bmi < 18.5;

  // A red-flag condition always outranks a metabolic modifier.
  // Pregnancy is a red-flag that also blocks calorie targets entirely.
  const mode: MedicalSafetyMode = hasRedFlagCondition
    ? 'restricted_general'
    : hasPcos || hasHypothyroidism
      ? 'modified_recovery'
      : 'standard';

  const lowGiMode = hasPcos;

  // Deficit cap logic:
  // - Red-flag conditions (including pregnancy): 0 kcal deficit (maintenance only)
  // - Youth/low-BMI: 0 kcal deficit (no deficit allowed)
  // - Metabolic conditions: their respective caps
  // - Standard: null (uses base deficit from goal)
  let deficitCapKcal: number | null = null;
  let blocksCalorieTargets = false;

  if (hasRedFlagCondition) {
    deficitCapKcal = 0;
    if (hasPregnancy) {
      blocksCalorieTargets = true;
    }
  } else if (isYouthLowBmi) {
    deficitCapKcal = 0;
  } else if (hasPcos && hasHypothyroidism) {
    deficitCapKcal = 300;
  } else if (hasHypothyroidism) {
    deficitCapKcal = 300;
  } else if (hasPcos) {
    deficitCapKcal = 350;
  }

  // Volume reduction
  const volumeReductionPercent =
    hasPcos && hasHypothyroidism ? 20 : hasPcos || hasHypothyroidism ? 15 : 0;

  // RPE cap:
  // - restricted_general (red-flag): 7
  // - modified_recovery (metabolic): 8
  // - youth/low-BMI: 7
  // - standard: null
  let rpeCap: number | null = null;
  if (mode === 'restricted_general') {
    rpeCap = 7;
  } else if (mode === 'modified_recovery') {
    rpeCap = 8;
  }
  if (isYouthLowBmi) {
    rpeCap = 7; // Youth/low-BMI caps at 7
  }

  // Banned methods combine all applicable restrictions
  const baseBannedMethods: TrainingMethod[] = [];
  if (mode === 'restricted_general') {
    baseBannedMethods.push(...RESTRICTED_GENERAL_BANNED_METHODS);
  } else if (mode === 'modified_recovery') {
    baseBannedMethods.push(...MODIFIED_RECOVERY_BANNED_METHODS);
  }
  if (isYouthLowBmi) {
    // Youth/low-BMI also bans powerlifting maxing methods
    baseBannedMethods.push('rpt', 'top_backoff');
  }
  const bannedMethods = [...new Set(baseBannedMethods)] as readonly TrainingMethod[];

  const requiresMedicalDisclaimer =
    activeHealth.size > 0 || activeInjuries.size > 0 || isYouthLowBmi;
  const requiresDoctorClearance = mode === 'restricted_general' || isYouthLowBmi;

  return {
    mode,
    isRestricted: requiresDoctorClearance,
    isModifiedRecovery: mode === 'modified_recovery',
    isYouthLowBmi,
    isPregnancy: hasPregnancy,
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
    youthLowBmiBanner: isYouthLowBmi ? YOUTH_LOW_BMI_BANNER : null,
    pregnancyBanner: hasPregnancy ? PREGNANCY_BANNER : null,
    blocksCalorieTargets,
  };
}
