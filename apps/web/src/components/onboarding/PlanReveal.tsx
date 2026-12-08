import {
  CheckCircle2,
  Flame,
  ShieldAlert,
  Sparkles,
  Utensils,
} from 'lucide-react';
import type { OnboardingResponse } from '../../lib/apiTypes';

export type CoachLinkOutcome =
  | { status: 'sent'; coachName: string }
  | { status: 'failed'; message: string };

function formatMethod(method: string): string {
  return method.replace(/_/g, ' ').toUpperCase();
}

/**
 * Instant plan reveal. Renders the deterministic split, macro targets and
 * Indian meal blueprint returned by the onboarding API.
 */

export function PlanReveal({
  result,
  coachOutcome,
  onContinue,
}: {
  result: OnboardingResponse;
  coachOutcome: CoachLinkOutcome | null;
  onContinue: () => void;
}) {
  const dietPlan = result.dietPlan;
  const target = dietPlan?.dailyTarget ?? null;
  const profile = result.profile;
  const pendingCoach = result.approvalStatus === 'draft_pending_coach';

  return (
    <div className="animate-fade-in space-y-5 pb-8">
      <div className="space-y-2 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gym-success/15">
          <CheckCircle2 className="h-8 w-8 text-gym-success" />
        </div>
        <h1 className="text-2xl font-semibold">Your plan is ready</h1>
        <p className="mx-auto max-w-md text-sm leading-relaxed text-gym-text-muted">
          {pendingCoach
            ? 'Your coach can review and edit this draft. You can start training immediately.'
            : 'Built from your answers with deterministic training and nutrition math.'}
        </p>
        <span
          className={`badge ${
            pendingCoach ? 'badge-warning' : 'badge-success'
          }`}
        >
          {pendingCoach ? 'Draft pending coach' : 'Auto-active'}
        </span>
      </div>

      {coachOutcome ? (
        <div
          className={`rounded-xl border p-3 text-sm ${
            coachOutcome.status === 'sent'
              ? 'border-gym-info/40 bg-gym-info/10 text-gym-info'
              : 'border-gym-warning/40 bg-gym-warning/10 text-gym-warning'
          }`}
        >
          {coachOutcome.status === 'sent'
            ? `Link request sent to ${coachOutcome.coachName}. They will see it in their coach dashboard.`
            : `Your plan is saved, but the coach request failed: ${coachOutcome.message}`}
        </div>
      ) : null}

      {target && dietPlan ? (
        <section className="card space-y-3">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-gym-primary" />
            <h2 className="font-semibold">Daily nutrition targets</h2>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: 'Calories', value: target.calories, unit: 'kcal' },
              { label: 'Protein', value: target.proteinG, unit: 'g' },
              { label: 'Carbs', value: target.carbsG, unit: 'g' },
              { label: 'Fats', value: target.fatsG, unit: 'g' },
              { label: 'Fiber', value: target.fiberG, unit: 'g' },
              {
                label: 'TDEE',
                value: profile?.tdeeKcal ?? target.calories,
                unit: 'kcal',
              },
            ].map((macro) => (
              <div
                key={macro.label}
                className="rounded-xl bg-gym-surface-elevated px-3 py-2 text-center"
              >
                <p className="font-mono text-lg font-semibold text-gym-primary">
                  {macro.value}
                </p>
                <p className="text-[11px] text-gym-text-dim">
                  {macro.label} · {macro.unit}
                </p>
              </div>
            ))}
          </div>
          {profile ? (
            <p className="text-xs text-gym-text-dim">
              BMR {profile.bmrKcal} kcal · TDEE {profile.tdeeKcal} kcal ·{' '}
              {profile.medicalSafetyMode === 'standard'
                ? 'Standard safety mode'
                : 'Modified recovery safety mode'}
            </p>
          ) : null}
          {dietPlan.lowGiMode ? (
            <span className="badge badge-primary">Low-GI mode enabled</span>
          ) : null}
        </section>
      ) : (
        <section className="card space-y-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-gym-warning" />
            <h2 className="font-semibold">Nutrition guidance paused</h2>
          </div>
          <p className="text-sm text-gym-text-muted">
            No diet plan is generated during pregnancy. Please follow your
            doctor or registered dietitian for nutrition guidance.
          </p>
        </section>
      )}

      {result.workoutPlan.safetyBanner ? (
        <div className="flex items-start gap-2 rounded-xl border border-gym-warning/40 bg-gym-warning/10 p-3 text-sm text-gym-warning">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{result.workoutPlan.safetyBanner}</p>
        </div>
      ) : null}

      <section className="card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-gym-primary" />
            <h2 className="font-semibold">Training split</h2>
          </div>
          <span className="badge badge-primary">
            {result.workoutPlan.days.length} days
          </span>
        </div>
        <p className="text-sm font-medium">{result.workoutPlan.splitName}</p>
        <div className="space-y-2">
          {result.workoutPlan.days.map((day) => (
            <div
              key={day.dayIndex}
              className="rounded-xl border border-gym-border bg-gym-surface-elevated p-3"
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-medium">{day.dayTitle}</p>
                <p className="shrink-0 text-[11px] text-gym-text-dim">
                  ~{day.estimatedMinutes} min
                </p>
              </div>
              <ul className="mt-2 space-y-1.5">
                {day.exercises.map((exercise) => (
                  <li
                    key={exercise.exerciseId}
                    className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-gym-text-muted"
                  >
                    <span className="font-medium text-gym-text">
                      {exercise.name}
                    </span>
                    <span>
                      {exercise.sets} × {exercise.repRange} @ RPE{' '}
                      {exercise.targetRpe}
                    </span>
                    <span className="badge bg-gym-border/60 text-[10px] text-gym-text-muted">
                      {formatMethod(exercise.method)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {dietPlan ? (
        <section className="card space-y-3">
          <div className="flex items-center gap-2">
            <Utensils className="h-4 w-4 text-gym-primary" />
            <h2 className="font-semibold">Meal blueprint</h2>
          </div>
          <p className="text-sm text-gym-text-muted">
            {dietPlan.coachingSummary}
          </p>
          <div className="space-y-2">
            {dietPlan.meals.map((meal) => (
              <div
                key={meal.mealSlot}
                className="rounded-xl border border-gym-border bg-gym-surface-elevated p-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-medium">{meal.slotLabel}</p>
                  <p className="shrink-0 text-[11px] text-gym-text-dim">
                    {meal.primary.calories} kcal · {meal.primary.proteinG} g
                    protein
                  </p>
                </div>
                <p className="mt-1 text-xs text-gym-text-muted">
                  {meal.primary.label}
                </p>
                <p className="mt-1 text-[11px] text-gym-text-dim">
                  {meal.primary.items
                    .map((item) => `${item.foodId} ${item.gramsOrUnits}`)
                    .join(' · ')}
                  {' · '}
                  {meal.swaps.length} swaps
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <button
        type="button"
        onClick={onContinue}
        className="btn-primary min-h-12 w-full text-base"
      >
        Go to dashboard
      </button>
      <p className="text-center text-[11px] leading-relaxed text-gym-text-dim">
        General fitness and nutrition guidance only — not medical advice. You
        can edit your profile or unlink a coach at any time.
      </p>
    </div>
  );
}
