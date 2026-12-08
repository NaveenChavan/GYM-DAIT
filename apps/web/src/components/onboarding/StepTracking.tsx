import { ChoiceGroup, SectionHeading } from './Fields';
import { TRACKING_OPTIONS } from './options';
import type { StepProps } from './types';

/** Step 5 — simple checklist vs. set-by-set fractional tracking. */

export function StepTracking({ draft, update }: StepProps) {
  return (
    <div className="space-y-5">
      <SectionHeading
        title="How do you want to log?"
        description="Pick the level of detail you will actually keep up with. You can switch later."
      />
      <ChoiceGroup
        label="Tracking mode"
        options={TRACKING_OPTIONS}
        value={draft.trackingMode}
        onChange={(value) => update('trackingMode', value)}
        columns={1}
      />
      <div className="rounded-xl border border-gym-border bg-gym-surface p-3 text-xs leading-relaxed text-gym-text-dim">
        Pro Fractional Mode supports 0.25 kg plate jumps, RPE, previous-session
        ghost weights and estimated 1RM. Simple Mode is a fast Done / Skipped
        checklist for busy days.
      </div>
    </div>
  );
}
