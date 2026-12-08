import type {
  DietPlanJSON,
  OnboardingInput,
  TrainingMethod,
  WorkoutPlanJSON,
} from '@coachos/shared';

/**
 * Response shapes for the web client. These mirror the API serializers and
 * are validated with Zod in `apiSchemas.ts` before any component sees them.
 */

export type AuthRole = 'client' | 'coach';
export type AuthTier =
  | 'free'
  | 'pro_solo'
  | 'coach_free'
  | 'coach_pro'
  | 'coach_studio';

export interface AuthUserView {
  id: string;
  name: string;
  email: string;
  phoneWhatsapp: string | null;
  role: AuthRole;
  coachCode: string | null;
  tier: AuthTier;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUserView;
}

export interface ActiveCoachSummary {
  id: string;
  name: string;
  email: string;
  coachCode: string | null;
  phoneWhatsapp: string | null;
}

export interface TierLimits {
  maxClients: number | null;
  betaFreeUnlock: boolean;
}

export interface MeResponse {
  user: AuthUserView;
  activeCoach: ActiveCoachSummary | null;
  hasProfile: boolean;
  activeClientCount: number | null;
  tierLimits: TierLimits;
}

export interface ProfileView {
  userId: string;
  gender: 'male' | 'female' | 'other';
  age: number;
  heightCm: number;
  weightKg: number;
  goal:
    | 'fat_loss'
    | 'hypertrophy'
    | 'recomp'
    | 'powerlifting_sbd'
    | 'general_strength';
  experienceLevel: 'beginner' | 'intermediate' | 'advanced';
  daysPerWeek: number;
  sessionMinutes: number;
  equipment:
    | 'full_commercial_gym'
    | 'basic_free_weights'
    | 'home_dumbbells';
  trackingMode: 'simple' | 'pro_fractional';
  priorityMuscles: readonly string[];
  healthConditions: readonly string[];
  injuryFlags: readonly string[];
  allergyFlags: readonly (
    | 'milk'
    | 'peanut'
    | 'tree_nut'
    | 'soy'
    | 'gluten'
    | 'egg'
    | 'fish'
  )[];
  medicalDisclaimerAccepted: boolean;
  medicalSafetyMode: 'standard' | 'modified_recovery' | 'restricted_general';
  dietType: 'veg' | 'eggetarian' | 'non_veg';
  jainDiet: boolean;
  kitchenSetup: 'home_food' | 'bachelor_no_fridge' | 'hostel_mess';
  mealsPerDay: number;
  budgetTier: 'budget' | 'moderate' | 'flexible';
  bmrKcal: number;
  tdeeKcal: number;
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatsG: number;
  targetFiberG: number;
  updatedAt: string;
}

export interface GhostWeight {
  weightKg: number;
  reps: number;
  loggedAt: string;
}

export interface WorkoutPlanEnvelope {
  id: string;
  version: number;
  approvalStatus: string;
  splitName: string;
  currentWeek: number;
  isDeloadWeek: boolean;
  coachingNotes: string | null;
  plan: WorkoutPlanJSON;
}

export interface DietPlanEnvelope {
  id: string;
  approvalStatus: string;
  lowGiMode: boolean;
  plan: DietPlanJSON;
}

export interface ActivePlansResponse {
  profile: ProfileView | null;
  workoutPlan: WorkoutPlanEnvelope | null;
  dietPlan: DietPlanEnvelope | null;
  activeCoach: ActiveCoachSummary | null;
  lastWeightsByExercise: Record<string, GhostWeight>;
}

export interface OnboardingResponse {
  profile: ProfileView | null;
  workoutPlan: WorkoutPlanJSON;
  dietPlan: DietPlanJSON | null;
  planIds: { workoutPlanId: string; dietPlanId: string | null };
  approvalStatus: 'auto_active' | 'draft_pending_coach';
  dietSource: string;
  dietFallbackReason: string | null;
}

export interface CoachLinkRequestView {
  request: {
    id: string;
    status: 'pending' | 'active' | 'rejected' | 'removed';
    requestedAt: string;
    updatedAt: string;
    coach: {
      id: string;
      name: string;
      coachCode: string | null;
    };
  };
}

export type OnboardingPayload = OnboardingInput;

export interface HistorySetLog {
  id: string;
  exerciseId: string;
  methodUsed: TrainingMethod;
  setNumber: number;
  weightKg: number | null;
  reps: number | null;
  rpe: number | null;
  estimated1rm: number | null;
  isCompleted: boolean;
  loggedAt: string;
}

export interface HistorySession {
  id: string;
  logDate: string;
  dayIndex: number;
  isLowEnergyMode: boolean;
  status: 'in_progress' | 'completed' | 'skipped';
  durationMinutes: number | null;
  sessionNotes: string | null;
  sets: HistorySetLog[];
}

export interface E1rmPoint {
  date: string;
  e1rm: number;
}

export interface E1rmSeries {
  exerciseId: string;
  points: E1rmPoint[];
}

export interface BodyweightPoint {
  date: string;
  weightKg: number;
  rolling7DayAvg: number;
}

export interface AdherenceSummary {
  windowDays: number;
  workoutsCompleted: number;
  workoutsPlanned: number;
  workoutPercent: number | null;
  mealsLogged: number;
  mealsPlanned: number;
  dietPercent: number | null;
}

export interface HistoryResponse {
  windowDays: number;
  sessions: HistorySession[];
  e1rmSeries: E1rmSeries[];
  bodyweight: BodyweightPoint[];
  adherence: AdherenceSummary;
  serverTimestamp: string;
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

export interface ProgressionResponse {
  shouldDeload: boolean;
  deloadActive: boolean;
  calendarDeloadDue: boolean;
  stallDetected: boolean;
  stalledExerciseIds: string[];
  ignoredLowEnergySessions: number;
  reasons: string[];
  targets: ProgressionTarget[];
  deload: {
    setsMultiplier: number;
    rpeCap: number;
    weightMultiplier: number;
    note: string;
  };
  windowDays: number;
  sessionsConsidered: number;
}
