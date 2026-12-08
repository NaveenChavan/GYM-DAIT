import type { ComplianceStatus } from '../lib/coachTypes';

const STATUS_STYLES: Record<
  ComplianceStatus,
  { label: string; className: string }
> = {
  new: { label: 'New', className: 'badge bg-gym-info/20 text-gym-info' },
  green: { label: 'On Track', className: 'badge badge-success' },
  yellow: { label: 'Slipping', className: 'badge badge-warning' },
  red: { label: 'Drop-off Risk', className: 'badge badge-danger' },
};

/** Traffic-light badge for the coach compliance board. */

export function ComplianceBadge({
  status,
  reason,
}: {
  status: ComplianceStatus;
  reason?: string;
}) {
  const style = STATUS_STYLES[status];
  return (
    <span className={style.className} title={reason}>
      {style.label}
    </span>
  );
}
