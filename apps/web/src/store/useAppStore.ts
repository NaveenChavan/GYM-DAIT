import { create } from 'zustand';
import {
  clearAuthToken,
  getAuthToken,
  setAuthToken,
} from '../lib/apiClient';
import type {
  ActiveCoachSummary,
  AuthTier,
  AuthUserView,
  MeResponse,
  TierLimits,
} from '../lib/apiTypes';
import { wipeAllTables } from '../db/localDb';

/**
 * Global session, connectivity and UI-mode state.
 * Source of truth: docs/03_SYSTEM_ARCHITECTURE.md §2 and Task 3.1.
 *
 * `logout()` is the only place that wipes IndexedDB, and it wipes before
 * clearing the JWT so private health/workout data never survives a sign-out.
 */

export type AppMode = 'personal' | 'coach';

const USER_STORAGE_KEY = 'coachos_user';
const PROFILE_STORAGE_KEY = 'coachos_has_profile';

const TIERS: readonly AuthTier[] = [
  'free',
  'pro_solo',
  'coach_free',
  'coach_pro',
  'coach_studio',
];

interface AppState {
  user: AuthUserView | null;
  token: string | null;
  isOnline: boolean;
  isBootstrapped: boolean;
  mode: AppMode;
  activeDayIndex: number;
  hasProfile: boolean;
  activeCoach: ActiveCoachSummary | null;
  tierLimits: TierLimits | null;
  setSession: (user: AuthUserView, token: string) => void;
  setMe: (me: MeResponse) => void;
  setBootstrapped: (isBootstrapped: boolean) => void;
  setHasProfile: (hasProfile: boolean) => void;
  setOnline: (isOnline: boolean) => void;
  setMode: (mode: AppMode) => void;
  setActiveDayIndex: (dayIndex: number) => void;
  logout: () => Promise<void>;
}

function readStoredUser(): AuthUserView | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<AuthUserView>;
    if (
      typeof parsed.id !== 'string' ||
      typeof parsed.name !== 'string' ||
      typeof parsed.email !== 'string' ||
      (parsed.role !== 'client' && parsed.role !== 'coach') ||
      typeof parsed.tier !== 'string' ||
      !TIERS.includes(parsed.tier as AuthTier)
    ) {
      return null;
    }
    return parsed as AuthUserView;
  } catch {
    return null;
  }
}

function readStoredHasProfile(): boolean {
  try {
    return localStorage.getItem(PROFILE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function persistUser(user: AuthUserView | null): void {
  try {
    if (user) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_STORAGE_KEY);
    }
  } catch {
    // Storage can be unavailable in private mode; the in-memory session works.
  }
}

const storedToken = getAuthToken();
const storedUser = storedToken ? readStoredUser() : null;

export const useAppStore = create<AppState>((set, get) => ({
  user: storedUser,
  token: storedUser ? storedToken : null,
  isOnline:
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  isBootstrapped: storedUser === null,
  mode: 'personal',
  activeDayIndex: 1,
  hasProfile: storedUser ? readStoredHasProfile() : false,
  activeCoach: null,
  tierLimits: null,

  setSession: (user, token) => {
    setAuthToken(token);
    persistUser(user);
    set({
      user,
      token,
      isBootstrapped: false,
      hasProfile: false,
      activeCoach: null,
      tierLimits: null,
    });
  },

  setMe: (me) => {
    persistUser(me.user);
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, String(me.hasProfile));
    } catch {
      // Ignore storage failures.
    }
    set({
      user: me.user,
      hasProfile: me.hasProfile,
      activeCoach: me.activeCoach,
      tierLimits: me.tierLimits,
      isBootstrapped: true,
    });
  },

  setBootstrapped: (isBootstrapped) => set({ isBootstrapped }),

  setHasProfile: (hasProfile) => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, String(hasProfile));
    } catch {
      // Ignore storage failures.
    }
    set({ hasProfile });
  },

  setOnline: (isOnline) => set({ isOnline }),

  setMode: (mode) => {
    const user = get().user;
    set({ mode: user?.role === 'coach' ? mode : 'personal' });
  },

  setActiveDayIndex: (activeDayIndex) => set({ activeDayIndex }),

  logout: async () => {
    try {
      await wipeAllTables();
    } finally {
      clearAuthToken();
      persistUser(null);
      try {
        localStorage.removeItem(PROFILE_STORAGE_KEY);
      } catch {
        // Ignore storage failures.
      }
      set({
        user: null,
        token: null,
        mode: 'personal',
        activeDayIndex: 1,
        hasProfile: false,
        activeCoach: null,
        tierLimits: null,
        isBootstrapped: true,
      });
    }
  },
}));
