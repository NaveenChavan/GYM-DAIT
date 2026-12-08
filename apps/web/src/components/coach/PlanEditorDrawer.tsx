import { useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import type { WorkoutPlanJSON, WorkoutDay, WorkoutExercise } from '@coachos/shared';
import { ExerciseEditor } from './ExerciseEditor';

/** Main plan editor drawer for workouts. */

export function PlanEditorDrawer({
  plan,
  open,
  onClose,
  onSave,
  saving,
}: {
  plan: WorkoutPlanJSON;
  open: boolean;
  onClose: () => void;
  onSave: (plan: WorkoutPlanJSON) => void;
  saving: boolean;
}) {
  const [days, setDays] = useState<WorkoutDay[]>(plan.days);
  const [coachingNotes, setCoachingNotes] = useState('');

  function updateExercise(dayIndex: number, exerciseId: string, patch: Partial<WorkoutExercise>) {
    setDays((prev) =>
      prev.map((day) =>
        day.dayIndex === dayIndex
          ? {
              ...day,
              exercises: day.exercises.map((ex) =>
                ex.exerciseId === exerciseId ? { ...ex, ...patch } : ex,
              ),
            }
          : day,
      ),
    );
  }

  function removeExercise(dayIndex: number, exerciseId: string) {
    setDays((prev) =>
      prev.map((day) =>
        day.dayIndex === dayIndex
          ? {
              ...day,
              exercises: day.exercises
                .filter((ex) => ex.exerciseId !== exerciseId)
                .map((ex, idx) => ({ ...ex, order: idx + 1 })),
            }
          : day,
      ),
    );
  }

  function addExercise(dayIndex: number) {
    setDays((prev) =>
      prev.map((day) =>
        day.dayIndex === dayIndex
          ? {
              ...day,
              exercises: [
                ...day.exercises,
                {
                  order: day.exercises.length + 1,
                  exerciseId: 'barbell_bench_press',
                  name: 'Barbell Bench Press',
                  tier: 1 as const,
                  method: 'straight' as const,
                  supersetGroup: null,
                  sets: 3,
                  repRange: '5-8',
                  targetRpe: 7.5,
                  restSeconds: 180,
                  progressionHint: 'Add weight when all sets hit top of rep range at target RPE.',
                  shortCue: 'Retract the shoulder blades, touch the lower chest, and drive through the feet.',
                },
              ],
            }
          : day,
      ),
    );
  }

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="editor-title"
        className="w-full max-w-3xl max-h-[90vh] animate-slide-up space-y-0 rounded-2xl border border-gym-border bg-gym-surface p-4 shadow-glow-lg"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-gym-border bg-gym-surface pb-3">
          <h2 id="editor-title" className="text-lg font-semibold">
            Edit workout plan
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="btn-ghost h-9 w-9 !p-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-3 overflow-y-auto pr-2 max-h-[70vh]">
          {days.map((day) => (
            <details
              key={day.dayIndex}
              className="group space-y-2 rounded-xl border border-gym-border bg-gym-surface-elevated"
              open={days.length <= 2}
            >
              <summary className="flex min-h-12 cursor-pointer items-center justify-between px-3">
                <div className="flex items-center gap-2">
                  <RotateCcw className="h-4 w-4 text-gym-text-dim transition-transform group-open:rotate-90" />
                  <span className="font-medium">
                    Day {day.dayIndex} — {day.dayTitle}
                  </span>
                  <span className="text-[11px] text-gym-text-dim">
                    ~{day.estimatedMinutes} min · {day.exercises.length} exercises
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => addExercise(day.dayIndex)}
                  className="btn-secondary min-h-8 shrink-0 !px-3 text-xs"
                >
                  + Add exercise
                </button>
              </summary>

              <div className="space-y-2 px-3 pb-3">
                {day.exercises.length === 0 ? (
                  <p className="text-xs text-gym-text-dim py-4 text-center">
                    No exercises — add one above.
                  </p>
                ) : (
                  day.exercises.map((exercise) => {
                    const handleChange = (exId: string, patch: Partial<WorkoutExercise>) =>
                      updateExercise(day.dayIndex, exId, patch);
                    const handleDelete = (exId: string) =>
                      removeExercise(day.dayIndex, exId);
                    return (
                      <ExerciseEditor
                        key={exercise.exerciseId}
                        exercise={exercise}
                        dayIndex={day.dayIndex}
                        allExercises={day.exercises}
                        onChange={handleChange}
                        onDelete={handleDelete}
                      />
                    );
                  })
                )}
              </div>
            </details>
          ))}

          <div className="space-y-2 pt-2">
            <label className="label !mb-0">Coaching notes (visible to client)</label>
            <textarea
              className="input h-20 resize-none"
              maxLength={2000}
              value={coachingNotes}
              onChange={(e) => setCoachingNotes(e.target.value)}
              placeholder="e.g. 'Focus on tempo this week. Deload on Saturday if RPE > 9.'"
            />
          </div>
        </div>

        <div className="sticky bottom-0 z-10 flex items-center justify-end gap-2 border-t border-gym-border bg-gym-surface pt-3">
          <button type="button" onClick={onClose} disabled={saving} className="btn-secondary min-h-10">
            Cancel
          </button>
          <button
            type="button"
            onClick={() =>
              onSave({
                ...plan,
                days,
              })
            }
            disabled={saving}
            className="btn-primary min-h-10"
          >
            {saving ? 'Pushing…' : 'Approve & Push Plan'}
          </button>
        </div>
      </div>
    </div>
  );
}
