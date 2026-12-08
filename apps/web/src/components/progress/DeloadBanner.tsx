import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { ProgressionResponse } from '../../lib/apiTypes';

/** Auto-Deload status banner shown at the top of the Progress screen. */

export function DeloadBanner({
  progression,
}: {
  progression: ProgressionResponse | null;
}) {
  if (!progression) {
    return null;
  }

  if (!progression.shouldDeload) {
    return (
      <div className="flex items-start gap-2 rounded-xl border border-gym-success/40 bg-gym-success/5 px-3 py-2">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gym-success" />
        <p className="text-xs leading-relaxed text-gym-text-muted">
          No deload due — keep adding clean reps at target RPE.
          {progression.ignoredLowEnergySessions > 0
            ? ` ${progression.ignoredLowEnergySessions} low-energy session(s) excluded from stall math.`
            : ''}
        </p>
      </div>
    );
  }

  return (
    <div className="card space-y-2 border-gym-warning/40 bg-gym-warning/5">
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-gym-warning" />
        <h2 className="font-medium text-gym-warning">Auto-Deload triggered</h2>
      </div>
      <p className="text-xs leading-relaxed text-gym-text-muted">
        {progression.reasons.join(' ') || 'A deload week is due.'}
      </p>
      <p className="text-[11px] text-gym-text-dim">
        Next week: ×{progression.deload.setsMultiplier} sets, RPE capped at{' '}
        {progression.deload.rpeCap}, weights ×
        {progression.deload.weightMultiplier}. {progression.deload.note}
      </p>
    </div>
  );
}
