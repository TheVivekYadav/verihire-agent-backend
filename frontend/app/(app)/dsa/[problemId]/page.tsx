'use client';

import { ArrowLeft, Clock, Code2, Lightbulb, Loader2, Lock, Send, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useUser } from '@clerk/nextjs';

interface DsaProblem {
  id: string;
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;
  tags: string[];
  solution?: string;
  solutionExplanation?: string;
}

interface DsaAttempt {
  id: string;
  problemId: string;
  status: 'in_trial' | 'solution_viewed' | 're_attempt';
  trialStartedAt: string;
  trialEndsAt: string;
  solutionViewedAt?: string;
  markedUnderstoodAt?: string;
  isBlocked: boolean;
  hintsUsedToday: number;
  lastHintDate: string;
  totalHintsUsed: number;
}

interface DsaSubmission {
  id: string;
  submittedAt: string;
  pseudoCode: string;
  aiFeedback: string;
  isHintRequest: boolean;
  aiModel: string;
}

interface DsaConversation {
  submissions: DsaSubmission[];
}

const DIFFICULTY_STYLES: Record<string, string> = {
  easy: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  medium: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  hard: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
};

function msToReadable(ms: number): string {
  if (ms <= 0) return 'Expired';
  const h = Math.floor(ms / 3_600_000);
  const d = Math.floor(h / 24);
  if (d >= 1) return `${d}d ${h % 24}h remaining`;
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return `${h}h ${m}m remaining`;
}

export default function DsaWorkspacePage() {
  const params = useParams();
  const problemId = params?.problemId as string;
  const { user } = useUser();
  const isAdmin = user?.publicMetadata?.role === 'admin';

  const [problem, setProblem] = useState<DsaProblem | null>(null);
  const [attempt, setAttempt] = useState<DsaAttempt | null>(null);
  const [conversation, setConversation] = useState<DsaConversation | null>(null);
  const [solution, setSolution] = useState<{ solution: string; solutionExplanation: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [hintLoading, setHintLoading] = useState(false);
  const [solutionLoading, setSolutionLoading] = useState(false);
  const [markLoading, setMarkLoading] = useState(false);
  const [pseudoCode, setPseudoCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [maxHintsPerDay, setMaxHintsPerDay] = useState(3);
  const [timeRemaining, setTimeRemaining] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  // Load problem, attempt, and conversation
  useEffect(() => {
    if (!problemId) return;

    async function init() {
      setLoading(true);
      try {
        // Fetch problem
        const pRes = await fetch(`/api/dsa/problems/${problemId}`);
        if (!pRes.ok) { setError('Problem not found'); setLoading(false); return; }
        const pData = await pRes.json();
        setProblem(pData.problem);

        // Start/resume attempt
        const aRes = await fetch('/api/dsa/attempts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ problemId }),
        });
        const aData = await aRes.json();
        if (aData.attempt) setAttempt(aData.attempt);

        // Fetch config for maxHintsPerDay
        const cfgRes = await fetch('/api/dsa/problems');
        const cfgData = await cfgRes.json();
        const thisProb = (cfgData.problems ?? []).find((p: DsaProblem) => p.id === problemId);
        if (thisProb) setMaxHintsPerDay(thisProb.maxHintsPerDay ?? 3);

        // Load conversation
        if (aData.attempt?.id) {
          const cRes = await fetch(`/api/dsa/attempts/${aData.attempt.id}/conversation`);
          if (cRes.ok) {
            const cData = await cRes.json();
            setConversation(cData.conversation);
          }
        }
      } catch {
        setError('Failed to load workspace');
      } finally {
        setLoading(false);
      }
    }
    void init();
  }, [problemId]);

  // Trial countdown
  useEffect(() => {
    if (!attempt) return;
    const update = () => {
      const ms = new Date(attempt.trialEndsAt).getTime() - Date.now();
      setTimeRemaining(msToReadable(ms));
    };
    update();
    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, [attempt]);

  // Scroll to bottom when conversation updates
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation]);

  const trialExpired = attempt ? Date.now() >= new Date(attempt.trialEndsAt).getTime() : false;
  const canStartCoding = trialExpired || isAdmin;
  const hintsUsedToday =
    attempt?.lastHintDate === new Date().toISOString().slice(0, 10)
      ? (attempt?.hintsUsedToday ?? 0)
      : 0;
  const hintsRemaining = Math.max(0, maxHintsPerDay - hintsUsedToday);

  async function handleSubmit() {
    if (!attempt || !pseudoCode.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/dsa/attempts/${attempt.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pseudoCode: pseudoCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      setPseudoCode('');
      // Reload conversation
      const cRes = await fetch(`/api/dsa/attempts/${attempt.id}/conversation`);
      if (cRes.ok) setConversation((await cRes.json()).conversation);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleHint() {
    if (!attempt) return;
    setHintLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/dsa/attempts/${attempt.id}/hint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pseudoCode: pseudoCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      // Update hint count
      setAttempt((a) => a ? { ...a, hintsUsedToday: maxHintsPerDay - (data.hintsRemainingToday ?? 0) } : a);
      // Reload conversation
      const cRes = await fetch(`/api/dsa/attempts/${attempt.id}/conversation`);
      if (cRes.ok) setConversation((await cRes.json()).conversation);
    } finally {
      setHintLoading(false);
    }
  }

  async function handleViewSolution() {
    if (!attempt) return;
    setSolutionLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/dsa/attempts/${attempt.id}/view-solution`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      setSolution(data);
      setAttempt((a) => a ? { ...a, status: 'solution_viewed', solutionViewedAt: new Date().toISOString() } : a);
    } finally {
      setSolutionLoading(false);
    }
  }

  async function handleMarkUnderstood() {
    if (!attempt) return;
    setMarkLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/dsa/attempts/${attempt.id}/mark-understood`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      setAttempt(data.attempt);
    } finally {
      setMarkLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="text-muted-foreground h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!problem) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Problem not found.</p>
        <Link href="/dsa" className="text-primary text-sm underline">
          Back to problems
        </Link>
      </div>
    );
  }

  const isBlocked = attempt?.isBlocked ?? false;
  const solutionViewed = !!(attempt?.solutionViewedAt);

  return (
    <div className="bg-background min-h-screen">
      {/* Header */}
      <div className="border-border bg-card border-b px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center gap-4">
          <Link href="/dsa" className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-foreground truncate text-lg font-bold">{problem.title}</h1>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${DIFFICULTY_STYLES[problem.difficulty]}`}
              >
                {problem.difficulty}
              </span>
              <span className="text-muted-foreground text-xs">{problem.category}</span>
            </div>
          </div>
          {/* Trial countdown */}
          {attempt && !canStartCoding && !isBlocked && (
            <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <Clock className="h-4 w-4" />
              {timeRemaining}
            </div>
          )}
          {/* Hints badge */}
          {attempt && !isBlocked && (
            <div className="flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs">
              <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
              <span className="font-medium">{hintsRemaining}/{maxHintsPerDay}</span>
              <span className="text-muted-foreground">hints today</span>
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-6 py-8">
        {/* Blocked banner */}
        {isBlocked && (
          <div className="mb-6 rounded-xl border border-rose-300 bg-rose-50 p-4 dark:border-rose-800 dark:bg-rose-950">
            <p className="text-sm font-medium text-rose-700 dark:text-rose-300">
              🔒 You marked this problem as understood. Start a fresh attempt to practice again.
            </p>
            <Link
              href="/dsa"
              className="mt-2 inline-block text-sm text-rose-700 underline dark:text-rose-300"
            >
              Back to problem list →
            </Link>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
            {error}
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-2">
          {/* Left: problem + solution */}
          <div className="flex flex-col gap-6">
            {/* Problem description */}
            <div className="border-border bg-card rounded-xl border p-6 shadow-sm">
              <h2 className="text-foreground mb-3 text-base font-semibold">Problem</h2>
              <p className="text-foreground/80 whitespace-pre-wrap text-sm leading-relaxed">
                {problem.description}
              </p>
              {problem.tags.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {problem.tags.map((t) => (
                    <span
                      key={t}
                      className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Solution panel */}
            {canStartCoding && !isBlocked && (
              <div className="border-border bg-card rounded-xl border p-6 shadow-sm">
                <h2 className="text-foreground mb-3 flex items-center gap-2 text-base font-semibold">
                  <Trophy className="h-4 w-4 text-amber-500" />
                  Solution
                </h2>
                {solution ? (
                  <div className="space-y-4">
                    <div>
                      <p className="text-muted-foreground mb-1 text-xs font-medium uppercase tracking-wide">
                        Solution
                      </p>
                      <pre className="bg-muted overflow-auto rounded-lg p-4 text-sm">
                        {solution.solution}
                      </pre>
                    </div>
                    {solution.solutionExplanation && (
                      <div>
                        <p className="text-muted-foreground mb-1 text-xs font-medium uppercase tracking-wide">
                          Explanation
                        </p>
                        <p className="text-foreground/80 whitespace-pre-wrap text-sm leading-relaxed">
                          {solution.solutionExplanation}
                        </p>
                      </div>
                    )}
                    {solutionViewed && !isBlocked && (
                      <button
                        onClick={() => void handleMarkUnderstood()}
                        disabled={markLoading}
                        className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
                      >
                        {markLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trophy className="h-4 w-4" />}
                        Mark as Understood
                      </button>
                    )}
                  </div>
                ) : (
                  <div>
                    <p className="text-muted-foreground mb-4 text-sm">
                      Your trial period has expired. You can now view the solution.
                    </p>
                    <button
                      onClick={() => void handleViewSolution()}
                      disabled={solutionLoading}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-500 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-600 disabled:opacity-60"
                    >
                      {solutionLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Lock className="h-4 w-4" />
                      )}
                      View Solution
                    </button>
                  </div>
                )}
              </div>
            )}

            {!canStartCoding && !isBlocked && (
              <div className="border-border bg-card rounded-xl border border-dashed p-6 text-center">
                <Lock className="text-muted-foreground mx-auto mb-2 h-6 w-6" />
                <p className="text-muted-foreground text-sm">
                  Solution unlocks after the trial period ends.
                </p>
                <p className="text-muted-foreground mt-1 text-xs">{timeRemaining}</p>
              </div>
            )}

            {/* Start Coding CTA — only after trial expires */}
            {canStartCoding && !isBlocked && (
              <Link
                href={`/dsa/${problemId}/code`}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-5 py-3 text-sm font-bold text-emerald-300 transition-all hover:bg-emerald-500/20 hover:border-emerald-500/50 hover:shadow-lg hover:shadow-emerald-900/20"
              >
                <Code2 className="h-4 w-4" />
                Start Coding Challenge →
              </Link>
            )}
          </div>

          {/* Right: conversation + submit */}
          <div className="flex flex-col gap-6">
            {/* Conversation history */}
            <div className="border-border bg-card flex max-h-[480px] flex-col overflow-y-auto rounded-xl border shadow-sm">
              <div className="border-border border-b px-4 py-3">
                <h2 className="text-foreground text-base font-semibold">Conversation</h2>
              </div>
              <div className="flex-1 space-y-4 overflow-y-auto p-4">
                {(conversation?.submissions ?? []).length === 0 ? (
                  <p className="text-muted-foreground text-center text-sm py-8">
                    Submit your first pseudo-code explanation below to get AI feedback.
                  </p>
                ) : (
                  (conversation?.submissions ?? []).map((s) => (
                    <div key={s.id} className="space-y-2">
                      {/* User bubble */}
                      <div className="flex justify-end">
                        <div className="bg-primary/10 text-foreground max-w-[85%] rounded-2xl rounded-tr-sm px-4 py-3 text-sm">
                          {s.isHintRequest ? (
                            <span className="text-amber-600 dark:text-amber-400 text-xs font-medium">
                              💡 Hint request
                            </span>
                          ) : null}
                          <p className="mt-0.5 whitespace-pre-wrap">{s.pseudoCode || '—'}</p>
                          <p className="text-muted-foreground mt-1 text-right text-xs">
                            {new Date(s.submittedAt).toLocaleTimeString()}
                          </p>
                        </div>
                      </div>
                      {/* AI bubble */}
                      <div className="flex justify-start">
                        <div className="bg-muted text-foreground max-w-[85%] rounded-2xl rounded-tl-sm px-4 py-3 text-sm">
                          <p className="whitespace-pre-wrap">{s.aiFeedback}</p>
                          <p className="text-muted-foreground mt-1 text-xs">AI · {s.aiModel}</p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
                <div ref={bottomRef} />
              </div>
            </div>

            {/* Submit area */}
            {!isBlocked && (
              <div className="border-border bg-card rounded-xl border p-5 shadow-sm">
                <label className="text-foreground mb-2 block text-sm font-medium">
                  Your pseudo-code / explanation
                </label>
                <textarea
                  value={pseudoCode}
                  onChange={(e) => setPseudoCode(e.target.value)}
                  placeholder="Describe your approach in plain English or pseudo-code…"
                  rows={6}
                  className="border-border bg-background text-foreground w-full resize-none rounded-lg border p-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
                <div className="mt-3 flex flex-wrap gap-3">
                  <button
                    onClick={() => void handleSubmit()}
                    disabled={submitting || !pseudoCode.trim()}
                    className="bg-primary text-primary-foreground flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold hover:opacity-90 disabled:opacity-60"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Get Feedback
                  </button>
                  <button
                    onClick={() => void handleHint()}
                    disabled={hintLoading || hintsRemaining <= 0}
                    title={hintsRemaining <= 0 ? 'Daily hint limit reached' : `${hintsRemaining} hints remaining today`}
                    className="flex items-center gap-2 rounded-lg border border-amber-400 px-4 py-2 text-sm font-semibold text-amber-600 hover:bg-amber-50 disabled:opacity-50 dark:text-amber-400 dark:hover:bg-amber-950"
                  >
                    {hintLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Lightbulb className="h-4 w-4" />
                    )}
                    Hint ({hintsRemaining})
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
