import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Utensils,
  WifiOff,
} from 'lucide-react';
import { MealCard } from '../components/diet/MealCard';
import { NutritionBars } from '../components/diet/NutritionBars';
import { UnplannedMealModal } from '../components/UnplannedMealModal';
import { consumedMacros, useDietLogs } from '../hooks/useDietLogs';
import { useActivePlans } from '../hooks/useActivePlans';
import { localIsoDate } from '../lib/workout';
import { useAppStore } from '../store/useAppStore';

/** Diet Lite: planned meals, two swaps each, unplanned meals and nudges. */

export function DietTrackerPage() {
  const user = useAppStore((state) => state.user);
  const { data, loading, error, fromCache, reload } = useActivePlans();
  const dietPlan = data?.dietPlan ?? null;
  const plan = dietPlan?.plan ?? null;
  const target = plan?.dailyTarget ?? null;
  const logDate = localIsoDate();
  const diet = useDietLogs({ clientId: user?.id ?? null, logDate });
  const [unplannedOpen, setUnplannedOpen] = useState(false);

  const consumed = consumedMacros(diet.logs);
  const latestNudge = [...diet.logs]
    .reverse()
    .find((log) => log.nudgeMessage)?.nudgeMessage;

  return (
    <section className="space-y-4">
      <div>
        <p className="text-sm text-gym-text-muted">Nutrition</p>
        <h1 className="text-2xl font-semibold">Diet</h1>
      </div>

      {fromCache ? (
        <div className="flex items-center gap-2 rounded-xl border border-gym-warning/40 bg-gym-warning/10 px-3 py-2 text-xs text-gym-warning">
          <WifiOff className="h-4 w-4 shrink-0" />
          Offline — your meals still log to this device and sync later.
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          <div className="card h-32 animate-pulse bg-gym-surface" />
          <div className="card h-40 animate-pulse bg-gym-surface" />
        </div>
      ) : null}

      {!loading && error ? (
        <div className="card space-y-3">
          <p className="text-sm text-gym-danger">{error}</p>
          <button type="button" className="btn-secondary" onClick={reload}>
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
        </div>
      ) : null}

      {!loading && !error && !plan ? (
        <div className="card space-y-3">
          <p className="text-sm text-gym-text-muted">
            Your diet plan has not been generated yet.
          </p>
          <Link to="/onboarding" className="btn-primary">
            Complete onboarding
          </Link>
        </div>
      ) : null}

      {!loading && !error && plan && target ? (
        <>
          <NutritionBars
            calories={consumed.calories}
            calorieTarget={target.calories}
            proteinG={consumed.proteinG}
            proteinTarget={target.proteinG}
          />

          {latestNudge ? (
            <div className="flex items-start gap-2 rounded-xl border border-gym-primary/40 bg-gym-primary/10 px-3 py-2">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-gym-primary" />
              <p className="text-xs leading-relaxed text-gym-text">{latestNudge}</p>
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Utensils className="h-4 w-4 text-gym-primary" />
              <h2 className="font-medium">Meals</h2>
            </div>
            <button
              type="button"
              onClick={() => setUnplannedOpen(true)}
              className="btn-secondary min-h-10 !px-3 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Log unplanned
            </button>
          </div>

          {plan.lowGiMode ? (
            <p className="badge badge-primary">Low-GI mode active</p>
          ) : null}

          <div className="space-y-3">
            {plan.meals.map((meal) => (
              <MealCard
                key={meal.mealSlot}
                meal={meal}
                log={diet.logs.find((log) => log.mealSlot === meal.mealSlot)}
                saving={diet.savingSlot === meal.mealSlot}
                onSave={(status, option) => {
                  void diet.saveMeal(meal, status, option);
                }}
              />
            ))}
          </div>

          {diet.logs.some((log) => log.mealSlot === 'unplanned') ? (
            <div className="card space-y-2">
              <h2 className="font-medium">Unplanned today</h2>
              {diet.logs
                .filter((log) => log.mealSlot === 'unplanned')
                .map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <span className="text-gym-text-muted">{log.selectedLabel}</span>
                    <span className="shrink-0 font-mono text-xs text-gym-text-dim">
                      {log.caloriesKcal} kcal · {log.proteinG} g P
                    </span>
                  </div>
                ))}
            </div>
          ) : null}

          <p className="text-xs leading-relaxed text-gym-text-dim">
            {plan.coachingSummary}
          </p>

          <UnplannedMealModal
            open={unplannedOpen}
            saving={diet.savingSlot === 'unplanned'}
            onClose={() => setUnplannedOpen(false)}
            onSelect={(preset) => diet.logUnplanned(preset, target)}
          />
        </>
      ) : null}

      {diet.error ? (
        <p role="alert" className="text-xs text-gym-danger">
          {diet.error}
        </p>
      ) : null}

      <div className="flex items-start gap-2 rounded-xl border border-gym-border bg-gym-surface px-3 py-2 text-[11px] leading-relaxed text-gym-text-dim">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gym-success" />
        General nutrition guidance only. Skipping meals is never the fix — aim
        for protein first and return to your normal plan.
      </div>
    </section>
  );
}
