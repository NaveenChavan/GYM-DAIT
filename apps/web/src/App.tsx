import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { startSyncWorker } from './db/localDb';
import { ApiError } from './lib/apiClient';
import { fetchMe } from './lib/session';
import { AuthPage } from './pages/AuthPage';
import { CoachClientDetailPage } from './pages/CoachClientDetailPage';
import { CoachDashboardPage } from './pages/CoachDashboardPage';
import { DashboardPage } from './pages/DashboardPage';
import { DietTrackerPage } from './pages/DietTrackerPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { ProgressPage } from './pages/ProgressPage';
import { WorkoutLoggerPage } from './pages/WorkoutLoggerPage';
import { useAppStore } from './store/useAppStore';

/** Validate the persisted JWT once per session; fall back to cache offline. */
function useSessionBootstrap() {
  const token = useAppStore((state) => state.token);
  const setMe = useAppStore((state) => state.setMe);
  const setBootstrapped = useAppStore((state) => state.setBootstrapped);
  const logout = useAppStore((state) => state.logout);

  useEffect(() => {
    if (!token) {
      setBootstrapped(true);
      return;
    }
    let cancelled = false;

    async function bootstrap() {
      try {
        const me = await fetchMe();
        if (!cancelled) {
          setMe(me);
        }
      } catch (caught) {
        if (cancelled) {
          return;
        }
        if (
          caught instanceof ApiError &&
          (caught.status === 401 || caught.status === 403)
        ) {
          await logout();
        } else {
          // Offline or API unreachable: keep the persisted session and cache.
          setBootstrapped(true);
        }
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [token, setMe, setBootstrapped, logout]);
}

function useConnectivity() {
  const setOnline = useAppStore((state) => state.setOnline);

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    setOnline(navigator.onLine);
    const stopSyncWorker = startSyncWorker();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      stopSyncWorker();
    };
  }, [setOnline]);
}

function ProtectedApp() {
  const user = useAppStore((state) => state.user);
  const hasProfile = useAppStore((state) => state.hasProfile);

  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  if (!hasProfile) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/workout" element={<WorkoutLoggerPage />} />
        <Route path="/diet" element={<DietTrackerPage />} />
        <Route path="/progress" element={<ProgressPage />} />
        <Route path="/coach" element={<CoachDashboardPage />} />
        <Route path="/coach/clients/:clientId" element={<CoachClientDetailPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

function OnboardingRoute() {
  const user = useAppStore((state) => state.user);
  const hasProfile = useAppStore((state) => state.hasProfile);

  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  if (hasProfile) {
    return <Navigate to="/" replace />;
  }
  return <OnboardingPage />;
}

function Splash() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gym-bg">
      <div className="flex items-center gap-2 text-gym-text-muted">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-gym-primary" />
        Loading CoachOS…
      </div>
    </div>
  );
}

function App() {
  const isBootstrapped = useAppStore((state) => state.isBootstrapped);
  useSessionBootstrap();
  useConnectivity();

  if (!isBootstrapped) {
    return <Splash />;
  }

  return (
    <Routes>
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/onboarding" element={<OnboardingRoute />} />
      <Route path="/*" element={<ProtectedApp />} />
    </Routes>
  );
}

export default App;
