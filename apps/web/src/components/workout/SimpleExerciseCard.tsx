import { Check, Undo2 } from 'lucide-react';
import type { WorkoutExercise, WorkoutSetLogSync } from '@coachos/shared';
import type { GhostWeight } from '../../lib/apiTypes';
import {
  applyRecoveryRpe,
  formatRpe,
  ghostLabel,
  isExerciseComplete,
} from '../../lib/workout';
import { MethodBadge } from '../MethodBadge';

/** Simple Mode: one-tap exercise completion without set-by-set numbers. */

export function SimpleExerciseCard({
  exercise,
  logs,
  ghost,
  lowEnergy,
  saving,
  onToggle,
}: {
  exercise: WorkoutExercise;
  logs: readonly WorkoutSetLogSync[];
  ghost: GhostWeight | null;
  lowEnergy: boolean;
  saving: boolean;
  onToggle: (exercise: WorkoutExercise) => Promise<boolean>;
}) {
  const targetRpe = lowEnergy
    ? applyRecoveryRpe(exercise.targetRpe)
    : exercise.targetRpe;
  const done = isExerciseComplete(logs, exercise.exerciseId, exercise.sets);
  const lastTime = ghostLabel(ghost, lowEnergy);

  return (
    <article
      className={`card space-y-3 ${
        done ? 'border-gym-success/40 bg-gym-success/5' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-medium leading-snug">{exercise.name}</h2>
          <p className="mt-0.5 font-mono text-xs text-gym-text-dim">
            {exercise.sets} × {exercise.repRange} @ RPE {formatRpe(targetRpe)}
          </p>
        </div>
        <MethodBadge method={exercise.method} />
      </div>

      <p className="text-xs leading-relaxed text-gym-text-muted">
        {exercise.shortCue}
      </p>
      <p className="text-[11px] leading-relaxed text-gym-text-dim">
        {exercise.progressionHint}
      </p>
      {lastTime ? (
        <p className="text-[11px] text-gym-text-dim">{lastTime}</p>
      ) : null}

      <button
        type="button"
        onClick={() => void onToggle(exercise)}
        disabled={saving}
        className={`min-h-11 w-full ${
          done ? 'btn-secondary' : 'btn-primary'
        }`}
      >
        {done ? (
          <>
            <Undo2 className="h-4 w-4" />
            Undo mark
          </>
        ) : (
          <>
            <Check className="h-4 w-4" />
            Mark done
          </>
        )}
      </button>
    </article>
  );
}
