'use client';

import { BookOpen, ChevronRight, Cpu, Loader2, Zap, ArrowRight, CircuitBoard } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

interface DlCircuitRow {
  id: string;
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;
  tags: string[];
  inputs: string[];
  outputs: string[];
}

const DIFFICULTY_CONFIG: Record<string, { label: string; dot: string; badge: string; border: string }> = {
  easy:   { label: 'Easy',   dot: 'bg-emerald-400', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30', border: 'hover:border-emerald-500/60' },
  medium: { label: 'Medium', dot: 'bg-amber-400',   badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',     border: 'hover:border-amber-500/60'   },
  hard:   { label: 'Hard',   dot: 'bg-rose-400',    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',        border: 'hover:border-rose-500/60'    },
};

export default function DlCircuitsPage() {
  const [circuits, setCircuits] = useState<DlCircuitRow[]>([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState<string | null>(null);
  const [difficulty, setDifficulty] = useState('');
  const [category, setCategory]     = useState('');

  const fetchCircuits = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (difficulty) params.set('difficulty', difficulty);
    if (category)   params.set('category',   category);
    fetch(`/api/dl/circuits?${params}`)
      .then(r => r.json())
      .then(data => {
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

  const categories = Array.from(new Set(circuits.map(c => c.category))).sort();

  return (
    <div className="min-h-screen bg-[#0a0f0c] text-white">
      {/* ── Hero ── */}
      <div className="relative border-b border-white/[0.07] bg-gradient-to-b from-emerald-950/40 to-transparent px-6 py-12">
        <div className="mx-auto max-w-5xl">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 ring-1 ring-emerald-500/30">
              <CircuitBoard className="h-6 w-6 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-white">Digital Logic Lab</h1>
              <p className="mt-0.5 text-sm text-emerald-400/70">Practice → Simulate → Get interviewed by AI</p>
            </div>
          </div>

          {/* How it works strip */}
          <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-white/40">
            {[
              { icon: <BookOpen className="h-3.5 w-3.5" />, label: '1. Pick a circuit challenge' },
              { icon: <ArrowRight className="h-3 w-3 text-white/20" />, label: null },
              { icon: <Cpu className="h-3.5 w-3.5" />, label: '2. Study the live simulation' },
              { icon: <ArrowRight className="h-3 w-3 text-white/20" />, label: null },
              { icon: <Zap className="h-3.5 w-3.5" />, label: '3. Build it on the canvas' },
              { icon: <ArrowRight className="h-3 w-3 text-white/20" />, label: null },
              { icon: <CircuitBoard className="h-3.5 w-3.5" />, label: '4. Start an AI interview session' },
            ].map((step, i) =>
              step.label ? (
                <span key={i} className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 font-medium">
                  {step.icon} {step.label}
                </span>
              ) : (
                <span key={i}>{step.icon}</span>
              )
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-6 py-8">
        {/* ── Filters ── */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-white/40">
            {loading ? '' : `${circuits.length} challenge${circuits.length !== 1 ? 's' : ''} available`}
          </p>
          <div className="flex flex-wrap gap-2">
            <select
              value={difficulty}
              onChange={e => setDifficulty(e.target.value)}
              className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/70 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
              className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/70 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="">All Categories</option>
              {categories.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-32">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-400/50" />
          </div>
        ) : circuits.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 p-16 text-center">
            <CircuitBoard className="mx-auto mb-3 h-10 w-10 text-white/10" />
            <p className="text-white/30">No circuits found.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {circuits.map(c => {
              const diff = DIFFICULTY_CONFIG[c.difficulty] ?? DIFFICULTY_CONFIG.easy;
              return (
                <div
                  key={c.id}
                  className={`group relative flex flex-col rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 transition-all duration-200 ${diff.border} hover:bg-white/[0.06]`}
                >
                  {/* Difficulty dot */}
                  <div className="mb-3 flex items-center justify-between">
                    <span className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${diff.badge}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${diff.dot}`} />
                      {diff.label}
                    </span>
                    <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-white/30">
                      {c.category}
                    </span>
                  </div>

                  {/* Title + description */}
                  <h2 className="mb-1.5 text-sm font-bold text-white leading-snug">{c.title}</h2>
                  <p className="mb-4 line-clamp-2 text-xs leading-relaxed text-white/50">{c.description}</p>

                  {/* I/O ports */}
                  {(c.inputs?.length > 0 || c.outputs?.length > 0) && (
                    <div className="mb-4 flex flex-wrap gap-2 text-[10px] font-mono">
                      {c.inputs?.length > 0 && (
                        <div className="flex items-center gap-1 rounded-lg bg-blue-500/10 px-2 py-1">
                          <span className="text-blue-400/60">IN:</span>
                          <span className="text-blue-300">{c.inputs.join(', ')}</span>
                        </div>
                      )}
                      {c.outputs?.length > 0 && (
                        <div className="flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2 py-1">
                          <span className="text-emerald-400/60">OUT:</span>
                          <span className="text-emerald-300">{c.outputs.join(', ')}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tags */}
                  {c.tags.length > 0 && (
                    <div className="mb-4 flex flex-wrap gap-1">
                      {c.tags.slice(0, 3).map(t => (
                        <span key={t} className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-white/30">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* CTA */}
                  <div className="mt-auto">
                    <Link
                      href={`/dl/${c.id}`}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500/10 px-4 py-2.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-500/20 transition-all hover:bg-emerald-500/20 hover:ring-emerald-500/40 group-hover:shadow-lg group-hover:shadow-emerald-900/20"
                    >
                      <Zap className="h-3.5 w-3.5" />
                      Attempt Challenge
                      <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
