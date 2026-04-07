'use client';

import { Brain, Trash2, ChevronRight, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import Link from 'next/link';

interface Memory {
  id: string;
  memory: string;
  created_at?: string;
  updated_at?: string;
}

interface MemoryPanelProps {
  /** Show the compact summary card (dashboard) vs. full management view */
  compact?: boolean;
}

export function MemoryPanel({ compact = true }: MemoryPanelProps) {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchMemories = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/profile/memories');
      if (res.ok) {
        const data = await res.json();
        setMemories(data.memories ?? []);
        setNote(data.note ?? null);
      }
    } catch {
      // Non-critical
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMemories();
  }, []);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/profile/memories/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setMemories((prev) => prev.filter((m) => m.id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  };

  if (compact) {
    return (
      <div className="border-border bg-card rounded-xl border p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-foreground flex items-center gap-2 text-base font-semibold">
            <Brain className="h-4 w-4 text-violet-500" />
            AI Memory
          </h2>
          <Link
            href="/memory"
            className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs transition-colors"
          >
            Manage <ChevronRight className="h-3 w-3" />
          </Link>
        </div>

        {loading ? (
          <div className="flex h-16 items-center justify-center">
            <div className="border-primary h-5 w-5 animate-spin rounded-full border-2 border-t-transparent" />
          </div>
        ) : note ? (
          <p className="text-muted-foreground text-xs">{note}</p>
        ) : memories.length === 0 ? (
          <p className="text-muted-foreground text-xs">
            No memories yet. Complete an interview to build your AI memory.
          </p>
        ) : (
          <ul className="space-y-2">
            {memories.slice(0, 3).map((m) => (
              <li
                key={m.id}
                className="bg-muted/40 rounded-lg px-3 py-2 text-xs text-foreground leading-relaxed"
              >
                {m.memory}
              </li>
            ))}
            {memories.length > 3 && (
              <li className="text-muted-foreground px-1 text-xs">
                +{memories.length - 3} more →{' '}
                <Link href="/memory" className="underline hover:no-underline">
                  view all
                </Link>
              </li>
            )}
          </ul>
        )}
      </div>
    );
  }

  // Full management view
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-foreground flex items-center gap-2 text-lg font-semibold">
          <Brain className="h-5 w-5 text-violet-500" />
          What the AI Remembers About You
        </h2>
        <button
          onClick={fetchMemories}
          disabled={loading}
          className="text-muted-foreground hover:text-foreground flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs transition-colors"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {note && (
        <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
          {note}
        </div>
      )}

      {loading ? (
        <div className="flex h-32 items-center justify-center">
          <div className="border-primary h-8 w-8 animate-spin rounded-full border-2 border-t-transparent" />
        </div>
      ) : memories.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
          <Brain className="mx-auto mb-3 h-8 w-8 text-muted-foreground/40" />
          <p className="text-muted-foreground text-sm">No memories stored yet.</p>
          <p className="text-muted-foreground mt-1 text-xs">
            Complete an interview session and the AI will remember your strengths and weaknesses.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {memories.map((m) => (
            <li
              key={m.id}
              className="border-border bg-card flex items-start justify-between gap-3 rounded-xl border p-4 shadow-sm"
            >
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-500/10">
                  <Brain className="h-3.5 w-3.5 text-violet-500" />
                </div>
                <p className="text-foreground text-sm leading-relaxed">{m.memory}</p>
              </div>
              <button
                onClick={() => handleDelete(m.id)}
                disabled={deletingId === m.id}
                className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-500 disabled:opacity-50"
                title="Delete memory"
              >
                <Trash2 className={`h-3.5 w-3.5 ${deletingId === m.id ? 'animate-pulse' : ''}`} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
