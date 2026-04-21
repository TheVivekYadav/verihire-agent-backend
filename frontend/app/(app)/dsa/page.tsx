'use client';

import { BookOpen, ChevronRight, Clock, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

type AttemptStatus = 'not_started' | 'in_trial' | 'trial_expired' | 'solution_viewed' | 'blocked';

interface DsaProblemRow {
  id: string;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;
  tags: string[];
  attemptStatus: AttemptStatus;
  daysRemaining: number | null;
  hintsUsedToday: number;
  maxHintsPerDay: number;
}

const DIFFICULTY_STYLES: Record<string, string> = {
  easy: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  medium: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  hard: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
};

const STATUS_LABELS: Record<AttemptStatus, string> = {
  not_started: 'Not Started',
  in_trial: 'In Trial',
  trial_expired: 'Trial Expired',
  solution_viewed: 'Solution Viewed',
  blocked: 'Blocked',
};

const STATUS_STYLES: Record<AttemptStatus, string> = {
  not_started: 'bg-muted text-muted-foreground',
  in_trial: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  trial_expired: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  solution_viewed: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  blocked: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
};

export default function DsaProblemsPage() {
  const [problems, setProblems] = useState<DsaProblemRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [difficulty, setDifficulty] = useState('');
  const [category, setCategory] = useState('');

  const fetchProblems = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (difficulty) params.set('difficulty', difficulty);
    if (category) params.set('category', category);
    fetch(`/api/dsa/problems?${params}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else setProblems(data.problems ?? []);
      })
      .catch(() => setError('Failed to load problems'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchProblems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [difficulty, category]);

  const categories = Array.from(new Set(problems.map((p) => p.category))).sort();

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/10">
            <BookOpen className="h-5 w-5 text-violet-500" />
          </div>
          <div>
            <h1 className="text-foreground text-2xl font-bold">DSA Practice</h1>
            <p className="text-muted-foreground text-sm">
              Explain your approach in pseudo-code. AI reviews it. Solution unlocks after the trial window.
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6 flex flex-wrap gap-3">
        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          className="border-border bg-card text-foreground rounded-lg border px-3 py-2 text-sm"
        >
          <option value="">All Difficulties</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="border-border bg-card text-foreground rounded-lg border px-3 py-2 text-sm"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="text-muted-foreground h-8 w-8 animate-spin" />
        </div>
      ) : problems.length === 0 ? (
        <div className="border-border bg-card rounded-xl border border-dashed p-12 text-center">
          <p className="text-muted-foreground">No problems found.</p>
        </div>
      ) : (
        <div className="border-border bg-card overflow-hidden rounded-xl border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-border bg-muted/40 border-b text-left">
                <th className="text-muted-foreground px-4 py-3 font-medium">Problem</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Difficulty</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Category</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Status</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Trial</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {problems.map((p, i) => (
                <tr
                  key={p.id}
                  className={`border-border border-b last:border-0 ${i % 2 === 0 ? '' : 'bg-muted/20'}`}
                >
                  <td className="text-foreground px-4 py-3 font-medium">{p.title}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${DIFFICULTY_STYLES[p.difficulty] ?? ''}`}
                    >
                      {p.difficulty}
                    </span>
                  </td>
                  <td className="text-muted-foreground px-4 py-3">{p.category}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[p.attemptStatus]}`}
                    >
                      {STATUS_LABELS[p.attemptStatus]}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {p.attemptStatus === 'in_trial' && p.daysRemaining !== null ? (
                      <span className="text-muted-foreground flex items-center gap-1 text-xs">
                        <Clock className="h-3 w-3" />
                        {p.daysRemaining}d left
                      </span>
                    ) : (
                      <span className="text-muted-foreground text-xs">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/dsa/${p.id}`}
                      className="text-primary hover:text-primary/80 flex items-center gap-1 text-xs font-medium"
                    >
                      Open
                      <ChevronRight className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
