import { apiRequest } from './apiClient';
import { ActivePlansResponseSchema } from './apiSchemas';
import type { ActivePlansResponse } from './apiTypes';

/** Hydration payload shared by Today, Workout, Diet and Progress. */

export function fetchActivePlans(): Promise<ActivePlansResponse> {
  return apiRequest<ActivePlansResponse>('/api/plans/active', {
    schema: ActivePlansResponseSchema,
  });
}
