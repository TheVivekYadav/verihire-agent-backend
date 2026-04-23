'use client';
import { useEffect, useRef } from 'react';

interface CircularRingProps {
  value: number;       // 0-100
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  label?: string;
  sublabel?: string;
  showValue?: boolean;
}

export function CircularRing({
  value,
  size = 88,
  strokeWidth = 7,
  color = '#8b5cf6',
  trackColor,
  label,
  sublabel,
  showValue = true,
}: CircularRingProps) {
  const circleRef = useRef<SVGCircleElement>(null);
  const center = size / 2;
  const radius = center - strokeWidth / 2 - 2;
  const circumference = 2 * Math.PI * radius;

  // Resolve trackColor from CSS var if not provided
  const track = trackColor ?? 'rgba(128,128,128,0.15)';

  useEffect(() => {
    const el = circleRef.current;
    if (!el) return;
    // Start from 0 then animate to target
    el.style.strokeDashoffset = String(circumference);
    const target = circumference * (1 - Math.min(value, 100) / 100);
    requestAnimationFrame(() => {
      el.style.transition = 'stroke-dashoffset 1.1s cubic-bezier(0.34, 1.56, 0.64, 1)';
      el.style.strokeDashoffset = String(target);
    });
  }, [value, circumference]);

  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        {/* Track */}
        <circle cx={center} cy={center} r={radius} fill="none" stroke={track} strokeWidth={strokeWidth} />
        {/* Progress */}
        <circle
          ref={circleRef}
          cx={center} cy={center} r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference}
        />
        {showValue && (
          <text
            x="50%" y="50%"
            textAnchor="middle"
            dominantBaseline="central"
            style={{ transform: 'rotate(90deg)', transformOrigin: '50% 50%', fontSize: size / 4.2, fontWeight: 700, fill: color }}
          >
            {value}%
          </text>
        )}
      </svg>
      {label && <p className="text-foreground text-xs font-semibold capitalize text-center leading-tight">{label}</p>}
      {sublabel && <p className="text-muted-foreground text-[10px] text-center">{sublabel}</p>}
    </div>
  );
}
