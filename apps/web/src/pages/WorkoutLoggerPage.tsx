import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Dumbbell,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { LowEnergyBanner } from '../components/LowEnergyBanner';
import { ProExerciseCard } from '../components/workout/ProExerciseCard';
import { RestTimer } from '../components/workout/RestTimer';
import { SimpleExerciseCard } from '../components/workout/SimpleExerciseCard';
import { WorkoutDayHeader } from '../components/workout/WorkoutDayHeader';
import { useActivePlans } from '../hooks/useActivePlans';
import { useWorkoutSession } from '../hooks/useWorkoutSession';
import { useAppStore } from '../store/useAppStore';

type LoggerMode = 'simple' | 'pro';

/** Offline-first dual-mode workout logger with recovery scaling. */

export function WorkoutLoggerPage() {
  const user = useAppStore((state) => state.user);
  const activeDayIndex = useAppStore((state) => state.activeDayIndex);
  const setActiveDayIndex = useAppStore((state) => state.setActiveDayIndex);
  const { data, loading, error, fromCache, reload } = useActivePlans();

  const workoutPlan = data?.workoutPlan ?? null;
  const profile = data?.profile ?? null;
  const plan = workoutPlan?.plan ?? null;
  const firstDay = plan?.days[0] ?? null;
  const day =
    plan?.days.find((row) => row.dayIndex === activeDayIndex) ??
    firstDay ??
    null;

  const [modeOverride, setModeOverride] = useState<LoggerMode | null>(null);
  const mode: LoggerMode =
    modeOverride ?? (profile?.trackingMode === 'simple' ? 'simple' : 'pro');
  const session = useWorkoutSession({
    clientId: user?.id ?? null,
    planId: workoutPlan?.id ?? null,
    dayIndex: day?.dayIndex ?? 1,
  });
  const [restSeconds, setRestSeconds] = useState(90);
  const [restNonce, setRestNonce] = useState(0);

  useEffect(() => {
    if (
      plan &&
      firstDay &&
      !plan.days.some((row) => row.dayIndex === activeDayIndex)
    ) {
      setActiveDayIndex(firstDay.dayIndex);
    }
  }, [plan, firstDay, activeDayIndex, setActiveDayIndex]);

  function handleLogged(seconds: number) {
    setRestSeconds(seconds > 0 ? seconds : 90);
    setRestNonce((value) => value + 1);
  }

  const recoveryLabel =
    profile?.gender === 'female'
      ? 'Cycle / Low Energy Mode'
      : 'Low Energy / Recovery Day';

  return (
    <section className="space-y-4">
      <div>
        <p className="text-sm text-gym-text-muted">Training</p>
        <h1 className="text-2xl font-semibold">Workout</h1>
      </div>

      {fromCache ? (
        <div className="flex items-center gap-2 rounded-xl border border-gym-warning/40 bg-gym-warning/10 px-3 py-2 text-xs text-gym-warning">
          <WifiOff className="h-4 w-4 shrink-0" />
          Offline — using your cached plan. Every set saves to this device and
          syncs when you reconnect.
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
          <div className="card h-24 animate-pulse bg-gym-surface" />
          <div className="card h-40 animate-pulse bg-gym-surface" />
        </div>
      ) : null}

      {!loading && error && !workoutPlan ? (
        <div className="card space-y-3">
          <p className="text-sm text-gym-danger">{error}</p>
          <button type="button" className="btn-secondary" onClick={reload}>
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
        </div>
      ) : null}

      {!loading && !error && !workoutPlan ? (
        <div className="card space-y-3">
          <p className="text-sm text-gym-text-muted">
            Your workout plan has not been generated yet.
          </p>
          <Link to="/onboarding" className="btn-primary">
            Complete onboarding
          </Link>
        </div>
      ) : null}

      {!loading && workoutPlan && plan && day ? (
        <>
          <WorkoutDayHeader
            days={plan.days}
            activeDayIndex={day.dayIndex}
            onSelectDay={setActiveDayIndex}
            splitName={plan.splitName}
            day={day}
            currentWeek={workoutPlan.currentWeek}
            completed={session.session?.status === 'completed'}
          />

          <LowEnergyBanner
            active={session.isLowEnergy}
            label={recoveryLabel}
            onToggle={() => void session.toggleLowEnergy()}
            disabled={session.saving}
          />

          <div className="grid grid-cols-2 rounded-xl border border-gym-border bg-gym-surface p-1">
            {(
              [
                { value: 'simple', label: 'Simple' },
                { value: 'pro', label: 'Pro fractional' },
              ] as const
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setModeOverride(option.value)}
                aria-pressed={mode === option.value}
                className={`min-h-10 rounded-lg text-sm font-medium transition-colors ${
                  mode === option.value
                    ? 'bg-gym-primary text-gym-bg'
                    : 'text-gym-text-muted hover:text-gym-text'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {mode === 'pro' ? (
            <RestTimer seconds={restSeconds} resetKey={restNonce} />
          ) : null}

          {session.error ? (
            <p
              role="alert"
              className="rounded-xl border border-gym-danger/40 bg-gym-danger/10 px-3 py-2 text-sm text-gym-danger"
            >
              {session.error}
            </p>
          ) : null}

          {session.loading ? (
            <div className="card h-32 animate-pulse bg-gym-surface" />
          ) : (
            <div className="space-y-3">
              {day.exercises.map((exercise) =>
                mode === 'simple' ? (
                  <SimpleExerciseCard
                    key={`${day.dayIndex}-${exercise.exerciseId}`}
                    exercise={exercise}
                    logs={session.logs}
                    ghost={
                      data?.lastWeightsByExercise[exercise.exerciseId] ?? null
                    }
                    lowEnergy={session.isLowEnergy}
                    saving={session.saving}
                    onToggle={session.toggleSimpleDone}
                  />
                ) : (
                  <ProExerciseCard
                    key={`${day.dayIndex}-${exercise.exerciseId}-${
                      session.isLowEnergy ? 'low' : 'normal'
                    }`}
                    exercise={exercise}
                    logs={session.logs}
                    ghost={
                      data?.lastWeightsByExercise[exercise.exerciseId] ?? null
                    }
                    lowEnergy={session.isLowEnergy}
                    saving={session.saving}
                    onLogSet={session.logSet}
                    onLogged={handleLogged}
                  />
                ),
              )}
            </div>
          )}

          {session.logs.length > 0 ? (
            session.session?.status === 'completed' ? (
              <div className="flex items-center gap-2 rounded-xl border border-gym-success/40 bg-gym-success/10 px-3 py-3 text-sm text-gym-success">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                Workout saved. Logs stay editable and sync automatically.
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void session.finish()}
                disabled={session.saving}
                className="btn-secondary min-h-12 w-full"
              >
                <CheckCircle2 className="h-4 w-4" />
                Finish workout
              </button>
            )
          ) : null}

          <div className="flex items-start gap-2 rounded-xl border border-gym-border bg-gym-surface px-3 py-2 text-[11px] leading-relaxed text-gym-text-dim">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gym-success" />
            General fitness guidance only. Recovery mode reduces displayed
            targets but never replaces medical advice.
          </div>
        </>
      ) : null}

      {!loading && !workoutPlan && !error ? (
        <div className="card flex items-center gap-3">
          <Dumbbell className="h-5 w-5 text-gym-primary" />
          <p className="text-sm text-gym-text-muted">
            Complete onboarding to unlock your first training day.
          </p>
        </div>
      ) : null}
    </section>
  );
}
