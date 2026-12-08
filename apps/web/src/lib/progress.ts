import { apiRequest } from './apiClient';
import { HistoryResponseSchema, ProgressionResponseSchema } from './apiSchemas';
import type { HistoryResponse, ProgressionResponse } from './apiTypes';

/** Trailing-window progress data and deterministic deload evaluation. */

export function fetchHistory(days = 30): Promise<HistoryResponse> {
  return apiRequest<HistoryResponse>(`/api/logs/history?days=${days}`, {
    schema: HistoryResponseSchema,
  });
}

export function fetchProgression(): Promise<ProgressionResponse> {
  return apiRequest<ProgressionResponse>('/api/plans/check-progression', {
    method: 'POST',
    schema: ProgressionResponseSchema,
  });
}
