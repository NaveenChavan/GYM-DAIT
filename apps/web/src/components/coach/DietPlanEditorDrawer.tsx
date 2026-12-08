import { useState } from 'react';
import { Check, X } from 'lucide-react';
import type { DietPlanJSON, DietMeal } from '@coachos/shared';
import { MealEditor } from './MealEditor';

/** Diet plan editor drawer. */

export function DietPlanEditorDrawer({
  plan,
  open,
  onClose,
  onSave,
  saving,
}: {
  plan: DietPlanJSON;
  open: boolean;
  onClose: () => void;
  onSave: (plan: DietPlanJSON) => void;
  saving: boolean;
}) {
  const [meals, setMeals] = useState<DietMeal[]>(plan.meals);
  const [dailyTarget, setDailyTarget] = useState(plan.dailyTarget);
  const [lowGiMode, setLowGiMode] = useState(plan.lowGiMode);
  const [coachingSummary, setCoachingSummary] = useState(plan.coachingSummary);

  function updateMeal(mealSlot: string, patch: Partial<DietMeal>) {
    setMeals((prev) =>
      prev.map((m) => (m.mealSlot === mealSlot ? { ...m, ...patch } : m)),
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
        aria-labelledby="diet-editor-title"
        className="w-full max-w-2xl max-h-[90vh] animate-slide-up space-y-0 rounded-2xl border border-gym-border bg-gym-surface p-4 shadow-glow-lg"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-gym-border bg-gym-surface pb-3">
          <h2 id="diet-editor-title" className="text-lg font-semibold">
            Edit diet plan
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="btn-ghost h-9 w-9 !p-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto pr-2 max-h-[70vh]">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <label className="label !mb-0">Calories</label>
              <input
                type="number"
                min={800}
                max={6000}
                className="input h-10 font-mono"
                value={dailyTarget.calories}
                onChange={(e) =>
                  setDailyTarget((p) => ({ ...p, calories: Number(e.target.value) || 800 }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <label className="label !mb-0">Protein (g)</label>
              <input
                type="number"
                min={0}
                max={400}
                className="input h-10 font-mono"
                value={dailyTarget.proteinG}
                onChange={(e) =>
                  setDailyTarget((p) => ({ ...p, proteinG: Number(e.target.value) || 0 }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <label className="label !mb-0">Carbs (g)</label>
              <input
                type="number"
                min={80}
                max={800}
                className="input h-10 font-mono"
                value={dailyTarget.carbsG}
                onChange={(e) =>
                  setDailyTarget((p) => ({ ...p, carbsG: Number(e.target.value) || 80 }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <label className="label !mb-0">Fats (g)</label>
              <input
                type="number"
                min={45}
                max={200}
                className="input h-10 font-mono"
                value={dailyTarget.fatsG}
                onChange={(e) =>
                  setDailyTarget((p) => ({ ...p, fatsG: Number(e.target.value) || 45 }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <label className="label !mb-0">Fiber (g)</label>
              <input
                type="number"
                min={0}
                max={100}
                className="input h-10 font-mono"
                value={dailyTarget.fiberG}
                onChange={(e) =>
                  setDailyTarget((p) => ({ ...p, fiberG: Number(e.target.value) || 0 }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <label className="label !mb-0">Low-GI mode</label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  className="checkbox h-5 w-5"
                  checked={lowGiMode}
                  onChange={(e) => setLowGiMode(e.target.checked)}
                />
                <span className="text-sm">Low-GI (PCOS / thyroid)</span>
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <label className="label !mb-0">Coaching summary</label>
            <textarea
              className="input h-20 resize-none"
              maxLength={500}
              value={coachingSummary}
              onChange={(e) => setCoachingSummary(e.target.value)}
            />
          </div>

          {meals.map((meal) => (
            <MealEditor
              key={meal.mealSlot}
              meal={meal}
              onChange={updateMeal}
            />
          ))}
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
                dailyTarget,
                lowGiMode,
                coachingSummary,
                meals,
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
