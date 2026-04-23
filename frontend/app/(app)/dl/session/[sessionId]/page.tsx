'use client';

import { ArrowLeft, CheckCircle, Cpu, Loader2, Send, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

interface DlQuestion {
  id: string;
  questionText: string;
  questionType: 'simulation' | 'conceptual' | 'design';
  inputVector?: Record<string, number>;
  userAnswer?: string;
  aiEvaluation?: string;
  rating?: number;
  askedAt: string;
  answeredAt?: string;
}

interface DlAiFeedback {
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  generatedAt: string;
}

interface DlSession {
  id: string;
  circuitId: string;
  status: 'active' | 'completed';
  questionsAsked: DlQuestion[];
  score?: number;
  summary?: string;
  aiFeedback?: DlAiFeedback;
  startedAt: string;
  endedAt?: string;
}

const QUESTION_TYPE_STYLES: Record<string, string> = {
  simulation: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  conceptual: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
  design: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
};

const RATING_COLOR = (r: number) => {
  if (r >= 8) return 'text-emerald-600 dark:text-emerald-400';
  if (r >= 5) return 'text-amber-600 dark:text-amber-400';
  return 'text-rose-600 dark:text-rose-400';
};

export default function DlSessionPage() {
  const params = useParams();
  const sessionId = params?.sessionId as string;

  const [session, setSession] = useState<DlSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [currentQuestion, setCurrentQuestion] = useState<DlQuestion | null>(null);
  const [answer, setAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [asking, setAsking] = useState(false);
  const [ending, setEnding] = useState(false);
  const [maxQuestions, setMaxQuestions] = useState(5);

  const bottomRef = useRef<HTMLDivElement>(null);

  const loadSession = async () => {
    const res = await fetch(`/api/dl/sessions/${sessionId}`);
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    return data.session as DlSession;
  };

  useEffect(() => {
    if (!sessionId) return;
    setLoading(true);

    // Load session + config in parallel
    Promise.all([
      fetch(`/api/dl/sessions/${sessionId}`).then((r) => r.json()),
      fetch('/api/dl/config').then((r) => r.json()).catch(() => ({ config: null })),
    ])
      .then(([sessionData, cfgData]) => {
        if (sessionData.error) { setError(sessionData.error); return; }
        setSession(sessionData.session);
        if (cfgData.config?.maxQuestionsPerSession) {
          setMaxQuestions(cfgData.config.maxQuestionsPerSession);
        }
      })
      .catch(() => setError('Failed to load session'))
      .finally(() => setLoading(false));
  }, [sessionId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [session?.questionsAsked.length, currentQuestion]);

  async function handleAskQuestion() {
    if (!session) return;
    setAsking(true);
    setError(null);
    try {
      const res = await fetch(`/api/dl/sessions/${sessionId}/ask`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      setCurrentQuestion(data.question);
    } finally {
      setAsking(false);
    }
  }

  async function handleSubmitAnswer() {
    if (!currentQuestion || !answer.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/dl/sessions/${sessionId}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId: currentQuestion.id, answer: answer.trim() }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }

      // Refresh session to show answered question
      setAnswer('');
      setCurrentQuestion(null);
      const updated = await loadSession();
      setSession(updated);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEndSession() {
    if (!session) return;
    if (!confirm('End session? This will generate your final AI feedback report.')) return;
    setEnding(true);
    setError(null);
    try {
      const res = await fetch(`/api/dl/sessions/${sessionId}/end`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      setSession(data.session);
    } finally {
      setEnding(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="text-muted-foreground h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">{error ?? 'Session not found.'}</p>
        <Link href="/dl" className="text-primary text-sm underline">
          Back to circuits
        </Link>
      </div>
    );
  }

  const answeredCount = session.questionsAsked.filter((q) => q.answeredAt).length;
  const isCompleted = session.status === 'completed';
  const canAskMore = !isCompleted && answeredCount < maxQuestions && !currentQuestion;
  const canEnd = !isCompleted && session.questionsAsked.length > 0 && !currentQuestion;

  return (
    <div className="bg-background min-h-screen">
      {/* Header */}
      <div className="border-border bg-card border-b px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center gap-4">
          <Link href={`/dl/${session.circuitId}`} className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-blue-500 shrink-0" />
              <h1 className="text-foreground truncate text-base font-bold">Interview Session</h1>
            </div>
            <p className="text-muted-foreground text-xs">
              {answeredCount} / {maxQuestions} questions answered
              {isCompleted && ' · Completed'}
            </p>
          </div>
          {!isCompleted && session.questionsAsked.length > 0 && (
            <button
              onClick={() => void handleEndSession()}
              disabled={ending || !!currentQuestion}
              className="flex items-center gap-2 rounded-lg border border-amber-400 px-4 py-2 text-sm font-semibold text-amber-600 hover:bg-amber-50 disabled:opacity-50 dark:text-amber-400 dark:hover:bg-amber-950"
            >
              {ending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trophy className="h-4 w-4" />}
              End Session
            </button>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-6 py-8">
        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
            {error}
          </div>
        )}

        {/* Answered questions history */}
        <div className="mb-6 space-y-6">
          {session.questionsAsked.map((q, i) => (
            <div key={q.id} className="border-border bg-card rounded-xl border p-5 shadow-sm">
              <div className="mb-3 flex items-start gap-3">
                <span className="text-muted-foreground mt-0.5 text-xs font-bold">Q{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${QUESTION_TYPE_STYLES[q.questionType] ?? ''}`}
                    >
                      {q.questionType}
                    </span>
                    {q.inputVector && (
                      <span className="text-muted-foreground font-mono text-xs">
                        inputs: {Object.entries(q.inputVector).map(([k, v]) => `${k}=${v}`).join(', ')}
                      </span>
                    )}
                  </div>
                  <p className="text-foreground text-sm font-medium leading-relaxed">{q.questionText}</p>
                </div>
              </div>

              {q.userAnswer && (
                <div className="mt-3 space-y-3">
                  {/* User answer */}
                  <div className="flex justify-end">
                    <div className="bg-primary/10 max-w-[85%] rounded-2xl rounded-tr-sm px-4 py-3 text-sm">
                      <p className="text-foreground whitespace-pre-wrap">{q.userAnswer}</p>
                    </div>
                  </div>
                  {/* AI evaluation */}
                  {q.aiEvaluation && (
                    <div className="flex justify-start">
                      <div className="bg-muted max-w-[85%] rounded-2xl rounded-tl-sm px-4 py-3 text-sm">
                        <p className="text-foreground whitespace-pre-wrap">{q.aiEvaluation}</p>
                        {q.rating !== undefined && (
                          <p className={`mt-2 text-xs font-bold ${RATING_COLOR(q.rating)}`}>
                            Rating: {q.rating}/10
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Current unanswered question */}
        {currentQuestion && (
          <div className="border-blue-300 bg-card mb-6 rounded-xl border-2 p-5 shadow-sm dark:border-blue-700">
            <div className="mb-3 flex items-start gap-3">
              <span className="text-muted-foreground mt-0.5 text-xs font-bold">
                Q{session.questionsAsked.length + 1}
              </span>
              <div className="flex-1 min-w-0">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${QUESTION_TYPE_STYLES[currentQuestion.questionType] ?? ''}`}
                  >
                    {currentQuestion.questionType}
                  </span>
                  {currentQuestion.inputVector && (
                    <span className="text-muted-foreground font-mono text-xs">
                      inputs: {Object.entries(currentQuestion.inputVector).map(([k, v]) => `${k}=${v}`).join(', ')}
                    </span>
                  )}
                </div>
                <p className="text-foreground text-sm font-medium leading-relaxed">
                  {currentQuestion.questionText}
                </p>
              </div>
            </div>

            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Type your answer here…"
              rows={5}
              className="border-border bg-background text-foreground mt-3 w-full resize-none rounded-lg border p-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={() => void handleSubmitAnswer()}
              disabled={submitting || !answer.trim()}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Submit Answer
            </button>
          </div>
        )}

        {/* Ask next question button */}
        {canAskMore && (
          <button
            onClick={() => void handleAskQuestion()}
            disabled={asking}
            className="border-border bg-card hover:bg-accent mb-6 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed p-5 text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {asking ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating question…
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Ask Next Question ({answeredCount}/{maxQuestions})
              </>
            )}
          </button>
        )}

        {/* End session prompt when all questions answered */}
        {!isCompleted && answeredCount >= maxQuestions && !currentQuestion && (
          <div className="border-border bg-card mb-6 rounded-xl border p-6 text-center">
            <CheckCircle className="text-emerald-500 mx-auto mb-3 h-8 w-8" />
            <h3 className="text-foreground mb-1 font-semibold">All Questions Complete!</h3>
            <p className="text-muted-foreground mb-4 text-sm">
              You&apos;ve answered all {maxQuestions} questions. Click below to get your AI feedback report.
            </p>
            <button
              onClick={() => void handleEndSession()}
              disabled={ending}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-60"
            >
              {ending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trophy className="h-4 w-4" />}
              Generate Final Report
            </button>
          </div>
        )}

        {/* Final results card */}
        {isCompleted && (
          <div className="border-border bg-card rounded-xl border p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950">
                <Trophy className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <h2 className="text-foreground text-lg font-bold">Session Complete</h2>
                {session.score !== undefined && (
                  <p className="text-muted-foreground text-sm">
                    Final score:{' '}
                    <span
                      className={`font-bold ${
                        session.score >= 70
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : session.score >= 40
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {session.score}/100
                    </span>
                  </p>
                )}
              </div>
            </div>

            {session.summary && (
              <div className="mb-4">
                <p className="text-muted-foreground mb-1 text-xs font-semibold uppercase tracking-wide">
                  Summary
                </p>
                <p className="text-foreground/80 text-sm leading-relaxed">{session.summary}</p>
              </div>
            )}

            {session.aiFeedback && (
              <div className="grid gap-4 sm:grid-cols-3">
                {session.aiFeedback.strengths.length > 0 && (
                  <div className="rounded-xl bg-emerald-50 p-4 dark:bg-emerald-950/30">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                      Strengths
                    </p>
                    <ul className="space-y-1">
                      {session.aiFeedback.strengths.map((s, i) => (
                        <li key={i} className="text-xs text-emerald-800 dark:text-emerald-300">
                          • {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {session.aiFeedback.weaknesses.length > 0 && (
                  <div className="rounded-xl bg-rose-50 p-4 dark:bg-rose-950/30">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-400">
                      Areas to Improve
                    </p>
                    <ul className="space-y-1">
                      {session.aiFeedback.weaknesses.map((w, i) => (
                        <li key={i} className="text-xs text-rose-800 dark:text-rose-300">
                          • {w}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {session.aiFeedback.recommendations.length > 0 && (
                  <div className="rounded-xl bg-blue-50 p-4 dark:bg-blue-950/30">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                      Recommendations
                    </p>
                    <ul className="space-y-1">
                      {session.aiFeedback.recommendations.map((r, i) => (
                        <li key={i} className="text-xs text-blue-800 dark:text-blue-300">
                          • {r}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href={`/dl/${session.circuitId}`}
                className="border-border rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-muted"
              >
                Back to Circuit
              </Link>
              <Link
                href="/dl"
                className="border-border rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-muted"
              >
                All Circuits
              </Link>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}
