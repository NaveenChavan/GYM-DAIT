import { useState } from 'react';
import { Check, Edit, X } from 'lucide-react';
import type { DietMeal, MealOption } from '@coachos/shared';
import { INDIAN_FOODS } from '@coachos/shared';

const FOOD_BY_ID = new Map(INDIAN_FOODS.map((f) => [f.id, f]));

/** Inline meal editor. */

export function MealEditor({
  meal,
  onChange,
}: {
  meal: DietMeal;
  onChange: (mealSlot: string, patch: Partial<DietMeal>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [local, setLocal] = useState<DietMeal>(meal);

  function commit() {
    onChange(meal.mealSlot, local);
    setEditing(false);
  }

  function buildItemsLabel(items: MealOption['items']): string {
    return items
      .map((i) => `${FOOD_BY_ID.get(i.foodId)?.name ?? i.foodId} ${i.gramsOrUnits}`)
      .join(' · ');
  }

  if (!editing) {
    return (
      <div className="rounded-xl border border-gym-border bg-gym-surface-elevated p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs uppercase tracking-wide text-gym-text-dim">
              {meal.mealSlot}
            </span>
            <span className="font-medium truncate">{meal.slotLabel}</span>
            <span className="text-[11px] text-gym-text-dim">
              {local.primary.calories} kcal · {local.primary.proteinG}g P
            </span>
          </div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="btn-ghost h-8 w-8 !p-0"
            aria-label="Edit meal"
          >
            <Edit className="h-3.5 w-3.5" />
          </button>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-gym-text-dim">
          {buildItemsLabel(local.primary.items)}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border-gym-primary/40 bg-gym-primary/5 p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">Editing {local.mealSlot} — {local.slotLabel}</span>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setEditing(false)} className="btn-ghost h-8 w-8 !p-0" aria-label="Cancel">
            <X className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={commit} className="btn-primary h-8 min-w-[80px] !px-3 text-xs">
            <Check className="h-3.5 w-3.5" />
            Save
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="label !mb-0">Slot label</label>
        <input
          type="text"
          className="input h-10"
          maxLength={60}
          value={local.slotLabel}
          onChange={(e) => setLocal((p) => ({ ...p, slotLabel: e.target.value }))}
        />
      </div>

      <div className="space-y-1.5">
        <label className="label !mb-0">Primary meal</label>
        <div className="space-y-1.5">
          <input
            type="text"
            className="input h-10 font-medium"
            value={local.primary.label}
            onChange={(e) =>
              setLocal((p) => ({ ...p, primary: { ...p.primary, label: e.target.value } }))
            }
          />
          <p className="text-[11px] text-gym-text-dim">
            {buildItemsLabel(local.primary.items)}
          </p>
          <div className="flex items-center gap-2 font-mono text-[11px] text-gym-text-dim">
            <span>{local.primary.calories} kcal</span>
            <span>{local.primary.proteinG}g P</span>
            <span>{local.primary.carbsG}C · {local.primary.fatsG}F</span>
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="label !mb-0">Swap 1</label>
        <input
          type="text"
          className="input h-10"
          value={local.swaps[0]?.label ?? ''}
          onChange={(e) =>
            setLocal((p) => ({
              ...p,
              swaps: [
                { ...(p.swaps[0] ?? { label: '', items: [], calories: 0, proteinG: 0, carbsG: 0, fatsG: 0 }), label: e.target.value },
                p.swaps[1] ?? { label: '', items: [], calories: 0, proteinG: 0, carbsG: 0, fatsG: 0 },
              ],
            }))
          }
        />
      </div>

      <div className="space-y-1.5">
        <label className="label !mb-0">Swap 2</label>
        <input
          type="text"
          className="input h-10"
          value={local.swaps[1]?.label ?? ''}
          onChange={(e) =>
            setLocal((p) => ({
              ...p,
              swaps: [
                p.swaps[0] ?? { label: '', items: [], calories: 0, proteinG: 0, carbsG: 0, fatsG: 0 },
                { ...(p.swaps[1] ?? { label: '', items: [], calories: 0, proteinG: 0, carbsG: 0, fatsG: 0 }), label: e.target.value },
              ],
            }))
          }
        />
      </div>
    </div>
  );
}
