import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  UNPLANNED_MEAL_PRESETS,
  type DietNudgeResult,
  type UnplannedMealPreset,
} from '@coachos/shared';

/**
 * Offline-capable unplanned meal picker. The nudge is computed by the
 * caller (Dexie-first) and rendered here as one humane line.
 */

export function UnplannedMealModal({
  open,
  saving,
  onClose,
  onSelect,
}: {
  open: boolean;
  saving: boolean;
  onClose: () => void;
  onSelect: (preset: UnplannedMealPreset) => Promise<DietNudgeResult | null>;
}) {
  const [nudge, setNudge] = useState<DietNudgeResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setNudge(null);
      setError(null);
    }
  }, [open]);

  if (!open) {
    return null;
  }

  async function choose(preset: UnplannedMealPreset) {
    setError(null);
    const result = await onSelect(preset);
    if (result) {
      setNudge(result);
    } else {
      setError('Could not save this meal on your device. Try again.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="unplanned-title"
        className="w-full max-w-md animate-slide-up space-y-3 rounded-2xl border border-gym-border bg-gym-surface p-4 shadow-glow-lg"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="unplanned-title" className="text-lg font-semibold">
              Log unplanned meal
            </h2>
            <p className="text-xs text-gym-text-dim">
              Pick the closest match. Your Smart Nudge is instant and offline.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="btn-ghost h-9 w-9 !p-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {nudge ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-gym-primary/40 bg-gym-primary/10 px-3 py-3">
              <p className="text-sm leading-relaxed text-gym-text">
                {nudge.message}
              </p>
              <p className="mt-1 font-mono text-[11px] text-gym-text-dim">
                {nudge.excessCalories > 0
                  ? `~${nudge.excessCalories} kcal over budget`
                  : 'Within budget'}
                {nudge.prioritiseProtein ? ' · protein-first next meal' : ''}
              </p>
            </div>
            <button type="button" onClick={onClose} className="btn-primary min-h-11 w-full">
              Got it
            </button>
          </div>
        ) : (
          <div className="max-h-[60vh] space-y-2 overflow-y-auto">
            {UNPLANNED_MEAL_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={saving}
                onClick={() => void choose(preset)}
                className="flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border border-gym-border bg-gym-surface-elevated px-3 py-2 text-left transition-colors hover:border-gym-primary/50 disabled:opacity-60"
              >
                <span className="text-sm font-medium">{preset.label}</span>
                <span className="shrink-0 font-mono text-[11px] text-gym-text-dim">
                  {preset.calories} kcal · {preset.proteinG} g P
                </span>
              </button>
            ))}
            {error ? (
              <p role="alert" className="text-xs text-gym-danger">
                {error}
              </p>
            ) : null}
            <p className="pt-1 text-[11px] leading-relaxed text-gym-text-dim">
              Estimates are guidance only, never a restriction. Skipping meals is
              never the fix.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
