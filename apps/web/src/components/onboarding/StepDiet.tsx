import { ChoiceGroup, SectionHeading } from './Fields';
import {
  BUDGET_OPTIONS,
  DIET_TYPE_OPTIONS,
  KITCHEN_OPTIONS,
  MEALS_OPTIONS,
} from './options';
import type { StepProps } from './types';

/** Step 6 — Indian diet profile used by the deterministic meal assembler. */

export function StepDiet({ draft, update }: StepProps) {
  return (
    <div className="space-y-5">
      <SectionHeading
        title="Your Indian diet profile"
        description="Meals are built from a verified Indian food database with two swaps per meal."
      />

      <ChoiceGroup
        label="Diet type"
        options={DIET_TYPE_OPTIONS}
        value={draft.dietType}
        onChange={(value) => update('dietType', value)}
        columns={3}
      />

      <ChoiceGroup
        label="Kitchen reality"
        options={KITCHEN_OPTIONS}
        value={draft.kitchenSetup}
        onChange={(value) => update('kitchenSetup', value)}
        columns={1}
      />

      <ChoiceGroup
        label="Meals per day"
        options={MEALS_OPTIONS}
        value={draft.mealsPerDay}
        onChange={(value) => update('mealsPerDay', value)}
      />

      <ChoiceGroup
        label="Monthly diet budget"
        options={BUDGET_OPTIONS}
        value={draft.budgetTier}
        onChange={(value) => update('budgetTier', value)}
        columns={3}
      />

      <div className="rounded-xl border border-gym-border bg-gym-surface p-3 text-xs leading-relaxed text-gym-text-dim">
        PCOS/PCOD automatically enables low-GI meal selection. Thyroid flags
        apply a conservative calorie adjustment. Neither is a medical diet or a
        treatment plan.
      </div>
    </div>
  );
}
