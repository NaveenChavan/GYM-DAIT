import type { AuthUserView } from '../../lib/apiTypes';
import { ChoiceGroup, NumberInput, SectionHeading } from './Fields';
import { GENDER_OPTIONS } from './options';
import type { StepProps } from './types';

/** Step 2 — gender and body metrics used by BMR / TDEE math. */

export function StepBasics({
  draft,
  update,
  user,
}: StepProps & { user: AuthUserView }) {
  return (
    <div className="space-y-5">
      <SectionHeading
        title="Tell us about you"
        description="These values drive your calorie targets and starting loads. You can update them later."
      />

      <div className="rounded-xl border border-gym-border bg-gym-surface px-3 py-2 text-sm">
        <span className="text-gym-text-dim">Signed in as </span>
        <span className="font-medium">{user.name}</span>
        <span className="text-gym-text-dim"> · {user.email}</span>
      </div>

      <ChoiceGroup
        label="Gender"
        options={GENDER_OPTIONS}
        value={draft.gender}
        onChange={(value) => update('gender', value)}
        columns={3}
      />

      <div className="grid grid-cols-2 gap-3">
        <NumberInput
          label="Age"
          value={draft.age}
          onValueChange={(value) => update('age', value)}
          min={14}
          max={85}
          step={1}
          suffix="yrs"
          autoComplete="off"
        />
        <NumberInput
          label="Height"
          value={draft.heightCm}
          onValueChange={(value) => update('heightCm', value)}
          min={120}
          max={250}
          step={0.5}
          suffix="cm"
          autoComplete="off"
        />
      </div>

      <NumberInput
        label="Current weight"
        value={draft.weightKg}
        onValueChange={(value) => update('weightKg', value)}
        min={30}
        max={350}
        step={0.1}
        suffix="kg"
        hint="We use this for BMR, protein floors and bodyweight trends."
        autoComplete="off"
      />

      <p className="text-xs leading-relaxed text-gym-text-dim">
        Bodyweight is private. It is only shared with your coach if you link
        one, and is wiped from this device when you sign out.
      </p>
    </div>
  );
}
