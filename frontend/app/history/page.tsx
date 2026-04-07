'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Mic } from 'lucide-react';
import { ScoreSparkline } from '@/components/dashboard/score-sparkline';

interface InterviewSession {
  _id: string;
  topic: string;
  score: number;
  summary: string;
  startedAt: string;
  endedAt: string;
  questionsAsked: { question: string; answer?: string; rating?: number; feedback?: string }[];
}

export default function HistoryPage() {
  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [topicFilter, setTopicFilter] = useState<string>('all');

  useEffect(() => {
    fetch('/api/interview/history')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data) => setSessions(data.sessions ?? data.interviews ?? data ?? []))
      .catch((err) => setError(String(err.message ?? err)))
      .finally(() => setLoading(false));
  }, []);

  const topics = useMemo(() => {
    const set = new Set(sessions.map((s) => s.topic).filter(Boolean));
    return Array.from(set).sort();
  }, [sessions]);

  const filtered = useMemo(
    () => (topicFilter === 'all' ? sessions : sessions.filter((s) => s.topic === topicFilter)),
    [sessions, topicFilter],
  );

  // Sparkline: scores in chronological order (oldest first)
  const sparklineScores = useMemo(() => {
    return [...filtered]
      .sort((a, b) => {
        const aTime = a.startedAt ? new Date(a.startedAt).getTime() : new Date(a.endedAt).getTime();
        const bTime = b.startedAt ? new Date(b.startedAt).getTime() : new Date(b.endedAt).getTime();
        return aTime - bTime;
      })
      .map((s) => s.score ?? 0);
  }, [filtered]);

  const avgScore = useMemo(
    () => (filtered.length > 0 ? Math.round(filtered.reduce((sum, s) => sum + (s.score ?? 0), 0) / filtered.length) : 0),
    [filtered],
  );

  return (
    <div className="bg-background min-h-screen px-6 py-8">
      <div className="mx-auto max-w-4xl">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <Mic className="h-6 w-6 text-primary" />
          <h1 className="text-foreground text-2xl font-bold">Interview History</h1>
        </div>

        {/* Score trend + stats row */}
        {!loading && !error && sessions.length > 1 && (
          <div className="border-border bg-card mb-6 flex flex-wrap items-center gap-6 rounded-xl border p-4 shadow-sm">
            <div>
              <p className="text-muted-foreground text-xs font-medium">Score Trend</p>
              <ScoreSparkline scores={sparklineScores} width={150} height={36} className="mt-1" />
            </div>
            <div className="text-center">
              <p className="text-muted-foreground text-xs font-medium">Sessions</p>
              <p className="text-foreground text-2xl font-bold">{filtered.length}</p>
            </div>
            <div className="text-center">
              <p className="text-muted-foreground text-xs font-medium">Avg Score</p>
              <p
                className="text-2xl font-bold"
                style={{
                  color: avgScore >= 70 ? '#10b981' : avgScore >= 50 ? '#f59e0b' : '#ef4444',
                }}
              >
                {avgScore}%
              </p>
            </div>
            {/* Topic filter */}
            {topics.length > 1 && (
              <div className="ml-auto">
                <label className="text-muted-foreground mb-1 block text-xs font-medium">Filter by topic</label>
                <select
                  value={topicFilter}
                  onChange={(e) => setTopicFilter(e.target.value)}
                  className="border-border bg-background text-foreground rounded-lg border px-3 py-1.5 text-sm"
                >
                  <option value="all">All topics</option>
                  {topics.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {loading && (
          <div className="flex h-48 items-center justify-center">
            <div className="border-primary h-8 w-8 animate-spin rounded-full border-2 border-t-transparent" />
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
            <p className="text-muted-foreground text-sm">
              {sessions.length === 0
                ? 'No interviews yet. Start one from the dashboard!'
                : 'No sessions match the selected filter.'}
            </p>
            {sessions.length === 0 && (
              <Link
                href="/"
                className="bg-primary text-primary-foreground mt-4 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold hover:opacity-90"
              >
                Go to Dashboard
              </Link>
            )}
          </div>
        )}

        {!loading && !error && filtered.length > 0 && (
          <div className="space-y-4">
            {filtered.map((session) => {
              const date = session.startedAt || session.endedAt;
              return (
                <Link
                  key={session._id}
                  href={`/history/${session._id}`}
                  className="border-border bg-card group flex items-center justify-between rounded-xl border p-5 shadow-sm transition-all hover:border-primary/40 hover:shadow-md"
                >
                  <div className="flex items-center gap-4">
                    <div className="bg-primary/10 flex h-10 w-10 items-center justify-center rounded-lg">
                      <BarChart3 className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-foreground font-semibold capitalize">
                        {session.topic ?? 'Interview'}
                      </p>
                      <p className="text-muted-foreground text-xs">
                        {date ? new Date(date).toLocaleString() : 'Unknown date'}
                        {' · '}
                        {session.questionsAsked?.length ?? 0} question
                        {(session.questionsAsked?.length ?? 0) !== 1 ? 's' : ''}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      (session.score ?? 0) >= 70
                        ? 'bg-emerald-500/15 text-emerald-600'
                        : (session.score ?? 0) >= 50
                          ? 'bg-amber-500/15 text-amber-600'
                          : 'bg-red-500/15 text-red-600'
                    }`}
                  >
                    {session.score ?? 0}%
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
