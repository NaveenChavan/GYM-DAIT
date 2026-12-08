/**
 * Calorie and protein progress bars for the Diet Lite tracker.
 * Over-target values stay visible without ever shaming the user.
 */

function ProgressBar({
  label,
  value,
  target,
  unit,
  tone,
}: {
  label: string;
  value: number;
  target: number;
  unit: string;
  tone: 'primary' | 'info';
}) {
  const percent = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;
  const over = value > target;
  const fill = over
    ? 'bg-gym-warning'
    : tone === 'primary'
      ? 'bg-gym-primary'
      : 'bg-gym-info';

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-gym-text-muted">{label}</span>
        <span className="font-mono text-gym-text">
          {Math.round(value)}
          <span className="text-gym-text-dim">
            {' '}
            / {Math.round(target)} {unit}
          </span>
        </span>
      </div>
      <div
        className="h-2.5 overflow-hidden rounded-full bg-gym-surface-elevated"
        role="progressbar"
        aria-label={`${label} progress`}
        aria-valuemin={0}
        aria-valuemax={Math.round(target)}
        aria-valuenow={Math.round(value)}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${fill}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="text-[11px] text-gym-text-dim">
        {over
          ? `${Math.round(value - target)} ${unit} over target — no stress, adjust the next meal.`
          : `${Math.round(target - value)} ${unit} remaining`}
      </p>
    </div>
  );
}

export function NutritionBars({
  calories,
  calorieTarget,
  proteinG,
  proteinTarget,
}: {
  calories: number;
  calorieTarget: number;
  proteinG: number;
  proteinTarget: number;
}) {
  return (
    <div className="card space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-medium">Today&apos;s intake</h2>
        <span className="badge badge-primary">Diet Lite</span>
      </div>
      <ProgressBar
        label="Calories"
        value={calories}
        target={calorieTarget}
        unit="kcal"
        tone="primary"
      />
      <ProgressBar
        label="Protein"
        value={proteinG}
        target={proteinTarget}
        unit="g"
        tone="info"
      />
    </div>
  );
}
