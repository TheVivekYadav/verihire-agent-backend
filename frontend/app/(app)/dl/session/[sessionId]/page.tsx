'use client';

import { ArrowLeft, CheckCircle, Cpu, Loader2, Send, Trophy, Zap } from 'lucide-react';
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

interface DlAiFeedback { strengths: string[]; weaknesses: string[]; recommendations: string[]; generatedAt: string; }

interface DlSession {
  id: string; circuitId: string; status: 'active' | 'completed';
  questionsAsked: DlQuestion[]; score?: number; summary?: string;
  aiFeedback?: DlAiFeedback; startedAt: string; endedAt?: string;
}

const Q_COLORS: Record<string, string> = {
  simulation: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  conceptual: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  design:     'bg-amber-500/20 text-amber-300 border-amber-500/30',
};

const ratingColor = (r: number) =>
  r >= 8 ? 'text-emerald-400' : r >= 5 ? 'text-amber-400' : 'text-rose-400';

export default function DlSessionPage() {
  const { sessionId } = useParams() as { sessionId: string };

  const [session, setSession]     = useState<DlSession | null>(null);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState<string | null>(null);
  const [currentQ, setCurrentQ]   = useState<DlQuestion | null>(null);
  const [answer, setAnswer]       = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [asking, setAsking]       = useState(false);
  const [ending, setEnding]       = useState(false);
  const [maxQ, setMaxQ]           = useState(5);
  const [autoCountdown, setAutoCountdown] = useState<number | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadSession = async () => {
    const r = await fetch(`/api/dl/sessions/${sessionId}`);
    const d = await r.json();
    if (d.error) throw new Error(d.error);
    return d.session as DlSession;
  };

  useEffect(() => {
    if (!sessionId) return;
    Promise.all([
      fetch(`/api/dl/sessions/${sessionId}`).then(r => r.json()),
      fetch('/api/dl/config').then(r => r.json()).catch(() => ({ config: null })),
    ]).then(([sd, cfg]) => {
      if (sd.error) { setError(sd.error); return; }
      setSession(sd.session);
      if (cfg.config?.maxQuestionsPerSession) setMaxQ(cfg.config.maxQuestionsPerSession);
      // Auto-ask first question
      if (sd.session.status === 'active' && sd.session.questionsAsked.length === 0) {
        void askQuestion(sd.session);
      }
    }).catch(() => setError('Failed to load session'))
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [session?.questionsAsked.length, currentQ]);

  async function askQuestion(_session?: DlSession) {
    const s = _session ?? session;
    if (!s || s.status === 'completed') return;
    setAsking(true); setError(null);
    try {
      const res = await fetch(`/api/dl/sessions/${sessionId}/ask`, { method: 'POST' });
      const d = await res.json();
      if (!res.ok) { setError(d.error); return; }
      setCurrentQ(d.question);
    } finally { setAsking(false); }
  }

  async function handleSubmit() {
    if (!currentQ || !answer.trim()) return;
    setSubmitting(true); setError(null);
    try {
      const res = await fetch(`/api/dl/sessions/${sessionId}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId: currentQ.id, answer: answer.trim() }),
      });
      const d = await res.json();
      if (!res.ok) { setError(d.error); return; }
      setAnswer('');
      setCurrentQ(null);
      const updated = await loadSession();
      setSession(updated);
      // Auto-ask next if not at limit
      const answered = updated.questionsAsked.filter(q => q.answeredAt).length;
      if (updated.status === 'active' && answered < maxQ) {
        startCountdown(() => void askQuestion(updated));
      }
    } finally { setSubmitting(false); }
  }

  function startCountdown(cb: () => void) {
    setAutoCountdown(2);
    let n = 2;
    countdownRef.current = setInterval(() => {
      n -= 1;
      setAutoCountdown(n);
      if (n <= 0) {
        clearInterval(countdownRef.current!);
        setAutoCountdown(null);
        cb();
      }
    }, 1000);
  }

  async function handleEnd() {
    if (!session || !confirm('End session and generate your feedback report?')) return;
    setEnding(true); setError(null);
    try {
      const res = await fetch(`/api/dl/sessions/${sessionId}/end`, { method: 'POST' });
      const d = await res.json();
      if (!res.ok) { setError(d.error); return; }
      setSession(d.session);
    } finally { setEnding(false); }
  }

  if (loading) return (
    <div className="flex h-screen items-center justify-center bg-[#0a140e]">
      <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
    </div>
  );
  if (!session) return (
    <div className="flex h-screen flex-col items-center justify-center gap-4 bg-[#0a140e]">
      <p className="text-white/50">{error ?? 'Session not found.'}</p>
      <Link href="/dl" className="text-sm text-emerald-400 underline">Back to circuits</Link>
    </div>
  );

  const answered = session.questionsAsked.filter(q => q.answeredAt).length;
  const isCompleted = session.status === 'completed';

  return (
    <div className="min-h-screen bg-[#0a140e] text-white">
      {/* Header */}
      <div className="sticky top-0 z-10 border-b border-white/10 bg-[#0d1a10]/90 px-6 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-4">
          <Link href={`/dl/${session.circuitId}`} className="text-white/40 hover:text-white">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <Cpu className="h-4 w-4 shrink-0 text-emerald-400" />
          <div className="flex-1 min-w-0">
            <h1 className="text-sm font-bold truncate">AI Interview Session</h1>
            <p className="text-[11px] text-white/40">
              {answered}/{maxQ} answered{isCompleted ? ' · Complete' : ''}
            </p>
          </div>
          {/* Progress bar */}
          <div className="hidden w-32 sm:block">
            <div className="h-1.5 rounded-full bg-white/10">
              <div
                className="h-1.5 rounded-full bg-emerald-500 transition-all"
                style={{ width: `${Math.min((answered / maxQ) * 100, 100)}%` }}
              />
            </div>
          </div>
          {!isCompleted && session.questionsAsked.length > 0 && (
            <button
              onClick={() => void handleEnd()}
              disabled={ending || !!currentQ}
              className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
            >
              {ending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trophy className="h-3.5 w-3.5" />}
              End Session
            </button>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-6 py-8 space-y-5">
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
            {error}
          </div>
        )}

        {/* Answered questions */}
        {session.questionsAsked.map((q, i) => (
          <div key={q.id} className="rounded-xl border border-white/10 bg-white/5 p-5">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-white/30">Q{i + 1}</span>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${Q_COLORS[q.questionType] ?? ''}`}>
                {q.questionType}
              </span>
              {q.inputVector && (
                <span className="font-mono text-[10px] text-white/30">
                  {Object.entries(q.inputVector).map(([k, v]) => `${k}=${v}`).join(', ')}
                </span>
              )}
            </div>
            <p className="text-sm font-medium leading-relaxed text-white/90">{q.questionText}</p>

            {q.userAnswer && (
              <div className="mt-4 space-y-3">
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-emerald-500/10 border border-emerald-500/20 px-4 py-3">
                    <p className="whitespace-pre-wrap text-sm text-white/80">{q.userAnswer}</p>
                  </div>
                </div>
                {q.aiEvaluation && (
                  <div className="flex justify-start">
                    <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white/5 border border-white/10 px-4 py-3">
                      <div className="flex items-center gap-1.5 mb-2">
                        <Zap className="h-3 w-3 text-emerald-400" />
                        <span className="text-[10px] font-semibold text-emerald-400">AI Feedback</span>
                      </div>
                      <p className="whitespace-pre-wrap text-sm text-white/70">{q.aiEvaluation}</p>
                      {q.rating !== undefined && (
                        <p className={`mt-2 text-xs font-bold ${ratingColor(q.rating)}`}>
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

        {/* Current question */}
        {currentQ && (
          <div className="rounded-xl border-2 border-emerald-500/40 bg-emerald-500/5 p-5">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-white/30">Q{session.questionsAsked.length + 1}</span>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${Q_COLORS[currentQ.questionType] ?? ''}`}>
                {currentQ.questionType}
              </span>
            </div>
            <p className="mb-4 text-sm font-medium leading-relaxed text-white/90">{currentQ.questionText}</p>
            <textarea
              value={answer}
              onChange={e => setAnswer(e.target.value)}
              placeholder="Type your answer…"
              rows={4}
              className="w-full resize-none rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-white placeholder:text-white/20 focus:border-emerald-500/50 focus:outline-none focus:ring-1 focus:ring-emerald-500/30"
            />
            <button
              onClick={() => void handleSubmit()}
              disabled={submitting || !answer.trim()}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-black hover:bg-emerald-400 disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {submitting ? 'Evaluating…' : 'Submit Answer'}
            </button>
          </div>
        )}

        {/* AI typing / countdown */}
        {(asking || autoCountdown !== null) && (
          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-5 py-4">
            <Zap className="h-4 w-4 shrink-0 text-emerald-400 animate-pulse" />
            {asking ? (
              <div className="flex gap-1.5">
                {[0,1,2].map(i => (
                  <span key={i} className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-bounce"
                    style={{ animationDelay: `${i * 150}ms` }} />
                ))}
              </div>
            ) : (
              <p className="text-xs text-white/50">Next question in {autoCountdown}s…</p>
            )}
          </div>
        )}

        {/* All done → generate report */}
        {!isCompleted && answered >= maxQ && !currentQ && (
          <div className="rounded-xl border border-white/10 bg-white/5 p-6 text-center">
            <CheckCircle className="mx-auto mb-3 h-8 w-8 text-emerald-400" />
            <h3 className="mb-1 font-semibold">All Questions Complete!</h3>
            <p className="mb-4 text-sm text-white/50">Generate your final AI feedback report.</p>
            <button
              onClick={() => void handleEnd()}
              disabled={ending}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-black hover:bg-amber-400 disabled:opacity-60"
            >
              {ending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trophy className="h-4 w-4" />}
              Generate Final Report
            </button>
          </div>
        )}

        {/* Final results */}
        {isCompleted && (
          <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20">
                <Trophy className="h-5 w-5 text-amber-400" />
              </div>
              <div>
                <h2 className="text-lg font-bold">Session Complete</h2>
                {session.score !== undefined && (
                  <p className="text-sm text-white/50">
                    Score: <span className={`font-bold ${session.score >= 70 ? 'text-emerald-400' : session.score >= 40 ? 'text-amber-400' : 'text-rose-400'}`}>
                      {session.score}/100
                    </span>
                  </p>
                )}
              </div>
            </div>
            {session.summary && <p className="mb-5 text-sm leading-relaxed text-white/70">{session.summary}</p>}
            {session.aiFeedback && (
              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  { key: 'strengths' as const, label: 'Strengths', cls: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' },
                  { key: 'weaknesses' as const, label: 'Areas to Improve', cls: 'bg-rose-500/10 border-rose-500/20 text-rose-300' },
                  { key: 'recommendations' as const, label: 'Recommendations', cls: 'bg-blue-500/10 border-blue-500/20 text-blue-300' },
                ].map(({ key, label, cls }) => (
                  session.aiFeedback![key].length > 0 && (
                    <div key={key} className={`rounded-xl border p-4 ${cls}`}>
                      <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest opacity-70">{label}</p>
                      <ul className="space-y-1">
                        {session.aiFeedback![key].map((s, i) => (
                          <li key={i} className="text-xs opacity-80">• {s}</li>
                        ))}
                      </ul>
                    </div>
                  )
                ))}
              </div>
            )}
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href={`/dl/${session.circuitId}`} className="rounded-lg border border-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/5">
                Back to Circuit
              </Link>
              <Link href="/dl" className="rounded-lg border border-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/5">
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
