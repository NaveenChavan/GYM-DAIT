import { useCallback, useEffect, useState } from 'react';
import { fetchClientInspector } from '../lib/coachInspector';
import type { ClientInspectorResponse } from '../lib/coachTypes';

/**
 * Client inspector state: reads the full client record from the coach's API.
 */

export function useClientInspector(clientId: string | null) {
  const [data, setData] = useState<ClientInspectorResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!clientId) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setData(await fetchClientInspector(clientId));
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Could not load this client.',
      );
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    void load();
  }, [load]);

  return {
    data,
    loading,
    error,
    reload: load,
  };
}
