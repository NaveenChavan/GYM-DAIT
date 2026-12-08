import { apiRequest } from './apiClient';
import {
  CoachDashboardResponseSchema,
  CoachRequestResponseSchema,
} from './coachSchemas';
import type {
  CoachDashboardResponse,
  CoachRequestResponse,
} from './coachTypes';

/** Coach dashboard reads and link-request decisions. */

export function fetchCoachDashboard(): Promise<CoachDashboardResponse> {
  return apiRequest<CoachDashboardResponse>('/api/coach/clients', {
    schema: CoachDashboardResponseSchema,
  });
}

export function respondToCoachRequest(
  requestId: string,
  action: 'accept' | 'reject',
): Promise<CoachRequestResponse> {
  return apiRequest<CoachRequestResponse>(
    `/api/coach/requests/${requestId}/respond`,
    {
      method: 'POST',
      body: { action },
      schema: CoachRequestResponseSchema,
    },
  );
}
