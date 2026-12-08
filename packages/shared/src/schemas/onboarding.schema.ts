import { z } from 'zod';

/**
 * 6-step onboarding payload.
 * Source of truth: docs/01_PRD.md §4.2 and docs/03_SYSTEM_ARCHITECTURE.md §3 (client_profiles).
 */

export const GenderSchema = z.enum(['male', 'female', 'other']);

export const GoalSchema = z.enum([
  'fat_loss',
  'hypertrophy',
  'recomp',
  'powerlifting_sbd',
  'general_strength',
]);

export const ExperienceLevelSchema = z.enum([
  'beginner',
  'intermediate',
  'advanced',
]);

export const DaysPerWeekSchema = z.union([
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
]);

export const SessionMinutesSchema = z.union([
  z.literal(40),
  z.literal(60),
  z.literal(80),
]);

export const EquipmentSchema = z.enum([
  'full_commercial_gym',
  'basic_free_weights',
  'home_dumbbells',
]);

export const TrackingModeSchema = z.enum(['simple', 'pro_fractional']);

export const PriorityMuscleSchema = z.enum([
  'upper_chest',
  'back_width',
  'glutes',
  'arms',
  'shoulders',
  'quads',
]);

export const HealthConditionSchema = z.enum([
  'none',
  'pcos_pcod',
  'hypothyroidism',
  'hyperthyroidism',
  'pregnancy',
  'heart_hypertension',
  'diabetes_insulin',
]);

export const InjuryFlagSchema = z.enum([
  'none',
  'lower_back',
  'knee',
  'shoulder',
  'wrist',
]);

export const AllergyFlagSchema = z.enum([
  'milk',
  'peanut',
  'tree_nut',
  'soy',
  'gluten',
  'egg',
  'fish',
]);
export type AllergyFlag = z.infer<typeof AllergyFlagSchema>;

export const AllergyFlagsSchema = z
  .array(AllergyFlagSchema)
  .max(7)
  .default([])
  .refine(hasUniqueValues, 'Duplicate allergy flag');

export const MedicalSafetyModeSchema = z.enum([
  'standard',
  'modified_recovery',
  'restricted_general',
]);

export const DietTypeSchema = z.enum(['veg', 'eggetarian', 'non_veg']);

export const JainDietSchema = z.boolean().default(false);

export const KitchenSetupSchema = z.enum([
  'home_food',
  'bachelor_no_fridge',
  'hostel_mess',
]);

export const MealsPerDaySchema = z.union([z.literal(3), z.literal(4)]);

export const BudgetTierSchema = z.enum(['budget', 'moderate', 'flexible']);

function hasUniqueValues<T>(values: readonly T[]): boolean {
  return new Set(values).size === values.length;
}

export const HealthConditionsSchema = z
  .array(HealthConditionSchema)
  .max(7)
  .default([])
  .refine(hasUniqueValues, 'Duplicate health condition')
  .refine(
    (values) => !(values.includes('none') && values.length > 1),
    "'none' cannot be combined with other health conditions",
  );

export const InjuryFlagsSchema = z
  .array(InjuryFlagSchema)
  .max(5)
  .default([])
  .refine(hasUniqueValues, 'Duplicate injury flag')
  .refine(
    (values) => !(values.includes('none') && values.length > 1),
    "'none' cannot be combined with other injury flags",
  );

/** Optional SBD working weights shown only for powerlifting/advanced lifters. */
export const SbdWorkingWeightsSchema = z
  .object({
    squatKg: z.number().finite().positive().max(500).optional(),
    benchKg: z.number().finite().positive().max(500).optional(),
    deadliftKg: z.number().finite().positive().max(500).optional(),
  })
  .strict();

export const OnboardingInputSchema = z
  .object({
    gender: GenderSchema,
    age: z.number().int().min(14).max(85),
    heightCm: z.number().finite().min(120).max(250),
    weightKg: z.number().finite().min(30).max(350),
    healthConditions: HealthConditionsSchema,
    injuryFlags: InjuryFlagsSchema,
    allergyFlags: AllergyFlagsSchema,
    medicalDisclaimerAccepted: z.boolean().default(false),
    goal: GoalSchema,
    experienceLevel: ExperienceLevelSchema,
    daysPerWeek: DaysPerWeekSchema,
    sessionMinutes: SessionMinutesSchema,
    equipment: EquipmentSchema,
    priorityMuscles: z
      .array(PriorityMuscleSchema)
      .max(2, 'Choose at most 2 priority muscles')
      .default([])
      .refine(hasUniqueValues, 'Duplicate priority muscle'),
    sbdWorkingWeights: SbdWorkingWeightsSchema.optional(),
    trackingMode: TrackingModeSchema,
    dietType: DietTypeSchema,
    jainDiet: JainDietSchema,
    kitchenSetup: KitchenSetupSchema,
    mealsPerDay: MealsPerDaySchema.default(4),
    budgetTier: BudgetTierSchema.default('moderate'),
  })
  .strict()
  .superRefine((value, ctx) => {
    const hasMedicalFlag =
      value.healthConditions.some((condition) => condition !== 'none') ||
      value.injuryFlags.some((injury) => injury !== 'none');

    // B.1: non-dismissible disclaimer whenever any health/injury flag is selected.
    if (hasMedicalFlag && !value.medicalDisclaimerAccepted) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['medicalDisclaimerAccepted'],
        message:
          'You must accept the non-medical disclaimer when health or injury flags are selected',
      });
    }
  });

export type Gender = z.infer<typeof GenderSchema>;
export type Goal = z.infer<typeof GoalSchema>;
export type ExperienceLevel = z.infer<typeof ExperienceLevelSchema>;
export type DaysPerWeek = z.infer<typeof DaysPerWeekSchema>;
export type SessionMinutes = z.infer<typeof SessionMinutesSchema>;
export type Equipment = z.infer<typeof EquipmentSchema>;
export type TrackingMode = z.infer<typeof TrackingModeSchema>;
export type PriorityMuscle = z.infer<typeof PriorityMuscleSchema>;
export type HealthCondition = z.infer<typeof HealthConditionSchema>;
export type InjuryFlag = z.infer<typeof InjuryFlagSchema>;
export type MedicalSafetyMode = z.infer<typeof MedicalSafetyModeSchema>;
export type DietType = z.infer<typeof DietTypeSchema>;
export type KitchenSetup = z.infer<typeof KitchenSetupSchema>;
export type MealsPerDay = z.infer<typeof MealsPerDaySchema>;
export type BudgetTier = z.infer<typeof BudgetTierSchema>;
export type SbdWorkingWeights = z.infer<typeof SbdWorkingWeightsSchema>;
export type OnboardingInput = z.infer<typeof OnboardingInputSchema>;
