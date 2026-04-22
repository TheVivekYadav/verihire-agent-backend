'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Mic, MessageSquare, Sparkles, TrendingUp, AlertTriangle, CheckCircle, Loader2 } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

interface QuestionEntry {
  question: string;
  userAnswer?: string;
  rating?: number;
  feedback?: string;
}

interface ScoreBreakdown {
  technical: number;
  communication: number;
  problemSolving: number;
  clarity: number;
}

interface AiFeedback {
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  scoreBreakdown: ScoreBreakdown;
  generatedAt: string;
}

interface InterviewDetail {
  sessionId: string;
  topicName: string;
  score: number;
  summary: string;
  startedAt: string;
  endedAt: string;
  questionsAsked: QuestionEntry[];
  aiFeedback?: AiFeedback;
}

interface Benchmark {
  userScore: number;
  platformAverage: number;
  percentile: number;
  totalResponses: number;
}

const SCORE_COLORS: Record<string, string> = {
  technical: 'bg-blue-500',
  communication: 'bg-emerald-500',
  problemSolving: 'bg-violet-500',
  clarity: 'bg-amber-500',
};

export default function HistoryDetailPage() {
  const params = useParams();
  const id = typeof params.id === 'string' ? params.id : Array.isArray(params.id) ? params.id[0] : '';
  const [session, setSession] = useState<InterviewDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aiFeedbackLoading, setAiFeedbackLoading] = useState(false);
  const [aiFeedbackError, setAiFeedbackError] = useState<string | null>(null);
  const [benchmark, setBenchmark] = useState<Benchmark | null>(null);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/interview/${id}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data) => {
        const s = data.interview ?? data;
        setSession(s);
        // Fetch benchmark once we have the topic
        if (s?.topicName) {
          fetch(`/api/dashboard/benchmark?topic=${encodeURIComponent(s.topicName)}`)
            .then((r) => r.ok ? r.json() : null)
            .then((b) => b && setBenchmark(b))
            .catch(() => {});
        }
      })
      .catch((err) => setError(String(err.message ?? err)))
      .finally(() => setLoading(false));
  }, [id]);

  const generateAiReport = useCallback(async () => {
    if (!id || aiFeedbackLoading) return;
    setAiFeedbackLoading(true);
    setAiFeedbackError(null);
    try {
      const res = await fetch(`/api/interview/${id}/feedback`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      setSession((prev) => prev ? { ...prev, aiFeedback: data.feedback } : prev);
    } catch (err) {
      setAiFeedbackError(String((err as Error).message ?? err));
    } finally {
      setAiFeedbackLoading(false);
    }
  }, [id, aiFeedbackLoading]);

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
          <div className="space-y-6">
            {/* Header skeleton */}
            <div className="border-border bg-card rounded-xl border p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-lg" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="h-8 w-20 rounded-full" />
              </div>
              <Skeleton className="h-16 w-full rounded-lg" />
            </div>
            {/* Transcript skeleton */}
            <div className="border-border bg-card rounded-xl border p-6 shadow-sm space-y-4">
              <Skeleton className="h-6 w-40" />
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="bg-muted/30 rounded-lg p-4 space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-3 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              ))}
            </div>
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

            {/* Performance benchmark */}
            {benchmark && benchmark.totalResponses > 1 && (
              <div className="border-border bg-card mb-6 rounded-xl border p-6 shadow-sm">
                <h2 className="text-foreground mb-3 flex items-center gap-2 text-lg font-semibold">
                  <TrendingUp className="h-5 w-5 text-blue-500" />
                  Performance Benchmark
                </h2>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-2xl font-bold text-foreground">{benchmark.userScore}%</p>
                    <p className="text-xs text-muted-foreground">Your Score</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">{benchmark.platformAverage}%</p>
                    <p className="text-xs text-muted-foreground">Platform Avg</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">{benchmark.percentile}th</p>
                    <p className="text-xs text-muted-foreground">Percentile</p>
                  </div>
                </div>
                <div className="mt-3 bg-muted/40 rounded-lg px-3 py-2">
                  <p className="text-xs text-muted-foreground">
                    Based on {benchmark.totalResponses} interview{benchmark.totalResponses !== 1 ? 's' : ''} on this topic.
                  </p>
                </div>
              </div>
            )}

            {/* AI Feedback report */}
            <div className="border-border bg-card mb-6 rounded-xl border p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-foreground flex items-center gap-2 text-lg font-semibold">
                  <Sparkles className="h-5 w-5 text-violet-500" />
                  AI Feedback Report
                </h2>
                {!session.aiFeedback && (
                  <button
                    onClick={generateAiReport}
                    disabled={aiFeedbackLoading}
                    className="inline-flex items-center gap-2 rounded-lg bg-violet-500 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-600 disabled:opacity-60 transition-colors"
                  >
                    {aiFeedbackLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Generating…
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Generate AI Report
                      </>
                    )}
                  </button>
                )}
              </div>

              {aiFeedbackError && (
                <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{aiFeedbackError}</p>
              )}

              {!session.aiFeedback && !aiFeedbackLoading && (
                <p className="text-muted-foreground text-sm">
                  Generate a detailed AI analysis of your interview performance including strengths, weaknesses, and recommendations.
                </p>
              )}

              {session.aiFeedback && (
                <div className="space-y-5">
                  {/* Score breakdown */}
                  <div>
                    <p className="text-foreground mb-2 text-sm font-semibold">Score Breakdown</p>
                    <div className="grid grid-cols-2 gap-3">
                      {(Object.entries(session.aiFeedback.scoreBreakdown) as [string, number][]).map(([key, val]) => (
                        <div key={key}>
                          <div className="mb-1 flex items-center justify-between">
                            <span className="text-xs capitalize text-muted-foreground">
                              {key.replace(/([A-Z])/g, ' $1').trim()}
                            </span>
                            <span className="text-xs font-semibold text-foreground">{val}%</span>
                          </div>
                          <div className="bg-muted h-1.5 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-700 ${SCORE_COLORS[key] ?? 'bg-primary'}`}
                              style={{ width: `${Math.min(val, 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Strengths */}
                  {session.aiFeedback.strengths.length > 0 && (
                    <div>
                      <p className="text-foreground mb-2 flex items-center gap-1.5 text-sm font-semibold">
                        <CheckCircle className="h-4 w-4 text-emerald-500" />
                        Strengths
                      </p>
                      <ul className="space-y-1.5">
                        {session.aiFeedback.strengths.map((s, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 text-xs">✓</span>
                            {s}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Weaknesses */}
                  {session.aiFeedback.weaknesses.length > 0 && (
                    <div>
                      <p className="text-foreground mb-2 flex items-center gap-1.5 text-sm font-semibold">
                        <AlertTriangle className="h-4 w-4 text-amber-500" />
                        Areas to Improve
                      </p>
                      <ul className="space-y-1.5">
                        {session.aiFeedback.weaknesses.map((w, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 text-xs">!</span>
                            {w}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Recommendations */}
                  {session.aiFeedback.recommendations.length > 0 && (
                    <div>
                      <p className="text-foreground mb-2 flex items-center gap-1.5 text-sm font-semibold">
                        <Sparkles className="h-4 w-4 text-violet-500" />
                        Recommendations
                      </p>
                      <ul className="space-y-1.5">
                        {session.aiFeedback.recommendations.map((r, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-violet-600 text-xs">→</span>
                            {r}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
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
