import type {
  DietPlanJSON,
  ExperienceLevel,
  Goal,
  UserTier,
  WorkoutPlanJSON,
} from '@coachos/shared';
import type { HistoryResponse, ProfileView } from './apiTypes';

export type ComplianceStatus = 'new' | 'green' | 'yellow' | 'red';

export interface ComplianceSummary {
  status: ComplianceStatus;
  reason: string;
  linkedAt: string;
  hoursSinceLinked: number;
  windowDays: number;
  workoutsCompleted: number;
  workoutsExpected: number;
  workoutPercent: number;
  mealsLogged: number;
  mealsExpected: number;
  mealPercent: number;
  lastActivityDate: string | null;
}

export interface CoachClientProfileSummary {
  goal: Goal;
  experienceLevel: ExperienceLevel;
  daysPerWeek: number;
  sessionMinutes: number;
  mealsPerDay: number;
  healthConditions: string[];
  injuryFlags: string[];
}

export interface CoachClientSummary {
  linkId: string;
  linkedAt: string;
  client: {
    id: string;
    name: string;
    email: string;
    phoneWhatsapp: string | null;
  };
  profile: CoachClientProfileSummary | null;
  compliance: ComplianceSummary;
  whatsappUrl: string | null;
}

export interface PendingCoachRequest {
  id: string;
  requestedAt: string;
  hasProfile: boolean;
  client: {
    id: string;
    name: string;
    email: string;
    phoneWhatsapp: string | null;
  };
}

export interface CoachDashboardResponse {
  coach: {
    id: string;
    tier: UserTier;
    maxClients: number | null;
    activeClientCount: number;
    betaFreeUnlock: boolean;
  };
  pendingRequests: PendingCoachRequest[];
  activeClients: CoachClientSummary[];
}

export interface CoachRequestResponse {
  request: {
    id: string;
    status: 'active' | 'rejected';
    clientId: string;
  };
}

export interface InspectorWorkoutPlan {
  id: string;
  version: number;
  approvalStatus: string;
  splitName: string;
  currentWeek: number;
  isDeloadWeek: boolean;
  coachingNotes: string | null;
  plan: WorkoutPlanJSON;
}

export interface InspectorDietPlan {
  id: string;
  approvalStatus: string;
  lowGiMode: boolean;
  plan: DietPlanJSON;
}

export interface ClientInspectorResponse {
  linkId: string;
  linkedAt: string;
  client: {
    id: string;
    name: string;
    email: string;
    phoneWhatsapp: string | null;
  };
  profile: ProfileView | null;
  compliance: ComplianceSummary;
  workoutPlan: InspectorWorkoutPlan | null;
  dietPlan: InspectorDietPlan | null;
  history: HistoryResponse;
  whatsappUrl: string | null;
}

export interface WorkoutPlanPushResponse {
  workoutPlan: {
    id: string;
    version: number;
    approvalStatus: string;
  };
}

export interface DietPlanPushResponse {
  dietPlan: {
    id: string;
    approvalStatus: string;
  };
}

export interface UnlinkClientResponse {
  unlinked: true;
  clientId: string;
  coachId: string;
}
