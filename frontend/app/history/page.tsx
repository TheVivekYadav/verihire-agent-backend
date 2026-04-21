'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Mic } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

interface InterviewSession {
  sessionId: string;
  topicName: string;
  score: number;
  summary: string;
  startedAt: string;
  endedAt: string;
  questionsAsked: { question: string; userAnswer?: string; rating?: number; feedback?: string }[];
}

export default function HistoryPage() {
  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/interview/history')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data) => setSessions(data.sessions ?? []))
      .catch((err) => setError(String(err.message ?? err)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="bg-background min-h-screen px-6 py-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex items-center gap-3">
          <Mic className="h-6 w-6 text-primary" />
          <h1 className="text-foreground text-2xl font-bold">Interview History</h1>
        </div>

        {loading && (
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="border-border bg-card flex items-center justify-between rounded-xl border p-5 shadow-sm">
                <div className="flex items-center gap-4">
                  <Skeleton className="h-10 w-10 rounded-lg" />
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                </div>
                <Skeleton className="h-6 w-14 rounded-full" />
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {!loading && !error && sessions.length === 0 && (
          <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
            <p className="text-muted-foreground text-sm">No interviews yet. Start one from the dashboard!</p>
            <Link
              href="/"
              className="bg-primary text-primary-foreground mt-4 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold hover:opacity-90"
            >
              Go to Dashboard
            </Link>
          </div>
        )}

        {!loading && !error && sessions.length > 0 && (
          <div className="space-y-4">
            {sessions.map((session) => (
              <Link
                key={session.sessionId}
                href={`/history/${session.sessionId}`}
                className="border-border bg-card group flex items-center justify-between rounded-xl border p-5 shadow-sm transition-all hover:shadow-md hover:border-primary/40"
              >
                <div className="flex items-center gap-4">
                  <div className="bg-primary/10 flex h-10 w-10 items-center justify-center rounded-lg">
                    <BarChart3 className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-foreground font-semibold capitalize">{session.topicName ?? 'Interview'}</p>
                    <p className="text-muted-foreground text-xs">
                      {session.startedAt
                        ? new Date(session.startedAt).toLocaleString()
                        : session.endedAt
                          ? new Date(session.endedAt).toLocaleString()
                          : 'Unknown date'}
                      {' · '}
                      {session.questionsAsked?.length ?? 0} question{(session.questionsAsked?.length ?? 0) !== 1 ? 's' : ''}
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
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
