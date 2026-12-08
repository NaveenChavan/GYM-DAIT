import type {
  AllergyFlag,
  BudgetTier,
  DaysPerWeek,
  DietType,
  Equipment,
  ExperienceLevel,
  Gender,
  Goal,
  HealthCondition,
  InjuryFlag,
  KitchenSetup,
  MealsPerDay,
  PriorityMuscle,
  SessionMinutes,
  TrackingMode,
} from '@coachos/shared';

/** Local wizard state. Numeric fields stay as strings until submit. */

export type HealthFlag = Exclude<HealthCondition, 'none'>;
export type InjuryFlagValue = Exclude<InjuryFlag, 'none'>;

export interface OnboardingDraft {
  coachMode: 'solo' | 'coach';
  coachCode: string;
  gender: Gender;
  age: string;
  heightCm: string;
  weightKg: string;
  healthConditions: HealthFlag[];
  injuryFlags: InjuryFlagValue[];
  allergyFlags: AllergyFlag[];
  disclaimerAccepted: boolean;
  goal: Goal;
  experienceLevel: ExperienceLevel;
  daysPerWeek: DaysPerWeek;
  sessionMinutes: SessionMinutes;
  equipment: Equipment;
  priorityMuscles: PriorityMuscle[];
  includeSbd: boolean;
  squatKg: string;
  benchKg: string;
  deadliftKg: string;
  trackingMode: TrackingMode;
  dietType: DietType;
  jainDiet: boolean;
  kitchenSetup: KitchenSetup;
  mealsPerDay: MealsPerDay;
  budgetTier: BudgetTier;
}

export type OnboardingUpdate = <K extends keyof OnboardingDraft>(
  key: K,
  value: OnboardingDraft[K],
) => void;

export interface StepProps {
  draft: OnboardingDraft;
  update: OnboardingUpdate;
}

export const INITIAL_DRAFT: OnboardingDraft = {
  coachMode: 'solo',
  coachCode: '',
  gender: 'male',
  age: '28',
  heightCm: '175',
  weightKg: '75',
  healthConditions: [],
  injuryFlags: [],
  allergyFlags: [],
  disclaimerAccepted: false,
  goal: 'hypertrophy',
  experienceLevel: 'beginner',
  daysPerWeek: 4,
  sessionMinutes: 60,
  equipment: 'full_commercial_gym',
  priorityMuscles: [],
  includeSbd: false,
  squatKg: '',
  benchKg: '',
  deadliftKg: '',
  trackingMode: 'pro_fractional',
  dietType: 'non_veg',
  jainDiet: false,
  kitchenSetup: 'home_food',
  mealsPerDay: 4,
  budgetTier: 'moderate',
};

export const STEP_TITLES = [
  'Your coaching setup',
  'Basics & body metrics',
  'Health & safety',
  'Goal & schedule',
  'Tracking style',
  'Indian diet profile',
] as const;
