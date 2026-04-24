'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CheckCircle, AlertTriangle, Sparkles, Loader2, TrendingUp, Clock, Mic } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { ScoreRing } from '@/components/history/score-ring';
import { TranscriptView } from '@/components/history/transcript-view';

// ─── Types ───────────────────────────────────────────────
interface QuestionEntry { question: string; userAnswer?: string; rating?: number; feedback?: string; }
interface ScoreBreakdown { technical: number; communication: number; problemSolving: number; clarity: number; }
interface AiFeedback { strengths: string[]; weaknesses: string[]; recommendations: string[]; scoreBreakdown: ScoreBreakdown; generatedAt: string; }
interface InterviewDetail {
  sessionId: string; topicName: string; score: number; summary: string;
  startedAt: string; endedAt: string; questionsAsked: QuestionEntry[]; aiFeedback?: AiFeedback;
}
interface Benchmark { userScore: number; platformAverage: number; percentile: number; totalResponses: number; }

const BREAKDOWN_META: Record<string, { color: string; label: string }> = {
  technical: { color: '#3b82f6', label: 'Technical' },
  communication: { color: '#10b981', label: 'Communication' },
  problemSolving: { color: '#8b5cf6', label: 'Problem Solving' },
  clarity: { color: '#f59e0b', label: 'Clarity' },
};

function duration(start: string, end: string) {
  const mins = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000);
  return mins >= 60 ? `${Math.floor(mins/60)}h ${mins%60}m` : `${mins} min`;
}

// ─── Sub-components ───────────────────────────────────────
function ScoreBreakdownCard({ breakdown }: { breakdown: ScoreBreakdown }) {
  return (
    <div className="border-border bg-card rounded-2xl border p-6 shadow-sm">
      <h2 className="text-foreground mb-4 flex items-center gap-2 font-semibold">
        <Sparkles className="h-4 w-4 text-violet-500" /> Score Breakdown
      </h2>
      <div className="grid grid-cols-2 gap-4">
        {(Object.entries(breakdown) as [string, number][]).map(([key, val]) => {
          const meta = BREAKDOWN_META[key];
          return (
            <div key={key} className="rounded-xl bg-muted/40 p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-muted-foreground capitalize">{meta?.label ?? key}</span>
                <span className="text-sm font-bold" style={{ color: meta?.color }}>{val}%</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full transition-all duration-1000"
                  style={{ width: `${Math.min(val, 100)}%`, background: meta?.color }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AiFeedbackCard({ feedback, onGenerate, loading, error }: {
  feedback?: AiFeedback; onGenerate: () => void; loading: boolean; error: string | null;
}) {
  return (
    <div className="border-border bg-card rounded-2xl border p-6 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-foreground flex items-center gap-2 font-semibold">
          <Sparkles className="h-4 w-4 text-violet-500" /> AI Analysis Report
        </h2>
        {!feedback && (
          <button onClick={onGenerate} disabled={loading}
            className="flex items-center gap-1.5 rounded-xl bg-violet-500 px-4 py-1.5 text-sm font-semibold text-white hover:bg-violet-600 disabled:opacity-60">
            {loading ? <><Loader2 className="h-3.5 w-3.5 animate-spin"/>Generating…</> : <><Sparkles className="h-3.5 w-3.5"/>Generate</>}
          </button>
        )}
      </div>
      {error && <p className="mb-3 rounded-xl bg-red-50 dark:bg-red-950 px-3 py-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
      {!feedback && !loading && <p className="text-muted-foreground text-sm">Generate a detailed analysis of this session — strengths, weaknesses, and next steps.</p>}
      {feedback && (
        <>
          {feedback.scoreBreakdown && <ScoreBreakdownCard breakdown={feedback.scoreBreakdown} />}
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {/* Strengths */}
            {feedback.strengths.length > 0 && (
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-50/50 dark:bg-emerald-950/30 p-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wide">
                  <CheckCircle className="h-3.5 w-3.5"/>Strengths
                </p>
                <ul className="space-y-1.5">
                  {feedback.strengths.map((s,i)=>(
                    <li key={i} className="text-xs text-foreground flex items-start gap-1.5">
                      <span className="text-emerald-500 mt-0.5">✓</span>{s}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {/* Weaknesses */}
            {feedback.weaknesses.length > 0 && (
              <div className="rounded-xl border border-amber-500/20 bg-amber-50/50 dark:bg-amber-950/30 p-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wide">
                  <AlertTriangle className="h-3.5 w-3.5"/>To Improve
                </p>
                <ul className="space-y-1.5">
                  {feedback.weaknesses.map((w,i)=>(
                    <li key={i} className="text-xs text-foreground flex items-start gap-1.5">
                      <span className="text-amber-500 mt-0.5">!</span>{w}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {/* Recommendations */}
            {feedback.recommendations.length > 0 && (
              <div className="rounded-xl border border-violet-500/20 bg-violet-50/50 dark:bg-violet-950/30 p-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-violet-600 dark:text-violet-400 uppercase tracking-wide">
                  <Sparkles className="h-3.5 w-3.5"/>Next Steps
                </p>
                <ul className="space-y-1.5">
                  {feedback.recommendations.map((r,i)=>(
                    <li key={i} className="text-xs text-foreground flex items-start gap-1.5">
                      <span className="text-violet-500 mt-0.5">→</span>{r}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function BenchmarkCard({ benchmark }: { benchmark: Benchmark }) {
  const userBar = Math.min(benchmark.userScore, 100);
  const avgBar = Math.min(benchmark.platformAverage, 100);
  return (
    <div className="border-border bg-card rounded-2xl border p-6 shadow-sm">
      <h2 className="text-foreground mb-4 flex items-center gap-2 font-semibold">
        <TrendingUp className="h-4 w-4 text-blue-500"/>Performance vs. Platform
      </h2>
      <div className="space-y-4">
        <div>
          <div className="flex justify-between mb-1 text-xs font-medium">
            <span className="text-foreground">Your Score</span>
            <span className="text-violet-600 font-bold">{benchmark.userScore}%</span>
          </div>
          <div className="h-3 rounded-full bg-muted overflow-hidden">
            <div className="h-full rounded-full bg-violet-500 transition-all duration-1000" style={{ width: `${userBar}%` }} />
          </div>
        </div>
        <div>
          <div className="flex justify-between mb-1 text-xs font-medium">
            <span className="text-foreground">Platform Average</span>
            <span className="text-blue-600 font-bold">{benchmark.platformAverage}%</span>
          </div>
          <div className="h-3 rounded-full bg-muted overflow-hidden">
            <div className="h-full rounded-full bg-blue-400 transition-all duration-1000" style={{ width: `${avgBar}%` }} />
          </div>
        </div>
        <div className="flex gap-4 text-center">
          <div className="flex-1 rounded-xl bg-muted/40 py-2">
            <p className="text-lg font-extrabold text-violet-600">{benchmark.percentile}<span className="text-xs">th</span></p>
            <p className="text-xs text-muted-foreground">Percentile</p>
          </div>
          <div className="flex-1 rounded-xl bg-muted/40 py-2">
            <p className="text-lg font-extrabold text-foreground">{benchmark.totalResponses}</p>
            <p className="text-xs text-muted-foreground">Total attempts</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────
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
      .then(r => r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))
      .then(data => {
        const s = data.interview ?? data;
        setSession(s);
        if (s?.topicName) {
          fetch(`/api/dashboard/benchmark?topic=${encodeURIComponent(s.topicName)}`)
            .then(r => r.ok ? r.json() : null).then(b => b && setBenchmark(b)).catch(() => {});
        }
      })
      .catch(err => setError(String(err.message ?? err)))
      .finally(() => setLoading(false));
  }, [id]);

  const generateAiReport = useCallback(async () => {
    if (!id || aiFeedbackLoading) return;
    setAiFeedbackLoading(true); setAiFeedbackError(null);
    try {
      const res = await fetch(`/api/interview/${id}/feedback`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      setSession(prev => prev ? { ...prev, aiFeedback: data.feedback } : prev);
    } catch (err) { setAiFeedbackError(String((err as Error).message ?? err)); }
    finally { setAiFeedbackLoading(false); }
  }, [id, aiFeedbackLoading]);

  return (
    <div className="bg-background min-h-screen px-6 py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <Link href="/history" className="text-muted-foreground inline-flex items-center gap-1.5 text-sm hover:text-foreground">
          <ArrowLeft className="h-4 w-4"/> Back to History
        </Link>

        {loading && (
          <div className="space-y-4">
            <Skeleton className="h-64 w-full rounded-2xl"/>
            <Skeleton className="h-48 w-full rounded-2xl"/>
          </div>
        )}
        {!loading && error && (
          <div className="rounded-2xl border border-red-300 bg-red-50 dark:bg-red-950 p-5 text-red-700 dark:text-red-400 text-sm">{error}</div>
        )}

        {!loading && !error && session && (
          <>
            {/* ── Hero card ─── */}
            <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-8 shadow-sm">
              <div className="pointer-events-none absolute -top-10 -right-10 h-40 w-40 rounded-full bg-primary/8 blur-3xl"/>
              <div className="flex flex-col items-center gap-6 md:flex-row md:items-start">
                <ScoreRing score={session.score ?? 0} />
                <div className="flex-1 text-center md:text-left">
                  <div className="flex items-center gap-2 justify-center md:justify-start mb-1">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10">
                      <Mic className="h-4 w-4 text-primary"/>
                    </div>
                    <h1 className="text-foreground text-2xl font-extrabold capitalize">{session.topicName ?? 'Interview'}</h1>
                  </div>
                  <p className="text-muted-foreground text-sm mb-4">
                    {session.endedAt ? new Date(session.endedAt).toLocaleString() : new Date(session.startedAt).toLocaleString()}
                    {session.startedAt && session.endedAt && (
                      <span className="ml-2 inline-flex items-center gap-1 text-muted-foreground"><Clock className="h-3 w-3"/>{duration(session.startedAt, session.endedAt)}</span>
                    )}
                  </p>
                  {/* Quick stats */}
                  <div className="flex flex-wrap gap-3 justify-center md:justify-start">
                    <span className="rounded-xl bg-muted/60 px-3 py-1.5 text-sm font-semibold">
                      {session.questionsAsked?.length ?? 0} Questions Asked
                    </span>
                    {benchmark && (
                      <span className="rounded-xl bg-violet-500/10 text-violet-600 border border-violet-500/20 px-3 py-1.5 text-sm font-semibold">
                        Top {100 - benchmark.percentile}% of candidates
                      </span>
                    )}
                  </div>
                  {session.summary && (
                    <div className="mt-4 rounded-xl bg-muted/40 px-4 py-3">
                      <p className="text-foreground text-sm font-medium mb-0.5">Summary</p>
                      <p className="text-muted-foreground text-sm">{session.summary}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ── Benchmark ─── */}
            {benchmark && benchmark.totalResponses > 1 && <BenchmarkCard benchmark={benchmark}/>}

            {/* ── AI Feedback ─── */}
            <AiFeedbackCard feedback={session.aiFeedback} onGenerate={generateAiReport} loading={aiFeedbackLoading} error={aiFeedbackError}/>

            {/* ── Transcript ─── */}
            {session.questionsAsked?.length > 0 && <TranscriptView questions={session.questionsAsked}/>}
          </>
        )}
      </div>
    </div>
  );
}
