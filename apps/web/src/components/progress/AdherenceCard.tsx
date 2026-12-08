export function AdherenceCard({
  label,
  percent,
  detail,
}: {
  label: string;
  percent: number | null;
  detail: string;
}) {
  const width = percent === null ? 0 : Math.min(100, percent);
  return (
    <div className="card space-y-2">
      <p className="text-xs text-gym-text-muted">{label}</p>
      <p className="font-mono text-2xl font-semibold text-gym-primary">
        {percent === null ? '—' : `${percent}%`}
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-gym-surface-elevated">
        <div
          className="h-full rounded-full bg-gym-primary"
          style={{ width: `${width}%` }}
        />
      </div>
      <p className="text-[11px] text-gym-text-dim">{detail}</p>
    </div>
  );
}
