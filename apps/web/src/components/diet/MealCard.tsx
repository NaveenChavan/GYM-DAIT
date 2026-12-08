import { INDIAN_FOODS, type DietLogSync, type DietMeal, type MealOption } from '@coachos/shared';

const FOOD_NAMES = new Map(INDIAN_FOODS.map((food) => [food.id, food.name]));

function itemLabel(foodId: string, gramsOrUnits: string): string {
  const name = FOOD_NAMES.get(foodId) ?? foodId.replaceAll('_', ' ');
  return `${name} ${gramsOrUnits}`;
}

function statusBadge(log: DietLogSync | undefined) {
  if (!log) {
    return null;
  }
  if (log.status === 'eaten') {
    return <span className="badge badge-success">Eaten</span>;
  }
  if (log.status === 'swapped') {
    return <span className="badge badge-primary">Swapped</span>;
  }
  if (log.status === 'skipped') {
    return <span className="badge badge-warning">Skipped</span>;
  }
  return <span className="badge badge-primary">Extra</span>;
}

/** One planned meal with Eaten / Swap / Skipped actions. */

export function MealCard({
  meal,
  log,
  saving,
  onSave,
}: {
  meal: DietMeal;
  log: DietLogSync | undefined;
  saving: boolean;
  onSave: (
    status: 'eaten' | 'swapped' | 'skipped',
    option?: MealOption,
  ) => void;
}) {
  const selectedLabel =
    log && log.status !== 'skipped' ? log.selectedLabel : null;

  return (
    <article className="card space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wide text-gym-text-dim">
            {meal.slotLabel}
          </p>
          <h3 className="font-medium leading-snug">
            {selectedLabel ?? meal.primary.label}
          </h3>
        </div>
        {statusBadge(log)}
      </div>

      <p className="text-xs leading-relaxed text-gym-text-muted">
        {meal.primary.items
          .map((item) => itemLabel(item.foodId, item.gramsOrUnits))
          .join(' · ')}
      </p>

      <div className="flex items-center gap-3 font-mono text-[11px] text-gym-text-dim">
        <span>{meal.primary.calories} kcal</span>
        <span>{meal.primary.proteinG} g protein</span>
        <span>
          {meal.primary.carbsG} C · {meal.primary.fatsG} F
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => onSave('eaten')}
          className="btn-primary min-h-11"
        >
          {log?.status === 'eaten' ? 'Eaten ✓' : 'Eaten'}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => onSave('skipped')}
          className="btn-secondary min-h-11"
        >
          {log?.status === 'skipped' ? 'Skipped ✓' : 'Skipped'}
        </button>
      </div>

      <details className="group rounded-xl border border-gym-border bg-gym-surface-elevated">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between px-3 text-sm text-gym-text-muted">
          Swap options (2)
          <span className="text-gym-text-dim transition-transform group-open:rotate-90">
            ›
          </span>
        </summary>
        <div className="space-y-2 px-3 pb-3">
          {meal.swaps.map((option) => (
            <div
              key={option.label}
              className="flex items-center justify-between gap-2 rounded-lg bg-gym-surface px-2 py-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium leading-snug">{option.label}</p>
                <p className="font-mono text-[10px] text-gym-text-dim">
                  {option.calories} kcal · {option.proteinG} g P
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => onSave('swapped', option)}
                className="btn-secondary min-h-9 shrink-0 !px-3 text-xs"
              >
                Swap
              </button>
            </div>
          ))}
        </div>
      </details>
    </article>
  );
}
