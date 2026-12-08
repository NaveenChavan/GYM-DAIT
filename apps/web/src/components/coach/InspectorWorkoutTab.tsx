import { Dumbbell, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { EXERCISES } from '@coachos/shared';
import { useState } from 'react';
import { PlanEditorDrawer } from './PlanEditorDrawer';
import { pushCoachWorkoutPlan } from '../../lib/coachInspector';
import type { WorkoutPlanJSON } from '@coachos/shared';
import { useAppStore } from '../../store/useAppStore';

const EXERCISE_NAMES = new Map(
  EXERCISES.map((ex) => [ex.id, ex.name]),
);

const GOAL_LABEL: Record<string, string> = {
  fat_loss: 'Fat loss',
  hypertrophy: 'Hypertrophy',
  recomp: 'Recomp',
  powerlifting_sbd: 'Powerlifting (SBD)',
  general_strength: 'General strength',
};

/** Workout plan tab for the client inspector. */

export function InspectorWorkoutTab({
  workoutPlan,
  clientId,
}: {
  workoutPlan: any;
  clientId: string;
}) {
  const [workoutEditorOpen, setWorkoutEditorOpen] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleSaveWorkout = async (plan: WorkoutPlanJSON) => {
    setSavingPlan(true);
    setActionError(null);
    try {
      await pushCoachWorkoutPlan(clientId, plan, workoutPlan.coachingNotes ?? '');
      setWorkoutEditorOpen(false);
    } catch (caught) {
      setActionError(
        caught instanceof Error
          ? caught.message
          : 'Could not push the workout plan.',
      );
    } finally {
      setSavingPlan(false);
    }
  };

  if (!workoutPlan) {
    return (
      <div className="card">
        <p className="text-sm text-gym-text-muted">No active workout plan.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Dumbbell className="h-4 w-4 text-gym-primary" />
            <h2 className="font-medium">Active workout plan</h2>
          </div>
          <div className="flex items-center gap-2">
            <span className={`badge ${
              workoutPlan.approvalStatus === 'coach_approved'
                ? 'badge-success'
                : 'badge-warning'
            }`}>
              {workoutPlan.approvalStatus === 'coach_approved'
                ? 'Coach approved'
                : 'Auto-active'}
            </span>
            <button
              type="button"
              onClick={() => setWorkoutEditorOpen(true)}
              disabled={savingPlan}
              className="btn-secondary min-h-10 shrink-0 !px-3 text-xs"
            >
              Edit & Push
            </button>
          </div>
        </div>
        <p className="text-xs text-gym-text-dim">
          v{workoutPlan.version} · {workoutPlan.splitName} ·{' '}
          {workoutPlan.isDeloadWeek ? 'Deload week' : 'Building week'}
          {workoutPlan.coachingNotes
            ? ` · "${workoutPlan.coachingNotes}"`
            : ''}
        </p>
        <div className="space-y-1.5">
          {workoutPlan.plan.days.map((day: any) => (
            <details
              key={day.dayIndex}
              className="group rounded-xl border border-gym-border bg-gym-surface-elevated"
              open={workoutPlan.plan.days.length <= 2}
            >
              <summary className="flex min-h-11 cursor-pointer items-center justify-between px-3">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-gym-text-dim">
                    Day {day.dayIndex}
                  </span>
                  <span className="font-medium">{day.dayTitle}</span>
                  <span className="text-[11px] text-gym-text-dim">
                    ~{day.estimatedMinutes} min · {day.exercises.length} ex
                  </span>
                </div>
              </summary>
              <div className="space-y-1.5 px-3 pb-3">
                {day.exercises.map((ex: any) => (
                  <div
                    key={ex.exerciseId}
                    className="flex items-center justify-between gap-2 text-sm px-2 py-1.5"
                  >
                    <span className="min-w-0 truncate">
                      {ex.name}
                    </span>
                    <span className="shrink-0 font-mono text-xs text-gym-text-dim">
                      {ex.sets}×{ex.repRange} @ RPE {ex.targetRpe}
                    </span>
                  </div>
                ))}
              </div>
            </details>
          ))}
        </div>
      </div>

      {actionError ? (
        <p role="alert" className="text-xs text-gym-danger">
          {actionError}
        </p>
      ) : null}

      <PlanEditorDrawer
        plan={workoutPlan.plan}
        open={workoutEditorOpen}
        onClose={() => setWorkoutEditorOpen(false)}
        onSave={handleSaveWorkout}
        saving={savingPlan}
      />
    </div>
  );
}
