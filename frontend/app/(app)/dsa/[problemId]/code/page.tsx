'use client';

import {
  ArrowLeft, CheckCircle2, ChevronDown, Clock, Code2,
  Loader2, Play, RotateCcw, Send, Terminal, XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface TestCase { id: string; input: string; expectedOutput: string; isHidden: boolean }

interface DsaProblem {
  id: string; title: string; description: string;
  difficulty: 'easy' | 'medium' | 'hard'; category: string; tags: string[];
  testCases: TestCase[];
  starterCode?: Record<string, string>;
}

interface DsaAttempt {
  id: string; problemId: string; trialEndsAt: string; isBlocked: boolean;
}

interface TestResult {
  testCaseId: string; input: string; expectedOutput: string; actualOutput: string;
  passed: boolean; time?: number; memory?: number; isHidden: boolean;
}

interface CodeSubmission {
  id: string; language: string; verdict: string;
  passedCount: number; totalCount: number;
  testResults: TestResult[]; submittedAt: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const LANGUAGES = [
  { id: 'python',     label: 'Python 3',    ext: '.py' },
  { id: 'javascript', label: 'JavaScript',  ext: '.js' },
  { id: 'cpp',        label: 'C++',         ext: '.cpp' },
  { id: 'java',       label: 'Java',        ext: '.java' },
  { id: 'c',          label: 'C',           ext: '.c' },
];

const STARTER: Record<string, string> = {
  python:     `# Write your solution here\ndef solve():\n    pass\n`,
  javascript: `// Write your solution here\nfunction solve() {\n\n}\n`,
  cpp:        `#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    // Your code here\n    return 0;\n}\n`,
  java:       `import java.util.*;\n\npublic class Solution {\n    public static void main(String[] args) {\n        // Your code here\n    }\n}\n`,
  c:          `#include <stdio.h>\n\nint main() {\n    // Your code here\n    return 0;\n}\n`,
};

const VERDICT_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  accepted:      { label: '✅ Accepted',          color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/30' },
  wrong_answer:  { label: '❌ Wrong Answer',       color: 'text-rose-400',    bg: 'bg-rose-500/10 border-rose-500/30' },
  runtime_error: { label: '💥 Runtime Error',     color: 'text-orange-400',  bg: 'bg-orange-500/10 border-orange-500/30' },
  compile_error: { label: '🔧 Compile Error',     color: 'text-amber-400',   bg: 'bg-amber-500/10 border-amber-500/30' },
  time_limit:    { label: '⏱ Time Limit Exceeded', color: 'text-purple-400', bg: 'bg-purple-500/10 border-purple-500/30' },
  no_test_cases: { label: 'ℹ No test cases',      color: 'text-white/40',    bg: 'bg-white/5 border-white/10' },
};

const DIFF_BADGE: Record<string, string> = {
  easy:   'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  medium: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  hard:   'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

// ─── Main Component ───────────────────────────────────────────────────────────

export default function DsaCodePage() {
  const { problemId } = useParams() as { problemId: string };

  const [problem, setProblem]   = useState<DsaProblem | null>(null);
  const [attempt, setAttempt]   = useState<DsaAttempt | null>(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState<string | null>(null);

  const [lang, setLang]         = useState('python');
  const [code, setCode]         = useState(STARTER.python);
  const [langOpen, setLangOpen] = useState(false);

  const [running, setRunning]   = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [runResults, setRunResults] = useState<TestResult[] | null>(null);
  const [latestSubmission, setLatestSubmission] = useState<CodeSubmission | null>(null);
  const [history, setHistory]   = useState<CodeSubmission[]>([]);
  const [activeTab, setActiveTab] = useState<'problem' | 'history'>('problem');

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // ── Load ──
  useEffect(() => {
    if (!problemId) return;
    async function init() {
      setLoading(true);
      try {
        const pRes = await fetch(`/api/dsa/problems/${problemId}`);
        if (!pRes.ok) { setError('Problem not found'); return; }
        const pData = await pRes.json();
        setProblem(pData.problem);

        // Resume / start attempt
        const aRes = await fetch('/api/dsa/attempts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ problemId }),
        });
        const aData = await aRes.json();
        if (aData.attempt) {
          setAttempt(aData.attempt);
          // Check trial gate
          if (new Date() < new Date(aData.attempt.trialEndsAt)) {
            setError('Coding unlocks after your trial period ends.');
          } else {
            // Load history
            const hRes = await fetch(`/api/dsa/attempts/${aData.attempt.id}/code-submissions`);
            if (hRes.ok) {
              const hData = await hRes.json();
              setHistory(hData.submissions ?? []);
              if (hData.submissions?.length > 0) setLatestSubmission(hData.submissions[0]);
            }
          }
        }
        // Set starter code from problem or defaults
        const starter = pData.problem.starterCode?.[lang] ?? STARTER[lang];
        setCode(starter);
      } catch {
        setError('Failed to load problem');
      } finally {
        setLoading(false);
      }
    }
    void init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problemId]);

  const switchLang = useCallback((newLang: string) => {
    setLang(newLang);
    setCode(problem?.starterCode?.[newLang] ?? STARTER[newLang]);
    setLangOpen(false);
    setRunResults(null);
  }, [problem]);

  // ── Run (visible test cases only) ──
  const handleRun = async () => {
    if (!attempt || !code.trim()) return;
    setRunning(true);
    setRunResults(null);
    try {
      const res = await fetch(`/api/dsa/attempts/${attempt.id}/code-submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: lang, code, runOnly: true }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      setRunResults(data.testResults ?? []);
    } finally { setRunning(false); }
  };

  // ── Submit (all test cases) ──
  const handleSubmit = async () => {
    if (!attempt || !code.trim()) return;
    setSubmitting(true);
    setRunResults(null);
    try {
      const res = await fetch(`/api/dsa/attempts/${attempt.id}/code-submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: lang, code, runOnly: false }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      if (data.submission) {
        setLatestSubmission(data.submission);
        setHistory(prev => [data.submission, ...prev]);
      }
    } finally { setSubmitting(false); }
  };

  // ── Tab key in textarea ──
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = textareaRef.current!;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const newCode = code.substring(0, start) + '    ' + code.substring(end);
      setCode(newCode);
      requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = start + 4; });
    }
  };

  if (loading) return (
    <div className="flex h-screen items-center justify-center bg-[#0a0f0c]">
      <Loader2 className="h-8 w-8 animate-spin text-emerald-400/50" />
    </div>
  );

  if (error && !attempt) return (
    <div className="flex h-screen flex-col items-center justify-center gap-4 bg-[#0a0f0c] text-white">
      <Code2 className="h-12 w-12 text-white/10" />
      <p className="text-white/50">{error}</p>
      <Link href={`/dsa/${problemId}`} className="text-sm text-emerald-400 underline">← Back to problem</Link>
    </div>
  );

  if (error && attempt) return (
    <div className="flex h-screen flex-col items-center justify-center gap-4 bg-[#0a0f0c] text-white">
      <Clock className="h-12 w-12 text-amber-400/50" />
      <p className="text-lg font-semibold text-amber-300">Trial Period Active</p>
      <p className="text-sm text-white/50">{error}</p>
      <Link href={`/dsa/${problemId}`} className="text-sm text-emerald-400 underline">← Back to problem</Link>
    </div>
  );

  const currentLang = LANGUAGES.find(l => l.id === lang) ?? LANGUAGES[0];
  const visibleTestCases = (problem?.testCases ?? []).filter(tc => !tc.isHidden);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0a0f0c] text-white">

      {/* ── Header ── */}
      <header className="flex shrink-0 items-center gap-3 border-b border-white/[0.07] bg-[#0d1a10] px-4 py-2.5">
        <Link href={`/dsa/${problemId}`} className="text-white/40 hover:text-white transition-colors">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <Code2 className="h-4 w-4 text-emerald-400" />
        <h1 className="flex-1 truncate text-sm font-bold">{problem?.title}</h1>
        {problem && (
          <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold capitalize ${DIFF_BADGE[problem.difficulty]}`}>
            {problem.difficulty}
          </span>
        )}

        {/* Language selector */}
        <div className="relative">
          <button
            onClick={() => setLangOpen(v => !v)}
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/70 hover:border-white/20 hover:text-white"
          >
            {currentLang.label}
            <ChevronDown className="h-3 w-3" />
          </button>
          {langOpen && (
            <div className="absolute right-0 top-full z-50 mt-1 min-w-[140px] overflow-hidden rounded-xl border border-white/10 bg-[#0d1a10] shadow-2xl">
              {LANGUAGES.map(l => (
                <button
                  key={l.id}
                  onClick={() => switchLang(l.id)}
                  className={`flex w-full items-center gap-2 px-3 py-2.5 text-xs transition-colors hover:bg-white/5 ${l.id === lang ? 'text-emerald-400' : 'text-white/60'}`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Actions */}
        <button
          onClick={() => setCode(problem?.starterCode?.[lang] ?? STARTER[lang])}
          title="Reset to starter code"
          className="rounded-lg border border-white/10 p-1.5 text-white/30 hover:border-white/20 hover:text-white/60"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => void handleRun()}
          disabled={running || submitting}
          className="flex items-center gap-1.5 rounded-lg bg-white/5 border border-white/10 px-3 py-1.5 text-xs font-bold text-white/70 hover:bg-white/10 disabled:opacity-50"
        >
          {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
          Run
        </button>
        <button
          onClick={() => void handleSubmit()}
          disabled={running || submitting}
          className="flex items-center gap-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
        >
          {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          Submit
        </button>
      </header>

      {/* ── Body ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Left panel: Problem + Tests + History ── */}
        <aside className="flex w-[340px] shrink-0 flex-col border-r border-white/[0.07] overflow-hidden">

          {/* Tab bar */}
          <div className="flex shrink-0 border-b border-white/[0.07]">
            {(['problem', 'history'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 py-2.5 text-xs font-semibold capitalize transition-colors ${activeTab === tab ? 'border-b-2 border-emerald-400 text-emerald-300' : 'text-white/30 hover:text-white/60'}`}
              >
                {tab === 'history' ? `History (${history.length})` : 'Problem'}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto">
            {activeTab === 'problem' ? (
              <div className="p-4 space-y-4">
                {/* Description */}
                <div>
                  <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-white/30">Description</p>
                  <p className="text-xs leading-relaxed text-white/70 whitespace-pre-wrap">{problem?.description}</p>
                </div>

                {/* Tags */}
                {(problem?.tags ?? []).length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {problem!.tags.map(t => (
                      <span key={t} className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-white/30">{t}</span>
                    ))}
                  </div>
                )}

                {/* Visible test cases */}
                {visibleTestCases.length > 0 && (
                  <div>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-white/30">Examples</p>
                    <div className="space-y-2">
                      {visibleTestCases.map((tc, i) => (
                        <div key={tc.id} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                          <p className="mb-1 text-[9px] font-bold uppercase text-white/20">Case {i + 1}</p>
                          <div className="space-y-1 font-mono text-[10px]">
                            <div><span className="text-white/30">Input:  </span><span className="text-white/70">{tc.input}</span></div>
                            <div><span className="text-white/30">Output: </span><span className="text-emerald-300">{tc.expectedOutput}</span></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 space-y-2">
                {history.length === 0 ? (
                  <p className="py-8 text-center text-xs text-white/20">No submissions yet.</p>
                ) : history.map(sub => {
                  const vc = VERDICT_CONFIG[sub.verdict] ?? VERDICT_CONFIG.wrong_answer;
                  return (
                    <div
                      key={sub.id}
                      className={`cursor-pointer rounded-xl border p-3 transition-colors hover:bg-white/5 ${vc.bg} ${latestSubmission?.id === sub.id ? 'ring-1 ring-white/10' : ''}`}
                      onClick={() => setLatestSubmission(sub)}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-bold ${vc.color}`}>{vc.label}</span>
                        <span className="text-[10px] text-white/30">{new Date(sub.submittedAt).toLocaleTimeString()}</span>
                      </div>
                      <div className="mt-1 flex gap-3 text-[10px] text-white/40">
                        <span>{sub.language}</span>
                        <span>{sub.passedCount}/{sub.totalCount} tests</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* ── Center: Code editor ── */}
        <main className="flex flex-1 flex-col overflow-hidden">
          <textarea
            ref={textareaRef}
            value={code}
            onChange={e => setCode(e.target.value)}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            className="flex-1 resize-none bg-[#0c1a10] p-4 font-mono text-sm text-white/90 outline-none leading-relaxed"
            style={{ tabSize: 4 }}
          />
        </main>

        {/* ── Right: Test Results ── */}
        <aside className="flex w-[340px] shrink-0 flex-col border-l border-white/[0.07] overflow-hidden">
          <div className="flex shrink-0 items-center gap-2 border-b border-white/[0.07] px-4 py-2.5">
            <Terminal className="h-3.5 w-3.5 text-white/30" />
            <span className="text-xs font-semibold text-white/50">Test Results</span>
            {(running || submitting) && <Loader2 className="h-3 w-3 animate-spin text-emerald-400 ml-auto" />}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {/* Latest submission verdict */}
            {latestSubmission && !running && !submitting && (
              <div className={`rounded-xl border p-3 ${VERDICT_CONFIG[latestSubmission.verdict]?.bg ?? 'bg-white/5 border-white/10'}`}>
                <p className={`text-sm font-bold ${VERDICT_CONFIG[latestSubmission.verdict]?.color ?? 'text-white'}`}>
                  {VERDICT_CONFIG[latestSubmission.verdict]?.label ?? latestSubmission.verdict}
                </p>
                <p className="mt-0.5 text-xs text-white/40">
                  {latestSubmission.passedCount}/{latestSubmission.totalCount} test cases passed
                </p>
              </div>
            )}

            {/* Run results (not persisted) */}
            {runResults && (
              <div className="space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-white/30">
                  Run Output ({runResults.filter(r => r.passed).length}/{runResults.length} passed)
                </p>
                {runResults.map((r, i) => (
                  <TestCaseResult key={r.testCaseId} result={r} idx={i} />
                ))}
              </div>
            )}

            {/* Latest submission test results */}
            {!runResults && latestSubmission && (
              <div className="space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-white/30">
                  Test Cases
                </p>
                {latestSubmission.testResults.map((r, i) => (
                  <TestCaseResult key={r.testCaseId} result={r} idx={i} />
                ))}
              </div>
            )}

            {!runResults && !latestSubmission && !running && !submitting && (
              <div className="py-12 text-center">
                <Terminal className="mx-auto mb-3 h-8 w-8 text-white/10" />
                <p className="text-xs text-white/20">
                  Click <strong className="text-white/40">Run</strong> to test against visible cases,<br />
                  or <strong className="text-white/40">Submit</strong> to judge all test cases.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

// ─── Sub-component: individual test case result ───────────────────────────────

function TestCaseResult({ result, idx }: { result: TestResult; idx: number }) {
  const [open, setOpen] = useState(!result.passed);
  return (
    <div className={`rounded-xl border text-xs overflow-hidden ${result.passed ? 'border-emerald-500/20 bg-emerald-500/5' : 'border-rose-500/20 bg-rose-500/5'}`}>
      <button
        onClick={() => setOpen(v => !v)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left"
      >
        {result.passed
          ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          : <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
        }
        <span className={`font-medium ${result.passed ? 'text-emerald-300' : 'text-rose-300'}`}>
          {result.isHidden ? `Hidden Case ${idx + 1}` : `Case ${idx + 1}`}
        </span>
        {result.time != null && (
          <span className="ml-auto text-[10px] text-white/20">{result.time}ms</span>
        )}
        <ChevronDown className={`h-3 w-3 text-white/20 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && !result.isHidden && (
        <div className="border-t border-white/[0.05] px-3 py-2 space-y-1 font-mono text-[10px]">
          <div><span className="text-white/30">Input:    </span><span className="text-white/60">{result.input}</span></div>
          <div><span className="text-white/30">Expected: </span><span className="text-emerald-300">{result.expectedOutput}</span></div>
          <div><span className="text-white/30">Got:      </span><span className={result.passed ? 'text-emerald-300' : 'text-rose-300'}>{result.actualOutput || '(empty)'}</span></div>
        </div>
      )}
    </div>
  );
}
