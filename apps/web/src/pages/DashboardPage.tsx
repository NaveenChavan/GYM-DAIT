import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Dumbbell,
  Flame,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserRound,
  Utensils,
  WifiOff,
} from 'lucide-react';
import { useActivePlans } from '../hooks/useActivePlans';
import { useAppStore } from '../store/useAppStore';

function approvalLabel(status: string): string {
  if (status === 'coach_approved') {
    return 'Coach approved';
  }
  if (status === 'draft_pending_coach') {
    return 'Pending coach review';
  }
  return 'Auto-active';
}

/** Today's overview: coach banner, targets, today's workout and meals. */

export function DashboardPage() {
  const user = useAppStore((state) => state.user);
  const activeDayIndex = useAppStore((state) => state.activeDayIndex);
  const { data, loading, error, fromCache, reload } = useActivePlans();

  const profile = data?.profile ?? null;
  const workoutPlan = data?.workoutPlan ?? null;
  const dietPlan = data?.dietPlan ?? null;
  const activeCoach = data?.activeCoach ?? null;
  const target = dietPlan?.plan.dailyTarget ?? null;
  const days = workoutPlan?.plan.days ?? [];
  const activeDay =
    days.find((day) => day.dayIndex === activeDayIndex) ?? days[0] ?? null;

  return (
    <section className="space-y-4">
      <div>
        <p className="text-sm text-gym-text-muted">Today</p>
        <h1 className="text-2xl font-semibold">
          {user ? `Welcome back, ${user.name.split(' ')[0]}` : 'Welcome'}
        </h1>
      </div>

      {fromCache ? (
        <div className="flex items-center gap-2 rounded-xl border border-gym-warning/40 bg-gym-warning/10 px-3 py-2 text-xs text-gym-warning">
          <WifiOff className="h-4 w-4 shrink-0" />
          Offline — showing your last synced plan. Logs will sync when you
          reconnect.
        </div>
      ) : null}

      {activeCoach ? (
        <div className="card flex items-center gap-3 border-gym-info/40 bg-gym-info/5">
          <UserRound className="h-5 w-5 shrink-0 text-gym-info" />
          <div>
            <p className="text-sm font-medium">
              Coached by {activeCoach.name}
            </p>
            <p className="text-xs text-gym-text-dim">
              Your coach can review logs, edit plans and follow up on WhatsApp.
            </p>
          </div>
        </div>
      ) : null}

      {workoutPlan?.plan.safetyBanner ? (
        <div className="flex items-start gap-2 rounded-xl border border-gym-warning/40 bg-gym-warning/10 p-3 text-sm text-gym-warning">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{workoutPlan.plan.safetyBanner}</p>
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          <div className="card h-28 animate-pulse bg-gym-surface" />
          <div className="card h-40 animate-pulse bg-gym-surface" />
        </div>
      ) : null}

      {!loading && error ? (
        <div className="card space-y-3">
          <p className="text-sm text-gym-danger">{error}</p>
          <button
            type="button"
            className="btn-secondary"
            onClick={reload}
          >
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
        </div>
      ) : null}

      {!loading && !error && !workoutPlan ? (
        <div className="card space-y-3">
          <p className="text-sm text-gym-text-muted">
            Your plan has not been generated yet.
          </p>
          <Link to="/onboarding" className="btn-primary">
            Complete onboarding
          </Link>
        </div>
      ) : null}

      {!loading && !error && workoutPlan ? (
        <>
          <div className="card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-gym-primary" />
                <h2 className="font-medium">Daily targets</h2>
              </div>
              <span
                className={`badge ${
                  workoutPlan.approvalStatus === 'draft_pending_coach'
                    ? 'badge-warning'
                    : 'badge-success'
                }`}
              >
                {approvalLabel(workoutPlan.approvalStatus)}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-gym-surface-elevated px-3 py-2 text-center">
                <p className="font-mono text-lg font-semibold text-gym-primary">
                  {target?.calories ?? profile?.targetCalories ?? '—'}
                </p>
                <p className="text-[11px] text-gym-text-dim">kcal</p>
              </div>
              <div className="rounded-xl bg-gym-surface-elevated px-3 py-2 text-center">
                <p className="font-mono text-lg font-semibold text-gym-primary">
                  {target?.proteinG ?? profile?.targetProteinG ?? '—'}
                </p>
                <p className="text-[11px] text-gym-text-dim">protein g</p>
              </div>
              <div className="rounded-xl bg-gym-surface-elevated px-3 py-2 text-center">
                <p className="font-mono text-lg font-semibold text-gym-primary">
                  {profile?.targetFiberG ?? target?.fiberG ?? '—'}
                </p>
                <p className="text-[11px] text-gym-text-dim">fiber g</p>
              </div>
            </div>
            <p className="text-xs text-gym-text-dim">
              {workoutPlan.splitName} · v{workoutPlan.version} ·{' '}
              {workoutPlan.isDeloadWeek ? 'Deload week' : 'Building week'}
            </p>
          </div>

          <div className="card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Dumbbell className="h-4 w-4 text-gym-primary" />
                <h2 className="font-medium">Today&apos;s workout</h2>
              </div>
              <span className="badge badge-primary">
                Day {activeDay?.dayIndex ?? 1}
              </span>
            </div>
            {activeDay ? (
              <>
                <div>
                  <p className="font-medium">{activeDay.dayTitle}</p>
                  <p className="text-xs text-gym-text-dim">
                    ~{activeDay.estimatedMinutes} min ·{' '}
                    {activeDay.exercises.length} exercises
                  </p>
                </div>
                <ul className="space-y-1.5">
                  {activeDay.exercises.slice(0, 3).map((exercise) => (
                    <li
                      key={exercise.exerciseId}
                      className="flex items-baseline justify-between gap-2 text-sm"
                    >
                      <span className="text-gym-text-muted">
                        {exercise.name}
                      </span>
                      <span className="shrink-0 font-mono text-xs text-gym-text-dim">
                        {exercise.sets} × {exercise.repRange}
                      </span>
                    </li>
                  ))}
                </ul>
                {activeDay.exercises.length > 3 ? (
                  <p className="text-xs text-gym-text-dim">
                    +{activeDay.exercises.length - 3} more exercises
                  </p>
                ) : null}
                <Link
                  to="/workout"
                  className="btn-primary min-h-11 w-full"
                >
                  Open workout
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            ) : null}
          </div>

          <div className="card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Utensils className="h-4 w-4 text-gym-primary" />
                <h2 className="font-medium">Today&apos;s meals</h2>
              </div>
              {dietPlan?.lowGiMode ? (
                <span className="badge badge-primary">Low-GI</span>
              ) : null}
            </div>
            <p className="text-xs text-gym-text-dim">
              {dietPlan?.plan.meals.length ?? 0} meals ·{' '}
              {target?.calories ?? 0} kcal · {target?.proteinG ?? 0} g protein
            </p>
            <Link to="/diet" className="btn-secondary min-h-11 w-full">
              Open diet tracker
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </>
      ) : null}

      <div className="flex items-start gap-2 rounded-xl border border-gym-border bg-gym-surface px-3 py-2 text-[11px] leading-relaxed text-gym-text-dim">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gym-success" />
        General fitness and nutrition guidance only. Not medical advice,
        diagnosis or treatment.
      </div>
    </section>
  );
}
