/**
 * Zero-dependency SVG line chart for the Progress screen.
 * Uses a fixed 320×140 viewBox so it scales to any card width.
 */

export interface SimpleLineChartPoint {
  label: string;
  value: number;
}

export function SimpleLineChart({
  points,
  ariaLabel,
  unit = '',
  emptyLabel = 'No data logged yet.',
}: {
  points: readonly SimpleLineChartPoint[];
  ariaLabel: string;
  unit?: string;
  emptyLabel?: string;
}) {
  if (points.length === 0) {
    return (
      <p className="rounded-xl bg-gym-surface-elevated px-3 py-6 text-center text-xs text-gym-text-dim">
        {emptyLabel}
      </p>
    );
  }

  const width = 320;
  const height = 140;
  const padding = { top: 14, right: 10, bottom: 26, left: 42 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;

  const values = points.map((point) => point.value);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const spread = rawMax - rawMin || Math.max(1, Math.abs(rawMax) * 0.1);
  const min = rawMin - spread * 0.15;
  const max = rawMax + spread * 0.15;

  const xAt = (index: number) =>
    padding.left +
    (points.length === 1 ? plotWidth / 2 : (index / (points.length - 1)) * plotWidth);
  const yAt = (value: number) =>
    padding.top + (1 - (value - min) / (max - min)) * plotHeight;

  const line = points
    .map((point, index) => `${xAt(index).toFixed(1)},${yAt(point.value).toFixed(1)}`)
    .join(' ');
  const area = `${padding.left},${padding.top + plotHeight} ${line} ${
    padding.left + plotWidth
  },${padding.top + plotHeight}`;
  const first = points[0];
  const latest = points[points.length - 1];
  if (!first || !latest) {
    return null;
  }

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-mono text-lg font-semibold text-gym-primary">
          {latest.value.toFixed(1)}
          {unit ? <span className="ml-1 text-xs text-gym-text-dim">{unit}</span> : null}
        </p>
        <p className="text-[11px] text-gym-text-dim">{latest.label}</p>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label={ariaLabel}
      >
        {[0, 0.5, 1].map((fraction) => {
          const y = padding.top + plotHeight * fraction;
          const tick = max - (max - min) * fraction;
          return (
            <g key={fraction}>
              <line
                x1={padding.left}
                x2={padding.left + plotWidth}
                y1={y}
                y2={y}
                stroke="#2a2a2a"
                strokeWidth="1"
              />
              <text
                x={padding.left - 6}
                y={y + 3}
                textAnchor="end"
                fontSize="8"
                fill="#737373"
              >
                {tick.toFixed(0)}
              </text>
            </g>
          );
        })}

        {points.length > 1 ? (
          <polygon points={area} fill="rgba(234, 179, 8, 0.12)" />
        ) : null}
        {points.length > 1 ? (
          <polyline
            points={line}
            fill="none"
            stroke="#eab308"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null}
        {points.map((point, index) => (
          <circle
            key={`${point.label}-${index}`}
            cx={xAt(index)}
            cy={yAt(point.value)}
            r={points.length === 1 ? 4 : 2.5}
            fill="#eab308"
          />
        ))}

        <text
          x={padding.left}
          y={height - 8}
          fontSize="8"
          fill="#737373"
        >
          {points[0]?.label}
        </text>
        {points.length > 1 ? (
          <text
            x={padding.left + plotWidth}
            y={height - 8}
            textAnchor="end"
            fontSize="8"
            fill="#737373"
          >
            {latest.label}
          </text>
        ) : null}
      </svg>
    </div>
  );
}
