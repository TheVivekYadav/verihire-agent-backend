interface SparklineProps {
  scores: number[];
  width?: number;
  height?: number;
  className?: string;
}

export function ScoreSparkline({ scores, width = 120, height = 32, className = '' }: SparklineProps) {
  if (!scores || scores.length < 2) return null;

  const min = Math.min(...scores, 0);
  const max = Math.max(...scores, 100);
  const range = max - min || 1;
  const stepX = width / (scores.length - 1);

  const points = scores.map((s, i) => ({
    x: i * stepX,
    y: height - ((s - min) / range) * (height - 4) - 2,
  }));

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  // Color based on last score
  const last = scores[scores.length - 1];
  const color = last >= 70 ? '#10b981' : last >= 50 ? '#f59e0b' : '#ef4444';

  // Fill area under curve
  const areaPoints = [
    `0,${height}`,
    ...points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`),
    `${width},${height}`,
  ].join(' ');

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      aria-hidden
    >
      <polygon points={areaPoints} fill={color} fillOpacity={0.1} />
      <polyline
        points={polyline}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* End dot */}
      <circle
        cx={points[points.length - 1].x}
        cy={points[points.length - 1].y}
        r={2.5}
        fill={color}
      />
    </svg>
  );
}
