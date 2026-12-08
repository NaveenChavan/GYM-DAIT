import {
  CheckboxRow,
  ChipGroup,
  ChoiceGroup,
  NumberInput,
  SectionHeading,
} from './Fields';
import {
  DAYS_OPTIONS,
  EQUIPMENT_OPTIONS,
  EXPERIENCE_OPTIONS,
  GOAL_OPTIONS,
  MINUTES_OPTIONS,
  PRIORITY_OPTIONS,
} from './options';
import type { StepProps } from './types';

/**
 * Step 4 — goal, experience, schedule, equipment, priority muscles and the
 * conditional SBD working-weight panel (powerlifting or advanced only).
 */

export function StepTraining({ draft, update }: StepProps) {
  const showSbd =
    draft.goal === 'powerlifting_sbd' ||
    draft.experienceLevel === 'advanced';

  const togglePriority = (muscle: (typeof PRIORITY_OPTIONS)[number]['value']) => {
    if (draft.priorityMuscles.includes(muscle)) {
      update(
        'priorityMuscles',
        draft.priorityMuscles.filter((value) => value !== muscle),
      );
      return;
    }
    if (draft.priorityMuscles.length < 2) {
      update('priorityMuscles', [...draft.priorityMuscles, muscle]);
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeading
        title="Goal & schedule"
        description="Your split, exercise count and weekly volume are derived from these answers."
      />

      <ChoiceGroup
        label="Primary goal"
        options={GOAL_OPTIONS}
        value={draft.goal}
        onChange={(value) => update('goal', value)}
      />

      <ChoiceGroup
        label="Training experience"
        options={EXPERIENCE_OPTIONS}
        value={draft.experienceLevel}
        onChange={(value) => update('experienceLevel', value)}
        columns={1}
      />

      <ChoiceGroup
        label="Days per week"
        options={DAYS_OPTIONS}
        value={draft.daysPerWeek}
        onChange={(value) => update('daysPerWeek', value)}
      />

      <ChoiceGroup
        label="Session duration"
        options={MINUTES_OPTIONS}
        value={draft.sessionMinutes}
        onChange={(value) => update('sessionMinutes', value)}
        columns={3}
      />

      <ChoiceGroup
        label="Equipment access"
        options={EQUIPMENT_OPTIONS}
        value={draft.equipment}
        onChange={(value) => update('equipment', value)}
        columns={1}
      />

      <div className="space-y-2">
        <ChipGroup
          label="Priority muscles (optional)"
          options={PRIORITY_OPTIONS}
          selected={draft.priorityMuscles}
          onToggle={togglePriority}
        />
        <p className="text-xs text-gym-text-dim">
          {draft.priorityMuscles.length}/2 selected. Priority muscles get extra
          weekly slots when recovery allows.
        </p>
      </div>

      {showSbd ? (
        <div className="space-y-3 rounded-2xl border border-gym-border bg-gym-surface p-3">
          <CheckboxRow
            checked={draft.includeSbd}
            onChange={(checked) => update('includeSbd', checked)}
          >
            <span className="font-medium text-gym-text">
              Add current SBD working weights
            </span>
            <span className="mt-0.5 block text-xs text-gym-text-dim">
              Optional. Used for percentage-based top sets and back-off targets.
            </span>
          </CheckboxRow>

          {draft.includeSbd ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <NumberInput
                label="Squat"
                value={draft.squatKg}
                onValueChange={(value) => update('squatKg', value)}
                min={0.25}
                max={500}
                step={0.5}
                suffix="kg"
                autoComplete="off"
              />
              <NumberInput
                label="Bench"
                value={draft.benchKg}
                onValueChange={(value) => update('benchKg', value)}
                min={0.25}
                max={500}
                step={0.5}
                suffix="kg"
                autoComplete="off"
              />
              <NumberInput
                label="Deadlift"
                value={draft.deadliftKg}
                onValueChange={(value) => update('deadliftKg', value)}
                min={0.25}
                max={500}
                step={0.5}
                suffix="kg"
                autoComplete="off"
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
