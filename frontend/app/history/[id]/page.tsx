'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Mic, MessageSquare } from 'lucide-react';

interface QuestionEntry {
  question: string;
  userAnswer?: string;
  rating?: number;
  feedback?: string;
}

interface InterviewDetail {
  sessionId: string;
  topicName: string;
  score: number;
  summary: string;
  startedAt: string;
  endedAt: string;
  questionsAsked: QuestionEntry[];
}

export default function HistoryDetailPage() {
  const params = useParams();
  const id = typeof params.id === 'string' ? params.id : Array.isArray(params.id) ? params.id[0] : '';
  const [session, setSession] = useState<InterviewDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/interview/${id}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data) => setSession(data.interview ?? data))
      .catch((err) => setError(String(err.message ?? err)))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <div className="bg-background min-h-screen px-6 py-8">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/history"
          className="text-muted-foreground mb-6 inline-flex items-center gap-2 text-sm hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to History
        </Link>

        {loading && (
          <div className="flex h-48 items-center justify-center">
            <div className="border-primary h-8 w-8 animate-spin rounded-full border-2 border-t-transparent" />
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        )}

        {!loading && !error && session && (
          <>
            {/* Header */}
            <div className="border-border bg-card mb-6 rounded-xl border p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-3">
                <div className="bg-primary/10 flex h-10 w-10 items-center justify-center rounded-lg">
                  <Mic className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h1 className="text-foreground text-xl font-bold capitalize">
                    {session.topicName ?? 'Interview'} Interview
                  </h1>
                  <p className="text-muted-foreground text-xs">
                    {session.endedAt
                      ? new Date(session.endedAt).toLocaleString()
                      : session.startedAt
                        ? new Date(session.startedAt).toLocaleString()
                        : 'Unknown date'}
                  </p>
                </div>
                <span
                  className={`ml-auto rounded-full px-4 py-1.5 text-sm font-bold ${
                    (session.score ?? 0) >= 70
                      ? 'bg-emerald-500/15 text-emerald-600'
                      : (session.score ?? 0) >= 50
                        ? 'bg-amber-500/15 text-amber-600'
                        : 'bg-red-500/15 text-red-600'
                  }`}
                >
                  {session.score ?? 0} / 100
                </span>
              </div>

              {session.summary && (
                <div className="bg-muted/40 rounded-lg p-4">
                  <p className="text-foreground text-sm font-medium mb-1">Feedback Summary</p>
                  <p className="text-muted-foreground text-sm">{session.summary}</p>
                </div>
              )}
            </div>

            {/* Transcript */}
            {session.questionsAsked && session.questionsAsked.length > 0 && (
              <div className="border-border bg-card rounded-xl border p-6 shadow-sm">
                <h2 className="text-foreground mb-4 flex items-center gap-2 text-lg font-semibold">
                  <MessageSquare className="h-5 w-5 text-primary" />
                  Transcript ({session.questionsAsked.length} question{session.questionsAsked.length !== 1 ? 's' : ''})
                </h2>
                <div className="space-y-5">
                  {session.questionsAsked.map((q, i) => (
                    <div key={i} className="bg-muted/30 rounded-lg p-4">
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <p className="text-foreground text-sm font-semibold">Q{i + 1}. {q.question}</p>
                        {q.rating != null && (
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                              q.rating >= 7
                                ? 'bg-emerald-500/15 text-emerald-600'
                                : q.rating >= 5
                                  ? 'bg-amber-500/15 text-amber-600'
                                  : 'bg-red-500/15 text-red-600'
                            }`}
                          >
                            {q.rating}/10
                          </span>
                        )}
                      </div>
                      {q.userAnswer && (
                        <p className="text-muted-foreground mb-2 text-sm">
                          <span className="font-medium text-foreground">A: </span>
                          {q.userAnswer}
                        </p>
                      )}
                      {q.feedback && (
                        <p className="text-xs text-muted-foreground italic">{q.feedback}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
