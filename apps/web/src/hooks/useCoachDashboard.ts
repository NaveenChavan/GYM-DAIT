import { useCallback, useEffect, useState } from 'react';
import { fetchCoachDashboard, respondToCoachRequest } from '../lib/coach';
import type { CoachDashboardResponse } from '../lib/coachTypes';

/**
 * Coach dashboard state: pending requests, active clients and accept/reject
 * actions. A successful decision refetches the board in one round-trip.
 */

export function useCoachDashboard() {
  const [data, setData] = useState<CoachDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchCoachDashboard());
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Could not load your clients.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const respond = useCallback(
    async (requestId: string, action: 'accept' | 'reject') => {
      setRespondingId(requestId);
      setActionError(null);
      try {
        await respondToCoachRequest(requestId, action);
        setData(await fetchCoachDashboard());
        return true;
      } catch (caught) {
        setActionError(
          caught instanceof Error
            ? caught.message
            : 'Could not update this request.',
        );
        return false;
      } finally {
        setRespondingId(null);
      }
    },
    [],
  );

  return {
    data,
    loading,
    error,
    respondingId,
    actionError,
    reload: load,
    respond,
  };
}
