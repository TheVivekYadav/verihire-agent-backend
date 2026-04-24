'use client';
import { TrendingUp, AlertTriangle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { SVGLineChart } from './ui/svg-line-chart';

interface TrendPoint { date: string; score: number; topic: string; }
interface WeakArea { topic: string; averageScore: number; count: number; }

function scoreBarColor(s: number) {
  return s >= 70 ? 'bg-emerald-500' : s >= 50 ? 'bg-amber-500' : 'bg-red-500';
}

export function TrendsPanel({ trend, weakAreas, loading }: {
  trend: TrendPoint[]; weakAreas: WeakArea[]; loading: boolean;
}) {
  if (loading) return (
    <div className="space-y-6">
      <Skeleton className="h-52 w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Score trend */}
      <div className="border-border bg-card rounded-2xl border p-6 shadow-sm">
        <h2 className="text-foreground mb-4 flex items-center gap-2 font-semibold">
          <TrendingUp className="h-4 w-4 text-violet-500" /> Score History
        </h2>
        {trend.length === 0 ? (
          <p className="text-muted-foreground text-sm py-10 text-center">Complete interviews to see your score trend.</p>
        ) : (
          <div className="rounded-xl bg-muted/20 p-3">
            <SVGLineChart data={trend} />
          </div>
        )}
      </div>

      {/* Weak areas */}
      <div className="border-border bg-card rounded-2xl border p-6 shadow-sm">
        <h2 className="text-foreground mb-4 flex items-center gap-2 font-semibold">
          <AlertTriangle className="h-4 w-4 text-amber-500" /> Areas to Improve
          <span className="text-muted-foreground text-xs font-normal">(avg &lt; 60%)</span>
        </h2>
        {weakAreas.length === 0 ? (
          <p className="text-muted-foreground text-sm py-6 text-center">No weak areas — great work! Complete more interviews for deeper insights.</p>
        ) : (
          <ul className="space-y-4">
            {weakAreas.map((area, i) => (
              <li key={i}>
                <div className="mb-1.5 flex items-center justify-between">
                  <div>
                    <span className="text-foreground text-sm font-medium capitalize">{area.topic}</span>
                    <span className="text-muted-foreground text-xs ml-2">({area.count} session{area.count !== 1 ? 's' : ''})</span>
                  </div>
                  <span className="text-sm font-bold text-amber-600">{area.averageScore}%</span>
                </div>
                <div className="bg-muted h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${scoreBarColor(area.averageScore)}`}
                    style={{ width: `${Math.min(area.averageScore, 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
