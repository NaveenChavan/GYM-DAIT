import { useEffect, useState } from 'react';
import { ApiError, isOfflineError } from '../lib/apiClient';
import type {
  ActivePlansResponse,
  DietPlanEnvelope,
  GhostWeight,
  ProfileView,
  WorkoutPlanEnvelope,
} from '../lib/apiTypes';
import { fetchActivePlans } from '../lib/plans';
import {
  cacheActivePlans,
  readCachedValue,
} from '../db/localDb';

/**
 * Hydrate active plans from D1, caching the snapshot in Dexie. When the
 * network is unavailable the last snapshot is returned instead of an error.
 */

export interface ActivePlansState {
  data: ActivePlansResponse | null;
  loading: boolean;
  error: string | null;
  fromCache: boolean;
  reload: () => void;
}

async function readCachedPlans(): Promise<ActivePlansResponse | null> {
  const [profile, workoutPlan, dietPlan, lastWeightsByExercise] =
    await Promise.all([
      readCachedValue<ProfileView>('profile'),
      readCachedValue<WorkoutPlanEnvelope>('workoutPlan'),
      readCachedValue<DietPlanEnvelope>('dietPlan'),
      readCachedValue<Record<string, GhostWeight>>('lastWeightsByExercise'),
    ]);
  if (!profile && !workoutPlan && !dietPlan) {
    return null;
  }
  return {
    profile,
    workoutPlan,
    dietPlan,
    activeCoach: null,
    lastWeightsByExercise: lastWeightsByExercise ?? {},
  };
}

export function useActivePlans(): ActivePlansState {
  const [nonce, setNonce] = useState(0);
  const [data, setData] = useState<ActivePlansResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetchActivePlans();
        if (cancelled) {
          return;
        }
        setData(response);
        setFromCache(false);
        try {
          await cacheActivePlans({
            profile: response.profile,
            workoutPlan: response.workoutPlan,
            dietPlan: response.dietPlan,
            lastWeightsByExercise: response.lastWeightsByExercise,
          });
        } catch {
          // A full or blocked IndexedDB must not break online hydration.
        }
      } catch (caught) {
        if (cancelled) {
          return;
        }
        const offline =
          isOfflineError(caught) ||
          (caught instanceof ApiError &&
            (caught.status === 0 || caught.code === 'NETWORK_ERROR'));
        if (offline) {
          const cached = await readCachedPlans();
          if (cancelled) {
            return;
          }
          if (cached) {
            setData(cached);
            setFromCache(true);
          } else {
            setError('No cached plan is available offline yet.');
          }
        } else {
          setError(
            caught instanceof Error
              ? caught.message
              : 'Could not load your plan.',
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
    data,
    loading,
    error,
    fromCache,
    reload: () => setNonce((value) => value + 1),
  };
}
