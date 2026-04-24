'use client';

interface DataPoint { score: number; date: string; topic: string; }

const W = 540;
const H = 160;
const PAD = { t: 16, r: 16, b: 32, l: 36 };
const CHART_W = W - PAD.l - PAD.r;
const CHART_H = H - PAD.t - PAD.b;

function xOf(i: number, total: number) {
  return PAD.l + (total <= 1 ? CHART_W / 2 : (i / (total - 1)) * CHART_W);
}
function yOf(score: number) {
  return PAD.t + CHART_H - (Math.min(score, 100) / 100) * CHART_H;
}

export function SVGLineChart({ data }: { data: DataPoint[] }) {
  if (!data || data.length === 0) return null;

  const pts = data.map((d, i) => ({ x: xOf(i, data.length), y: yOf(d.score), ...d }));
  const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaD = `${pathD} L${pts[pts.length - 1].x.toFixed(1)},${(PAD.t + CHART_H).toFixed(1)} L${pts[0].x.toFixed(1)},${(PAD.t + CHART_H).toFixed(1)}Z`;

  // Y-axis labels
  const yLabels = [0, 25, 50, 75, 100];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" preserveAspectRatio="none">
      <defs>
        <linearGradient id="scoreAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Grid lines */}
      {yLabels.map((v) => {
        const y = yOf(v);
        return (
          <g key={v}>
            <line x1={PAD.l} y1={y} x2={W - PAD.r} y2={y} stroke="currentColor" strokeOpacity="0.08" strokeWidth="1" />
            <text x={PAD.l - 4} y={y} textAnchor="end" dominantBaseline="middle" fontSize="9" fill="currentColor" fillOpacity="0.4">
              {v}
            </text>
          </g>
        );
      })}

      {/* Area fill */}
      <path d={areaD} fill="url(#scoreAreaGrad)" />

      {/* Line */}
      <path d={pathD} fill="none" stroke="#8b5cf6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

      {/* Data points */}
      {pts.map((p, i) => {
        const col = p.score >= 70 ? '#10b981' : p.score >= 50 ? '#f59e0b' : '#ef4444';
        return (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="4" fill={col} stroke="white" strokeWidth="1.5" />
            {/* X-axis label for first, mid, last */}
            {(i === 0 || i === Math.floor((data.length - 1) / 2) || i === data.length - 1) && (
              <text x={p.x} y={H - 4} textAnchor="middle" fontSize="8" fill="currentColor" fillOpacity="0.4">
                {new Date(p.date).toLocaleDateString([], { month: 'short', day: 'numeric' })}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
