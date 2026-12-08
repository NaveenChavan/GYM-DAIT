import { useEffect, useState } from 'react';
import { ApiError, isOfflineError } from '../lib/apiClient';
import type { HistoryResponse, ProgressionResponse } from '../lib/apiTypes';
import { fetchHistory, fetchProgression } from '../lib/progress';
import { cacheValue, readCachedValue } from '../db/localDb';

/**
 * Progress hydration: history + deload evaluation from D1, cached in Dexie
 * so the Progress screen still renders the last snapshot offline.
 */

export interface ProgressState {
  history: HistoryResponse | null;
  progression: ProgressionResponse | null;
  loading: boolean;
  error: string | null;
  fromCache: boolean;
  reload: () => void;
}

async function readCache(): Promise<{
  history: HistoryResponse | null;
  progression: ProgressionResponse | null;
}> {
  const [history, progression] = await Promise.all([
    readCachedValue<HistoryResponse>('history'),
    readCachedValue<ProgressionResponse>('progression'),
  ]);
  return { history, progression };
}

function isOffline(caught: unknown): boolean {
  return (
    isOfflineError(caught) ||
    (caught instanceof ApiError &&
      (caught.status === 0 || caught.code === 'NETWORK_ERROR'))
  );
}

export function useProgress(): ProgressState {
  const [nonce, setNonce] = useState(0);
  const [history, setHistory] = useState<HistoryResponse | null>(null);
  const [progression, setProgression] = useState<ProgressionResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [nextHistory, nextProgression] = await Promise.all([
          fetchHistory(30),
          fetchProgression(),
        ]);
        if (cancelled) {
          return;
        }
        setHistory(nextHistory);
        setProgression(nextProgression);
        setFromCache(false);
        try {
          await Promise.all([
            cacheValue('history', nextHistory),
            cacheValue('progression', nextProgression),
          ]);
        } catch {
          // A blocked IndexedDB must not break online hydration.
        }
      } catch (caught) {
        if (cancelled) {
          return;
        }
        if (isOffline(caught)) {
          const cached = await readCache();
          if (cancelled) {
            return;
          }
          if (cached.history || cached.progression) {
            setHistory(cached.history);
            setProgression(cached.progression);
            setFromCache(true);
          } else {
            setError('No cached progress is available offline yet.');
          }
        } else {
          setError(
            caught instanceof Error
              ? caught.message
              : 'Could not load your progress.',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [nonce]);

  return {
    history,
    progression,
    loading,
    error,
    fromCache,
    reload: () => setNonce((value) => value + 1),
  };
}
