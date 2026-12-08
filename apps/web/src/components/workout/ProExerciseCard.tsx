import { useState } from 'react';
import type { WorkoutExercise, WorkoutSetLogSync } from '@coachos/shared';
import type { GhostWeight } from '../../lib/apiTypes';
import {
  applyRecoveryRpe,
  formatKg,
  formatRpe,
  ghostLabel,
  isQuarterKg,
} from '../../lib/workout';
import { MethodBadge } from '../MethodBadge';
import { ProSetRow, type SetDraft } from './ProSetRow';

function buildDrafts(
  exercise: WorkoutExercise,
  logs: readonly WorkoutSetLogSync[],
  targetRpe: number,
): Record<number, SetDraft> {
  const drafts: Record<number, SetDraft> = {};
  for (let setNumber = 1; setNumber <= exercise.sets; setNumber += 1) {
    const log = logs.find(
      (row) =>
        row.exerciseId === exercise.exerciseId &&
        row.setNumber === setNumber,
    );
    drafts[setNumber] = {
      weight: log?.weightKg != null ? formatKg(log.weightKg) : '',
      reps: log?.reps != null ? String(log.reps) : '',
      rpe: log?.rpe != null ? formatRpe(log.rpe) : formatRpe(targetRpe),
    };
  }
  return drafts;
}

/** Pro Fractional Mode: per-set weight, reps, RPE and fractional steppers. */

export function ProExerciseCard({
  exercise,
  logs,
  ghost,
  lowEnergy,
  saving,
  onLogSet,
  onLogged,
}: {
  exercise: WorkoutExercise;
  logs: readonly WorkoutSetLogSync[];
  ghost: GhostWeight | null;
  lowEnergy: boolean;
  saving: boolean;
  onLogSet: (input: {
    exercise: WorkoutExercise;
    setNumber: number;
    weightKg: number | null;
    reps: number | null;
    rpe: number | null;
  }) => Promise<boolean>;
  onLogged: (restSeconds: number) => void;
}) {
  const targetRpe = lowEnergy
    ? applyRecoveryRpe(exercise.targetRpe)
    : exercise.targetRpe;
  const [drafts, setDrafts] = useState<Record<number, SetDraft>>(() =>
    buildDrafts(exercise, logs, targetRpe),
  );
  const [busySet, setBusySet] = useState<number | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const lastTime = ghostLabel(ghost, lowEnergy);
  const completed = new Set(
    logs
      .filter(
        (log) => log.exerciseId === exercise.exerciseId && log.isCompleted,
      )
      .map((log) => log.setNumber),
  );

  function updateDraft(setNumber: number, patch: Partial<SetDraft>) {
    setDrafts((previous) => ({
      ...previous,
      [setNumber]: {
        ...(previous[setNumber] ?? {
          weight: '',
          reps: '',
          rpe: formatRpe(targetRpe),
        }),
        ...patch,
      },
    }));
  }

  async function submitSet(setNumber: number) {
    const draft = drafts[setNumber];
    if (!draft) {
      return;
    }
    setRowError(null);
    const weightText = draft.weight.trim();
    const weight = weightText === '' ? null : Number(weightText);
    const reps = Number(draft.reps);
    const rpeText = draft.rpe.trim();
    const rpe = rpeText === '' ? null : Number(rpeText);

    if (
      weight !== null &&
      (!Number.isFinite(weight) ||
        weight < 0 ||
        weight > 1000 ||
        !isQuarterKg(weight))
    ) {
      setRowError('Weight must use 0.25 kg increments (for example 71.25).');
      return;
    }
    if (!Number.isInteger(reps) || reps < 1 || reps > 100) {
      setRowError('Reps must be a whole number between 1 and 100.');
      return;
    }
    if (
      rpe !== null &&
      (!Number.isFinite(rpe) ||
        rpe < 5 ||
        rpe > 10 ||
        Math.abs(rpe * 2 - Math.round(rpe * 2)) > 1e-9)
    ) {
      setRowError('RPE must be between 5.0 and 10.0 in 0.5 steps.');
      return;
    }

    setBusySet(setNumber);
    const saved = await onLogSet({
      exercise,
      setNumber,
      weightKg: weight,
      reps,
      rpe,
    });
    setBusySet(null);
    if (saved) {
      onLogged(exercise.restSeconds);
    }
  }

  return (
    <article className="card space-y-3">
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
      {lastTime ? (
        <p className="text-[11px] text-gym-text-dim">{lastTime}</p>
      ) : null}

      <div className="space-y-2">
        {Array.from({ length: exercise.sets }, (_, index) => {
          const setNumber = index + 1;
          const draft = drafts[setNumber] ?? {
            weight: '',
            reps: '',
            rpe: formatRpe(targetRpe),
          };
          const log = logs.find(
            (row) =>
              row.exerciseId === exercise.exerciseId &&
              row.setNumber === setNumber,
          );
          return (
            <ProSetRow
              key={setNumber}
              exerciseId={exercise.exerciseId}
              setNumber={setNumber}
              repRange={exercise.repRange}
              targetRpe={targetRpe}
              draft={draft}
              log={log}
              isDone={completed.has(setNumber)}
              saving={saving}
              busy={busySet === setNumber}
              onChange={(patch) => updateDraft(setNumber, patch)}
              onSubmit={() => void submitSet(setNumber)}
            />
          );
        })}
      </div>

      {rowError ? (
        <p role="alert" className="text-xs text-gym-danger">
          {rowError}
        </p>
      ) : null}
    </article>
  );
}
