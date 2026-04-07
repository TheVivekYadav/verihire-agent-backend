'use client';

import { TrendingUp, ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import Link from 'next/link';

interface LearningPathItem {
  topic: string;
  currentScore: number;
  sessions: number;
  reason: string;
}

interface StatsV2 {
  totalInterviews: number;
  averageScore: number;
  currentStreak: number;
  skillGaps: { topic: string; avgScore: number; sessions: number }[];
  improvement: { delta: number; description: string };
  topSkills: { topic: string; avgScore: number; sessions: number }[];
}

function scoreColor(score: number): string {
  if (score >= 70) return '#10b981';
  if (score >= 50) return '#f59e0b';
  return '#ef4444';
}

export function SkillGapCard() {
  const [recommendations, setRecommendations] = useState<LearningPathItem[]>([]);
  const [stats, setStats] = useState<StatsV2 | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/profile/learning-path')
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/api/dashboard/stats-v2')
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([pathData, statsData]) => {
      if (pathData?.recommendations) setRecommendations(pathData.recommendations);
      if (statsData) setStats(statsData);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="border-border bg-card rounded-xl border p-5 shadow-sm">
        <div className="flex h-32 items-center justify-center">
          <div className="border-primary h-6 w-6 animate-spin rounded-full border-2 border-t-transparent" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Streak + improvement row */}
      {stats && (stats.currentStreak > 0 || stats.improvement.delta !== 0) && (
        <div className="border-border bg-card flex flex-wrap gap-4 rounded-xl border p-4 shadow-sm">
          {stats.currentStreak > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-2xl">🔥</span>
              <div>
                <p className="text-foreground text-sm font-semibold">
                  {stats.currentStreak}-day streak
                </p>
                <p className="text-muted-foreground text-xs">Keep it up!</p>
              </div>
            </div>
          )}
          {stats.improvement.delta !== 0 && (
            <div className="flex items-center gap-2">
              <span className={`text-2xl ${stats.improvement.delta > 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                {stats.improvement.delta > 0 ? '📈' : '📉'}
              </span>
              <div>
                <p className="text-foreground text-sm font-semibold">
                  {stats.improvement.delta > 0 ? '+' : ''}{stats.improvement.delta} pts
                </p>
                <p className="text-muted-foreground text-xs">{stats.improvement.description}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Recommended focus */}
      <div className="border-border bg-card rounded-xl border p-5 shadow-sm">
        <h2 className="text-foreground mb-4 flex items-center gap-2 text-base font-semibold">
          <TrendingUp className="h-4 w-4 text-blue-500" />
          Recommended Focus
        </h2>

        {recommendations.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Complete more interviews to get personalised recommendations.
          </p>
        ) : (
          <ul className="space-y-3">
            {recommendations.map((item, i) => (
              <li key={item.topic} className="group">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground text-xs font-mono w-4">{i + 1}.</span>
                    <span className="text-foreground text-sm font-medium capitalize">
                      {item.topic}
                    </span>
                    <span
                      className="rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                      style={{
                        background: `${scoreColor(item.currentScore)}20`,
                        color: scoreColor(item.currentScore),
                      }}
                    >
                      {item.reason}
                    </span>
                  </div>
                  <Link
                    href={`/interview?topic=${encodeURIComponent(item.topic)}`}
                    className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-primary"
                  >
                    Practice <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-1.5 rounded-full transition-all duration-500"
                      style={{
                        width: `${item.currentScore}%`,
                        backgroundColor: scoreColor(item.currentScore),
                      }}
                    />
                  </div>
                  <span className="text-muted-foreground w-8 text-right text-xs">
                    {item.currentScore}%
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Top skills */}
      {stats && stats.topSkills.length > 0 && (
        <div className="border-border bg-card rounded-xl border p-5 shadow-sm">
          <h2 className="text-foreground mb-3 text-sm font-semibold">🏆 Your Strengths</h2>
          <div className="flex flex-wrap gap-2">
            {stats.topSkills.map((s) => (
              <span
                key={s.topic}
                className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
                style={{ background: '#10b98115', color: '#10b981' }}
              >
                {s.topic}
                <span className="opacity-70">{s.avgScore}%</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
