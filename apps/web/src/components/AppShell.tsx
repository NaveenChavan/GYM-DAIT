import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Dumbbell,
  LayoutDashboard,
  LogOut,
  TrendingUp,
  Users,
  Utensils,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

/**
 * Dark mobile-first shell with bottom navigation and the coach-only
 * Personal/Coach mode switcher. Content pages render inside `main`.
 */

const NAV_ITEMS = [
  { to: '/', label: 'Today', icon: LayoutDashboard, end: true },
  { to: '/workout', label: 'Workout', icon: Dumbbell, end: false },
  { to: '/diet', label: 'Diet', icon: Utensils, end: false },
  { to: '/progress', label: 'Progress', icon: TrendingUp, end: false },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const user = useAppStore((state) => state.user);
  const mode = useAppStore((state) => state.mode);
  const isOnline = useAppStore((state) => state.isOnline);
  const setMode = useAppStore((state) => state.setMode);
  const logout = useAppStore((state) => state.logout);
  const navigate = useNavigate();
  const isCoach = user?.role === 'coach';

  const handleSignOut = async () => {
    await logout();
    // Route guards redirect to /auth after the session is cleared. Navigating
    // here as well races the guard's one-shot <Navigate> and can blank the app.
  };

  return (
    <div className="flex min-h-screen flex-col bg-gym-bg text-gym-text">
      <header className="sticky top-0 z-40 border-b border-gym-border bg-gym-bg/95 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-2 px-4">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-gym-primary" />
            <span className="text-base font-semibold tracking-tight">
              CoachOS
            </span>
            <span
              className={`badge ${
                isOnline ? 'badge-success' : 'badge-warning'
              }`}
              title={isOnline ? 'Online' : 'Offline'}
            >
              {isOnline ? (
                <Wifi className="mr-1 h-3 w-3" />
              ) : (
                <WifiOff className="mr-1 h-3 w-3" />
              )}
              {isOnline ? 'Online' : 'Offline'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isCoach ? (
              <div
                className="flex rounded-lg border border-gym-border bg-gym-surface p-0.5"
                role="group"
                aria-label="App mode"
              >
                <button
                  type="button"
                  onClick={() => {
                    setMode('personal');
                    navigate('/');
                  }}
                  className={`min-h-8 rounded-md px-2 text-xs font-medium transition-colors ${
                    mode === 'personal'
                      ? 'bg-gym-primary text-gym-bg'
                      : 'text-gym-text-muted hover:text-gym-text'
                  }`}
                >
                  Personal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('coach');
                    navigate('/coach');
                  }}
                  className={`min-h-8 rounded-md px-2 text-xs font-medium transition-colors ${
                    mode === 'coach'
                      ? 'bg-gym-primary text-gym-bg'
                      : 'text-gym-text-muted hover:text-gym-text'
                  }`}
                >
                  Coach
                </button>
              </div>
            ) : null}

            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                aria-label="Sign out"
                title="Sign out"
                className="btn-ghost h-9 w-9 !p-0"
              >
                <LogOut className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-28 pt-4">
        {children}
      </main>

      <nav
        aria-label="Primary"
        className="safe-area-inset-bottom fixed inset-x-0 bottom-0 z-40 border-t border-gym-border bg-gym-bg/95 backdrop-blur"
      >
        <div className="mx-auto flex w-full max-w-3xl items-stretch justify-around px-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                    isActive
                      ? 'text-gym-primary'
                      : 'text-gym-text-dim hover:text-gym-text-muted'
                  }`
                }
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
          {mode === 'coach' ? (
            <NavLink
              to="/coach"
              className={({ isActive }) =>
                `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'text-gym-primary'
                    : 'text-gym-text-dim hover:text-gym-text-muted'
                }`
              }
            >
              <Users className="h-5 w-5" />
              <span>Coach</span>
            </NavLink>
          ) : null}
        </div>
      </nav>
    </div>
  );
}
