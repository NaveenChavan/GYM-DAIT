import { Moon, RotateCcw } from 'lucide-react';

/**
 * One-tap recovery toggle. The label is gender-appropriate and the helper
 * copy states the exact -12% / -1.5 RPE adjustment from the medical rules.
 */

export function LowEnergyBanner({
  active,
  label,
  onToggle,
  disabled,
}: {
  active: boolean;
  label: string;
  onToggle: () => void;
  disabled?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-3 transition-colors ${
        active
          ? 'border-gym-info/50 bg-gym-info/10'
          : 'border-gym-border bg-gym-surface'
      }`}
    >
      <button
        type="button"
        role="switch"
        aria-checked={active}
        aria-label={label}
        onClick={onToggle}
        disabled={disabled}
        className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
      >
        <span className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${
              active
                ? 'bg-gym-info/20 text-gym-info'
                : 'bg-gym-surface-elevated text-gym-text-muted'
            }`}
          >
            <Moon className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-sm font-medium">{label}</span>
            <span className="block text-[11px] leading-relaxed text-gym-text-dim">
              {active
                ? 'Weights -12% · RPE -1.5 · excluded from deload math'
                : 'Tap if you are sore, tired or on your period'}
            </span>
          </span>
        </span>
        <span
          aria-hidden="true"
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
            active ? 'bg-gym-info' : 'bg-gym-border'
          }`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
              active ? 'translate-x-5' : 'translate-x-0.5'
            }`}
          />
        </span>
      </button>
      {active ? (
        <p className="mt-2 flex items-center gap-1.5 border-t border-gym-info/20 pt-2 text-[11px] text-gym-info">
          <RotateCcw className="h-3 w-3" />
          Recovery session saved in your history. Streak stays intact.
        </p>
      ) : null}
    </div>
  );
}
