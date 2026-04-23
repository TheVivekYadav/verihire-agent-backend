'use client';

import { ChevronRight, Cpu, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

interface DlCircuitRow {
  id: string;
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;
  tags: string[];
}

const DIFFICULTY_STYLES: Record<string, string> = {
  easy: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  medium: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  hard: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
};

export default function DlCircuitsPage() {
  const [circuits, setCircuits] = useState<DlCircuitRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [difficulty, setDifficulty] = useState('');
  const [category, setCategory] = useState('');

  const fetchCircuits = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (difficulty) params.set('difficulty', difficulty);
    if (category) params.set('category', category);
    fetch(`/api/dl/circuits?${params}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else setCircuits(data.circuits ?? []);
      })
      .catch(() => setError('Failed to load circuits'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchCircuits();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [difficulty, category]);

  const categories = Array.from(new Set(circuits.map((c) => c.category))).sort();

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10">
            <Cpu className="h-5 w-5 text-blue-500" />
          </div>
          <div>
            <h1 className="text-foreground text-2xl font-bold">Digital Logic</h1>
            <p className="text-muted-foreground text-sm">
              Explore circuits, run live simulations, and practice with AI-generated interview questions.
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
      ) : circuits.length === 0 ? (
        <div className="border-border bg-card rounded-xl border border-dashed p-12 text-center">
          <p className="text-muted-foreground">No circuits found.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {circuits.map((c) => (
            <Link
              key={c.id}
              href={`/dl/${c.id}`}
              className="border-border bg-card hover:border-blue-400 group flex flex-col gap-3 rounded-xl border p-5 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-foreground text-sm font-semibold leading-snug">{c.title}</h2>
                <ChevronRight className="text-muted-foreground group-hover:text-blue-500 mt-0.5 h-4 w-4 shrink-0 transition-colors" />
              </div>
              <p className="text-muted-foreground line-clamp-2 text-xs leading-relaxed">
                {c.description}
              </p>
              <div className="mt-auto flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${DIFFICULTY_STYLES[c.difficulty] ?? ''}`}
                >
                  {c.difficulty}
                </span>
                <span className="text-muted-foreground rounded-full bg-muted px-2 py-0.5 text-xs">
                  {c.category}
                </span>
              </div>
              {c.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {c.tags.slice(0, 3).map((t) => (
                    <span
                      key={t}
                      className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 text-[10px]"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
