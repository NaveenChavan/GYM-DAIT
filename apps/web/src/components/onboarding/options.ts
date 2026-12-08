import type {
  AllergyFlag,
  BudgetTier,
  DaysPerWeek,
  DietType,
  Equipment,
  ExperienceLevel,
  Gender,
  Goal,
  KitchenSetup,
  MealsPerDay,
  PriorityMuscle,
  SessionMinutes,
  TrackingMode,
} from '@coachos/shared';
import type { HealthFlag, InjuryFlagValue } from './types';

export interface Option<T extends string | number> {
  value: T;
  label: string;
  description?: string;
}

export const GENDER_OPTIONS: readonly Option<Gender>[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
];

export const GOAL_OPTIONS: readonly Option<Goal>[] = [
  { value: 'fat_loss', label: 'Fat Loss' },
  { value: 'hypertrophy', label: 'Hypertrophy' },
  { value: 'recomp', label: 'Recomp' },
  { value: 'powerlifting_sbd', label: 'Powerlifting (SBD)' },
  { value: 'general_strength', label: 'General Strength' },
];

export const EXPERIENCE_OPTIONS: readonly Option<ExperienceLevel>[] = [
  {
    value: 'beginner',
    label: 'Beginner',
    description: 'Under 6 months, or never tracked progressive overload.',
  },
  {
    value: 'intermediate',
    label: 'Intermediate',
    description: '6 months – 2 years of consistent structured lifting.',
  },
  {
    value: 'advanced',
    label: 'Advanced',
    description: '2+ years consistent lifting with solid compound technique.',
  },
];

export const DAYS_OPTIONS: readonly Option<DaysPerWeek>[] = [
  { value: 3, label: '3 days' },
  { value: 4, label: '4 days' },
  { value: 5, label: '5 days' },
  { value: 6, label: '6 days' },
];

export const MINUTES_OPTIONS: readonly Option<SessionMinutes>[] = [
  { value: 40, label: '40 min', description: 'Time-crunched' },
  { value: 60, label: '60 min', description: 'Standard' },
  { value: 80, label: '80 min', description: 'Extended' },
];

export const EQUIPMENT_OPTIONS: readonly Option<Equipment>[] = [
  { value: 'full_commercial_gym', label: 'Full Commercial Gym' },
  { value: 'basic_free_weights', label: 'Basic Free Weights' },
  { value: 'home_dumbbells', label: 'Home Dumbbells' },
];

export const PRIORITY_OPTIONS: readonly Option<PriorityMuscle>[] = [
  { value: 'upper_chest', label: 'Upper Chest' },
  { value: 'back_width', label: 'Back Width' },
  { value: 'glutes', label: 'Glutes' },
  { value: 'arms', label: 'Arms' },
  { value: 'shoulders', label: 'Shoulders' },
  { value: 'quads', label: 'Quads' },
];

export const HEALTH_OPTIONS: readonly Option<HealthFlag>[] = [
  { value: 'pcos_pcod', label: 'PCOS / PCOD' },
  { value: 'hypothyroidism', label: 'Hypothyroidism' },
  { value: 'hyperthyroidism', label: 'Hyperthyroidism' },
  { value: 'pregnancy', label: 'Pregnancy' },
  { value: 'heart_hypertension', label: 'Heart / Hypertension' },
  { value: 'diabetes_insulin', label: 'Diabetes / Insulin' },
];

export const INJURY_OPTIONS: readonly Option<InjuryFlagValue>[] = [
  { value: 'lower_back', label: 'Lower Back' },
  { value: 'knee', label: 'Knee' },
  { value: 'shoulder', label: 'Shoulder' },
  { value: 'wrist', label: 'Wrist' },
];

export const TRACKING_OPTIONS: readonly Option<TrackingMode>[] = [
  {
    value: 'simple',
    label: 'Simple Mode',
    description:
      'Exercise checklist with Done / Skipped and an optional weight note.',
  },
  {
    value: 'pro_fractional',
    label: 'Pro Fractional Mode',
    description:
      'Set-by-set weight in 0.25 kg steps, reps, RPE and estimated 1RM.',
  },
];

export const DIET_TYPE_OPTIONS: readonly Option<DietType>[] = [
  { value: 'veg', label: 'Veg' },
  { value: 'eggetarian', label: 'Eggetarian' },
  { value: 'non_veg', label: 'Non-veg' },
];

export const KITCHEN_OPTIONS: readonly Option<KitchenSetup>[] = [
  {
    value: 'home_food',
    label: 'Home Food',
    description: 'Fresh home cooking with a fridge available.',
  },
  {
    value: 'bachelor_no_fridge',
    label: 'Bachelor / No Fridge',
    description: 'Limited cooking, no fridge, quick assembly meals.',
  },
  {
    value: 'hostel_mess',
    label: 'Hostel Mess',
    description: 'Mess meals with limited control over preparation.',
  },
];

export const MEALS_OPTIONS: readonly Option<MealsPerDay>[] = [
  { value: 3, label: '3 meals' },
  { value: 4, label: '4 meals' },
];

export const BUDGET_OPTIONS: readonly Option<BudgetTier>[] = [
  { value: 'budget', label: 'Budget' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'flexible', label: 'Flexible' },
];

export const ALLERGY_OPTIONS: readonly Option<AllergyFlag>[] = [
  { value: 'milk', label: 'Milk / Dairy' },
  { value: 'peanut', label: 'Peanut' },
  { value: 'tree_nut', label: 'Tree Nuts' },
  { value: 'soy', label: 'Soy' },
  { value: 'gluten', label: 'Gluten / Wheat' },
  { value: 'egg', label: 'Egg' },
  { value: 'fish', label: 'Fish / Shellfish' },
];
