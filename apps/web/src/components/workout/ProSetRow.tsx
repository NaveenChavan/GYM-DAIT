import { Check } from 'lucide-react';
import type { WorkoutSetLogSync } from '@coachos/shared';
import { formatKg, formatRpe } from '../../lib/workout';
import { FractionalWeightInput } from '../FractionalWeightInput';

export interface SetDraft {
  weight: string;
  reps: string;
  rpe: string;
}

const RPE_OPTIONS = Array.from({ length: 11 }, (_, index) => 5 + index * 0.5);

/** One set row inside a Pro Fractional exercise card. */

export function ProSetRow({
  exerciseId,
  setNumber,
  repRange,
  targetRpe,
  draft,
  log,
  isDone,
  saving,
  busy,
  onChange,
  onSubmit,
}: {
  exerciseId: string;
  setNumber: number;
  repRange: string;
  targetRpe: number;
  draft: SetDraft;
  log: WorkoutSetLogSync | undefined;
  isDone: boolean;
  saving: boolean;
  busy: boolean;
  onChange: (patch: Partial<SetDraft>) => void;
  onSubmit: () => void;
}) {
  const disabled = saving || busy;

  return (
    <div
      className={`space-y-2 rounded-xl border p-3 ${
        isDone
          ? 'border-gym-success/40 bg-gym-success/5'
          : 'border-gym-border bg-gym-surface'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">Set {setNumber}</p>
        {isDone ? (
          <span className="badge badge-success">
            <Check className="mr-1 h-3 w-3" />
            Logged
          </span>
        ) : (
          <span className="text-[11px] text-gym-text-dim">
            Target RPE {formatRpe(targetRpe)}
          </span>
        )}
      </div>

      <FractionalWeightInput
        id={`${exerciseId}-set-${setNumber}-weight`}
        value={draft.weight}
        onChange={(value) => onChange({ weight: value })}
        disabled={disabled}
      />

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <label
            htmlFor={`${exerciseId}-set-${setNumber}-reps`}
            className="label !mb-0"
          >
            Reps
          </label>
          <input
            id={`${exerciseId}-set-${setNumber}-reps`}
            type="number"
            inputMode="numeric"
            min={1}
            max={100}
            step={1}
            className="input h-11 font-mono"
            value={draft.reps}
            onChange={(event) => onChange({ reps: event.target.value })}
            placeholder={repRange}
            disabled={disabled}
            autoComplete="off"
          />
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor={`${exerciseId}-set-${setNumber}-rpe`}
            className="label !mb-0"
          >
            RPE
          </label>
          <select
            id={`${exerciseId}-set-${setNumber}-rpe`}
            className="input h-11 font-mono"
            value={draft.rpe}
            onChange={(event) => onChange({ rpe: event.target.value })}
            disabled={disabled}
          >
            {RPE_OPTIONS.map((value) => (
              <option key={value} value={formatRpe(value)}>
                {formatRpe(value)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {log?.estimated1rm != null ? (
        <p className="text-[11px] text-gym-text-dim">
          E1RM {formatKg(log.estimated1rm)} kg · saved offline
        </p>
      ) : null}

      <button
        type="button"
        onClick={onSubmit}
        disabled={disabled}
        className="btn-primary min-h-11 w-full"
      >
        {busy ? 'Saving…' : isDone ? 'Update set' : 'Log set'}
      </button>
    </div>
  );
}
