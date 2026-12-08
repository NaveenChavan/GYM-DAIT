import { ShieldAlert } from 'lucide-react';
import {
  CheckboxRow,
  ChipGroup,
  NoneChip,
  SectionHeading,
} from './Fields';
import { HEALTH_OPTIONS, INJURY_OPTIONS } from './options';
import type { HealthFlag, InjuryFlagValue, StepProps } from './types';

const DISCLAIMER =
  'This app provides general fitness and nutrition guidance only. It is NOT medical advice, diagnosis, or treatment. Consult your doctor or registered dietitian before starting any exercise or nutrition program, especially if you have PCOS/PCOD, thyroid disorders, injuries, or chronic conditions.';

/** Step 3 — medical flags, injury substitutions and the legal gate. */

export function StepHealth({ draft, update }: StepProps) {
  const hasFlags =
    draft.healthConditions.length > 0 || draft.injuryFlags.length > 0;

  const toggleHealth = (flag: HealthFlag) => {
    const next = draft.healthConditions.includes(flag)
      ? draft.healthConditions.filter((value) => value !== flag)
      : [...draft.healthConditions, flag];
    update('healthConditions', next);
    if (next.length === 0 && draft.injuryFlags.length === 0) {
      update('disclaimerAccepted', false);
    }
  };

  const toggleInjury = (flag: InjuryFlagValue) => {
    const next = draft.injuryFlags.includes(flag)
      ? draft.injuryFlags.filter((value) => value !== flag)
      : [...draft.injuryFlags, flag];
    update('injuryFlags', next);
    if (next.length === 0 && draft.healthConditions.length === 0) {
      update('disclaimerAccepted', false);
    }
  };

  const clearHealth = () => {
    update('healthConditions', []);
    if (draft.injuryFlags.length === 0) {
      update('disclaimerAccepted', false);
    }
  };

  const clearInjury = () => {
    update('injuryFlags', []);
    if (draft.healthConditions.length === 0) {
      update('disclaimerAccepted', false);
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeading
        title="Health & safety screening"
        description="Flags only change volume, intensity and exercise selection. They never diagnose or treat anything."
      />

      <div className="space-y-3">
        <ChipGroup
          label="Health conditions"
          options={HEALTH_OPTIONS}
          selected={draft.healthConditions}
          onToggle={toggleHealth}
        />
        <NoneChip
          active={draft.healthConditions.length === 0}
          onClick={clearHealth}
        />
      </div>

      <div className="divider" />

      <div className="space-y-3">
        <ChipGroup
          label="Joint / injury flags"
          options={INJURY_OPTIONS}
          selected={draft.injuryFlags}
          onToggle={toggleInjury}
        />
        <NoneChip
          active={draft.injuryFlags.length === 0}
          onClick={clearInjury}
        />
      </div>

      {hasFlags ? (
        <div className="space-y-3 rounded-2xl border border-gym-warning/40 bg-gym-warning/5 p-3">
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-gym-warning" />
            <p className="text-sm font-medium text-gym-warning">
              Required: non-medical disclaimer
            </p>
          </div>
          <CheckboxRow
            checked={draft.disclaimerAccepted}
            onChange={(checked) => update('disclaimerAccepted', checked)}
          >
            {DISCLAIMER}
          </CheckboxRow>
        </div>
      ) : (
        <p className="rounded-xl border border-gym-border bg-gym-surface p-3 text-xs leading-relaxed text-gym-text-dim">
          No flags selected. You can come back and add a condition or injury at
          any time; the plan will then be regenerated with the matching safety
          modifiers.
        </p>
      )}

      <p className="text-[11px] leading-relaxed text-gym-text-dim">
        CoachOS does not provide medical advice. If you are pregnant or have a
        cardiac condition, get medical clearance before training.
      </p>
    </div>
  );
}
