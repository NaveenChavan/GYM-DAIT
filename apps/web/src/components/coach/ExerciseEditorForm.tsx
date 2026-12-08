import { useState } from 'react';
import { Check, X } from 'lucide-react';
import type { WorkoutExercise } from '@coachos/shared';
import { EXERCISES, TrainingMethod } from '@coachos/shared';

export const METHOD_LABELS: Record<TrainingMethod, string> = {
  straight: 'Straight sets',
  top_backoff: 'Top / Back-off',
  rpt: 'Reverse pyramid',
  superset: 'Superset',
  diamond_pyramid: 'Diamond pyramid',
  drop_set: 'Drop set',
  myo_reps: 'Myo-reps',
  giant_set: 'Giant set',
};

const TIER_LABEL = { 1: 'Tier 1 (axial)', 2: 'Tier 2 (compound)', 3: 'Tier 3 (isolation)' };
const tierOptions = [1, 2, 3] as const;
const methodOptions: TrainingMethod[] = [
  'straight',
  'top_backoff',
  'rpt',
  'superset',
  'diamond_pyramid',
  'drop_set',
  'myo_reps',
  'giant_set',
];
const rpeOptions = [5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];

/** Editing form for a single exercise (shown when Edit is clicked). */

export function ExerciseEditorForm({
  exercise,
  onSave,
  onCancel,
}: {
  exercise: WorkoutExercise;
  onSave: (patch: Partial<WorkoutExercise>) => void;
  onCancel: () => void;
}) {
  const [local, setLocal] = useState<WorkoutExercise>(exercise);

  function handleChange<K extends keyof WorkoutExercise>(
    key: K,
    value: WorkoutExercise[K],
  ) {
    setLocal((prev) => ({ ...prev, [key]: value }));
  }

  function commit() {
    onSave(local);
    onCancel();
  }

  return (
    <div className="rounded-xl border-gym-primary/40 bg-gym-primary/5 p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">Editing #{local.order} — {local.name}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onCancel}
            className="btn-ghost h-8 w-8 !p-0"
            aria-label="Cancel"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={commit}
            className="btn-primary h-8 min-w-[80px] !px-3 text-xs"
          >
            <Check className="h-3.5 w-3.5" />
            Save
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <label className="label !mb-0">Order (1-6)</label>
          <input
            type="number"
            min={1}
            max={6}
            className="input h-10 font-mono"
            value={local.order}
            onChange={(e) => handleChange('order', Number(e.target.value) || 1)}
          />
        </div>
        <div className="space-y-1.5">
          <label className="label !mb-0">Exercise</label>
          <select
            className="input h-10"
            value={local.exerciseId}
            onChange={(e) => {
              const ex = EXERCISES.find((x) => x.id === e.target.value);
              if (ex) {
                handleChange('exerciseId', ex.id);
                handleChange('name', ex.name);
                handleChange('shortCue', ex.shortCue);
              }
            }}
          >
            {EXERCISES.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name} ({ex.id})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="space-y-1.5">
          <label className="label !mb-0">Tier</label>
          <select
            className="input h-10"
            value={local.tier}
            onChange={(e) => handleChange('tier', Number(e.target.value) as 1 | 2 | 3)}
          >
            {tierOptions.map((t) => (
              <option key={t} value={t}>
                {TIER_LABEL[t]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="label !mb-0">Sets</label>
          <input
            type="number"
            min={1}
            max={10}
            className="input h-10 font-mono"
            value={local.sets}
            onChange={(e) => handleChange('sets', Number(e.target.value) || 1)}
          />
        </div>
        <div className="space-y-1.5">
          <label className="label !mb-0">Reps</label>
          <input
            type="text"
            className="input h-10 font-mono"
            value={local.repRange}
            onChange={(e) => {
              const v = e.target.value.trim();
              if (/^\d+(-\d+)?$/.test(v)) {
                handleChange('repRange', v);
              }
            }}
            placeholder="8 or 5-8"
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="space-y-1.5">
          <label className="label !mb-0">Target RPE</label>
          <select
            className="input h-10 font-mono"
            value={local.targetRpe.toFixed(1)}
            onChange={(e) => handleChange('targetRpe', Number(e.target.value))}
          >
            {rpeOptions.map((r) => (
              <option key={r} value={r.toFixed(1)}>
                {r.toFixed(1)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="label !mb-0">Rest (s)</label>
          <input
            type="number"
            min={0}
            max={600}
            className="input h-10 font-mono"
            value={local.restSeconds}
            onChange={(e) => handleChange('restSeconds', Number(e.target.value) || 0)}
          />
        </div>
        <div className="space-y-1.5">
          <label className="label !mb-0">Method</label>
          <select
            className="input h-10"
            value={local.method}
            onChange={(e) => handleChange('method', e.target.value as TrainingMethod)}
          >
            {methodOptions.map((m) => (
              <option key={m} value={m}>
                {METHOD_LABELS[m]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="label !mb-0">Superset group (optional)</label>
        <input
          type="text"
          className="input h-10 font-mono"
          maxLength={40}
          value={local.supersetGroup ?? ''}
          onChange={(e) =>
            handleChange('supersetGroup', e.target.value.trim() || null)
          }
          placeholder="e.g. A1"
        />
      </div>

      <div className="space-y-1.5">
        <label className="label !mb-0">Progression hint</label>
        <input
          type="text"
          className="input h-10"
          maxLength={300}
          value={local.progressionHint}
          onChange={(e) => handleChange('progressionHint', e.target.value)}
        />
      </div>

      <div className="space-y-1.5">
        <label className="label !mb-0">Short cue</label>
        <input
          type="text"
          className="input h-10"
          maxLength={300}
          value={local.shortCue}
          onChange={(e) => handleChange('shortCue', e.target.value)}
        />
      </div>
    </div>
  );
}
