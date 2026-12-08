import { Minus, Plus } from 'lucide-react';
import { formatKg, roundToQuarter } from '../lib/workout';

/**
 * Fractional plate input. Quick steppers use the exact +0.25 / +1.25 / +2.5 kg
 * jumps from PRD §4.4 and every tap target is at least 44 px (`h-11`).
 */

const STEPS = [0.25, 1.25, 2.5] as const;

export function FractionalWeightInput({
  id,
  value,
  onChange,
  disabled,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  function step(delta: number) {
    const parsed = Number.parseFloat(value);
    const current = Number.isFinite(parsed) ? parsed : 0;
    const next = roundToQuarter(Math.max(0, Math.min(1000, current + delta)));
    onChange(formatKg(next));
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="label !mb-0">
        Weight (kg)
      </label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => step(-0.25)}
          disabled={disabled}
          aria-label="Decrease weight by 0.25 kg"
          className="btn-secondary h-11 w-11 shrink-0 !p-0"
        >
          <Minus className="h-4 w-4" />
        </button>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          max={1000}
          step={0.25}
          className="input h-11 flex-1 text-center font-mono text-base"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder ?? '0.00'}
          disabled={disabled}
          autoComplete="off"
        />
        <button
          type="button"
          onClick={() => step(0.25)}
          disabled={disabled}
          aria-label="Increase weight by 0.25 kg"
          className="btn-secondary h-11 w-11 shrink-0 !p-0"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {STEPS.map((increment) => (
          <button
            key={increment}
            type="button"
            onClick={() => step(increment)}
            disabled={disabled}
            className="btn-secondary min-h-11 px-1 font-mono text-xs"
          >
            +{formatKg(increment)} kg
          </button>
        ))}
      </div>
    </div>
  );
}
