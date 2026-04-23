'use client';
import { useEffect, useRef } from 'react';

interface ScoreRingProps {
  score: number;
  size?: number;
}

const GRADE = (s: number) =>
  s >= 85 ? { label: 'Excellent', color: '#10b981' } :
  s >= 70 ? { label: 'Good', color: '#8b5cf6' } :
  s >= 50 ? { label: 'Average', color: '#f59e0b' } :
  { label: 'Needs Work', color: '#ef4444' };

export function ScoreRing({ score, size = 180 }: ScoreRingProps) {
  const circleRef = useRef<SVGCircleElement>(null);
  const center = size / 2;
  const sw = 14;
  const radius = center - sw / 2 - 4;
  const circumference = 2 * Math.PI * radius;
  const grade = GRADE(score);

  useEffect(() => {
    const el = circleRef.current;
    if (!el) return;
    el.style.strokeDashoffset = String(circumference);
    requestAnimationFrame(() => {
      el.style.transition = 'stroke-dashoffset 1.4s cubic-bezier(0.34, 1.56, 0.64, 1)';
      el.style.strokeDashoffset = String(circumference * (1 - score / 100));
    });
  }, [score, circumference]);

  return (
    <div className="flex flex-col items-center gap-3">
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        {/* Glow */}
        <defs>
          <filter id="glow">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <circle cx={center} cy={center} r={radius} fill="none" stroke="rgba(128,128,128,0.12)" strokeWidth={sw} />
        <circle ref={circleRef} cx={center} cy={center} r={radius} fill="none"
          stroke={grade.color} strokeWidth={sw} strokeLinecap="round"
          strokeDasharray={circumference} strokeDashoffset={circumference}
          filter="url(#glow)"
        />
        <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central"
          style={{ transform: 'rotate(90deg)', transformOrigin: '50% 50%', fontSize: size / 4, fontWeight: 800, fill: grade.color }}>
          {score}
        </text>
        <text x="50%" y="65%" textAnchor="middle"
          style={{ transform: 'rotate(90deg)', transformOrigin: '50% 50%', fontSize: size / 12, fill: 'currentColor', opacity: 0.5 }}>
          / 100
        </text>
      </svg>
      <span className="rounded-full border px-3 py-1 text-sm font-semibold" style={{ color: grade.color, borderColor: `${grade.color}40`, background: `${grade.color}12` }}>
        {grade.label}
      </span>
    </div>
  );
}
