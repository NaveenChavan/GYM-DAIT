import { apiRequest } from './apiClient';
import {
  ClientInspectorResponseSchema,
  DietPlanPushResponseSchema,
  UnlinkClientResponseSchema,
  WorkoutPlanPushResponseSchema,
} from './coachSchemas';
import type {
  ClientInspectorResponse,
  DietPlanPushResponse,
  UnlinkClientResponse,
  WorkoutPlanPushResponse,
} from './coachTypes';

/** Client inspector reads and coach write actions. */

export function fetchClientInspector(clientId: string): Promise<ClientInspectorResponse> {
  return apiRequest<ClientInspectorResponse>(`/api/coach/clients/${clientId}`, {
    schema: ClientInspectorResponseSchema,
  });
}

export function pushCoachWorkoutPlan(
  clientId: string,
  plan: any,
  coachingNotes: string | null,
): Promise<WorkoutPlanPushResponse> {
  return apiRequest<WorkoutPlanPushResponse>(
    `/api/coach/clients/${clientId}/workout-plan`,
    {
      method: 'PUT',
      body: { plan, coachingNotes },
      schema: WorkoutPlanPushResponseSchema,
    },
  );
}

export function pushCoachDietPlan(
  clientId: string,
  plan: any,
): Promise<DietPlanPushResponse> {
  return apiRequest<DietPlanPushResponse>(
    `/api/coach/clients/${clientId}/diet-plan`,
    {
      method: 'PUT',
      body: { plan },
      schema: DietPlanPushResponseSchema,
    },
  );
}

export function unlinkCoachClient(
  clientId: string,
): Promise<UnlinkClientResponse> {
  return apiRequest<UnlinkClientResponse>(
    `/api/coach/unlink`,
    {
      method: 'POST',
      body: { clientId },
      schema: UnlinkClientResponseSchema,
    },
  );
}
