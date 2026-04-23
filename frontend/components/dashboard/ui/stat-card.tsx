'use client';
import { AnimatedCounter } from './animated-counter';

interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  unit?: string;
  accent: string;   // tailwind bg class, e.g. 'bg-violet-500'
  gradient: string; // e.g. 'from-violet-500/20 to-transparent'
}

export function StatCard({ icon, label, value, unit = '', accent, gradient }: StatCardProps) {
  const isNumber = typeof value === 'number';
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5`}>
      {/* Subtle gradient background */}
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${gradient} opacity-40`} />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-muted-foreground text-xs font-medium mb-2">{label}</p>
          <p className="text-foreground text-3xl font-extrabold tracking-tight leading-none">
            {isNumber ? <AnimatedCounter value={value as number} suffix={unit} /> : <>{value}{unit}</>}
          </p>
        </div>
        <div className={`${accent} bg-opacity-15 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
