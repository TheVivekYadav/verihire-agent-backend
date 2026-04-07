'use client';

interface RadarDataPoint {
  label: string;
  score: number;
}

interface RadarChartProps {
  data: RadarDataPoint[];
  size?: number;
}

function polarToCartesian(
  cx: number,
  cy: number,
  r: number,
  angleRad: number,
): { x: number; y: number } {
  return {
    x: cx + r * Math.sin(angleRad),
    y: cy - r * Math.cos(angleRad),
  };
}

function scoreColor(score: number): string {
  if (score >= 70) return '#10b981';
  if (score >= 50) return '#f59e0b';
  return '#ef4444';
}

export function RadarChart({ data, size = 220 }: RadarChartProps) {
  if (!data || data.length < 3) return null;

  const cx = size / 2;
  const cy = size / 2;
  const maxR = size / 2 - 30;
  const n = data.length;
  const step = (2 * Math.PI) / n;

  // Build polygon points for the data
  const dataPoints = data.map((d, i) => {
    const r = (d.score / 100) * maxR;
    return polarToCartesian(cx, cy, r, i * step);
  });

  // Grid circles at 25%, 50%, 75%, 100%
  const gridLevels = [0.25, 0.5, 0.75, 1.0];

  // Axis lines
  const axisPoints = data.map((_, i) => polarToCartesian(cx, cy, maxR, i * step));

  // Label positions (slightly outside maxR)
  const labelPoints = data.map((_, i) => polarToCartesian(cx, cy, maxR + 18, i * step));

  const polyPoints = dataPoints.map((p) => `${p.x},${p.y}`).join(' ');

  // Average score for the fill color
  const avgScore = data.reduce((s, d) => s + d.score, 0) / data.length;
  const fillColor = scoreColor(avgScore);

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
      {/* Grid circles */}
      {gridLevels.map((level) => {
        const gridPts = data.map((_, i) =>
          polarToCartesian(cx, cy, maxR * level, i * step),
        );
        return (
          <polygon
            key={level}
            points={gridPts.map((p) => `${p.x},${p.y}`).join(' ')}
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.08}
            strokeWidth={1}
          />
        );
      })}

      {/* Axis lines */}
      {axisPoints.map((p, i) => (
        <line
          key={i}
          x1={cx}
          y1={cy}
          x2={p.x}
          y2={p.y}
          stroke="currentColor"
          strokeOpacity={0.1}
          strokeWidth={1}
        />
      ))}

      {/* Data polygon */}
      <polygon
        points={polyPoints}
        fill={fillColor}
        fillOpacity={0.15}
        stroke={fillColor}
        strokeWidth={2}
        strokeOpacity={0.8}
      />

      {/* Data points */}
      {dataPoints.map((p, i) => (
        <circle
          key={i}
          cx={p.x}
          cy={p.y}
          r={3.5}
          fill={scoreColor(data[i].score)}
          stroke="white"
          strokeWidth={1}
        />
      ))}

      {/* Labels */}
      {labelPoints.map((p, i) => (
        <text
          key={i}
          x={p.x}
          y={p.y + 4}
          textAnchor="middle"
          fontSize={9}
          fill="currentColor"
          opacity={0.7}
        >
          {data[i].label.length > 10 ? data[i].label.slice(0, 9) + '…' : data[i].label}
        </text>
      ))}

      {/* Score labels on data points */}
      {dataPoints.map((p, i) => (
        <text
          key={`score-${i}`}
          x={p.x}
          y={p.y - 8}
          textAnchor="middle"
          fontSize={8}
          fontWeight="600"
          fill={scoreColor(data[i].score)}
        >
          {data[i].score}%
        </text>
      ))}
    </svg>
  );
}
