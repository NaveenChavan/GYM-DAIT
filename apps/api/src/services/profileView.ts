import type {
  AllergyFlag,
  BudgetTier,
  DietType,
  Equipment,
  ExperienceLevel,
  Gender,
  Goal,
  KitchenSetup,
  MedicalSafetyMode,
  TrackingMode,
} from '@coachos/shared';
import type { clientProfiles } from '../db/schema';

export type ClientProfileRow = typeof clientProfiles.$inferSelect;

export interface ClientProfileView {
  userId: string;
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  goal: Goal;
  experienceLevel: ExperienceLevel;
  daysPerWeek: number;
  sessionMinutes: number;
  equipment: Equipment;
  trackingMode: TrackingMode;
  priorityMuscles: readonly string[];
  healthConditions: readonly string[];
  injuryFlags: readonly string[];
  allergyFlags: readonly AllergyFlag[];
  medicalDisclaimerAccepted: boolean;
  medicalSafetyMode: MedicalSafetyMode;
  dietType: DietType;
  jainDiet: boolean;
  kitchenSetup: KitchenSetup;
  mealsPerDay: number;
  budgetTier: BudgetTier;
  bmrKcal: number;
  tdeeKcal: number;
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatsG: number;
  targetFiberG: number;
  updatedAt: string;
}

function parseJsonArray(value: string): readonly string[] {
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

export function serializeProfile(row: ClientProfileRow): ClientProfileView {
  return {
    userId: row.userId,
    gender: row.gender,
    age: row.age,
    heightCm: row.heightCm,
    weightKg: row.weightKg,
    goal: row.goal,
    experienceLevel: row.experienceLevel,
    daysPerWeek: row.daysPerWeek,
    sessionMinutes: row.sessionMinutes,
    equipment: row.equipment,
    trackingMode: row.trackingMode,
    priorityMuscles: parseJsonArray(row.priorityMusclesJson),
    healthConditions: parseJsonArray(row.healthConditionsJson),
    injuryFlags: parseJsonArray(row.injuryFlagsJson),
    allergyFlags: parseJsonArray(row.allergyFlagsJson) as readonly AllergyFlag[],
    medicalDisclaimerAccepted: row.medicalDisclaimerAccepted === 1,
    medicalSafetyMode: row.medicalSafetyMode,
    dietType: row.dietType,
    jainDiet: row.jainDiet === 1,
    kitchenSetup: row.kitchenSetup,
    mealsPerDay: row.mealsPerDay,
    budgetTier: row.budgetTier,
    bmrKcal: row.bmrKcal,
    tdeeKcal: row.tdeeKcal,
    targetCalories: row.targetCalories,
    targetProteinG: row.targetProteinG,
    targetCarbsG: row.targetCarbsG,
    targetFatsG: row.targetFatsG,
    targetFiberG: row.targetFiberG,
    updatedAt: row.updatedAt,
  };
}
