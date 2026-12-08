import type { TrainingMethod } from '@coachos/shared';

/** Method labels use the exact badge names from PRD §4.4. */

const LABELS: Record<TrainingMethod, string> = {
  straight: 'STRAIGHT',
  top_backoff: 'TOP / BACK-OFF',
  rpt: 'RPT',
  superset: 'SUPERSET',
  diamond_pyramid: 'PYRAMID',
  drop_set: 'DROP SET',
  myo_reps: 'MYO-REPS',
  giant_set: 'GIANT SET',
};

const STYLES: Record<TrainingMethod, string> = {
  straight: 'bg-gym-border/50 text-gym-text-muted',
  top_backoff: 'bg-gym-primary/15 text-gym-primary',
  rpt: 'bg-gym-info/15 text-gym-info',
  superset: 'bg-gym-warning/15 text-gym-warning',
  diamond_pyramid: 'bg-gym-info/15 text-gym-info',
  drop_set: 'bg-gym-danger/15 text-gym-danger',
  myo_reps: 'bg-gym-warning/15 text-gym-warning',
  giant_set: 'bg-gym-danger/15 text-gym-danger',
};

export function MethodBadge({ method }: { method: TrainingMethod }) {
  return (
    <span className={`badge ${STYLES[method]}`}>{LABELS[method]}</span>
  );
}
