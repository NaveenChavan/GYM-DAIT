import { useState } from 'react';
import { Edit, Trash2 } from 'lucide-react';
import type { WorkoutExercise } from '@coachos/shared';
import { METHOD_LABELS } from './ExerciseEditorForm';
import { ExerciseEditorForm } from './ExerciseEditorForm';

/** Inline editor for a single exercise row. */

export function ExerciseEditor({
  exercise,
  dayIndex,
  allExercises,
  onChange,
  onDelete,
}: {
  exercise: WorkoutExercise;
  dayIndex: number;
  allExercises: readonly WorkoutExercise[];
  onChange: (exerciseId: string, patch: Partial<WorkoutExercise>) => void;
  onDelete: (exerciseId: string) => void;
}) {
  const [editing, setEditing] = useState(false);

  if (!editing) {
    return (
      <div className="rounded-xl border border-gym-border bg-gym-surface-elevated p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="shrink-0 font-mono text-xs text-gym-text-dim">
              #{exercise.order}
            </span>
            <span className="font-medium truncate">{exercise.name}</span>
            <span className="badge badge-primary">
              {METHOD_LABELS[exercise.method]}
            </span>
            <span className="text-[11px] text-gym-text-dim">
              {exercise.sets}×{exercise.repRange} @ RPE {exercise.targetRpe}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="btn-ghost h-8 w-8 !p-0"
              aria-label="Edit exercise"
            >
              <Edit className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(exercise.exerciseId)}
              className="btn-ghost h-8 w-8 !p-0 text-gym-danger"
              aria-label="Remove exercise"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-gym-text-dim">
          {exercise.shortCue}
        </p>
      </div>
    );
  }

  return (
    <ExerciseEditorForm
      exercise={exercise}
      onSave={(patch) => onChange(exercise.exerciseId, patch)}
      onCancel={() => setEditing(false)}
    />
  );
}
