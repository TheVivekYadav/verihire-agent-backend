'use client';

import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

interface DsaProblem {
  id: string;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;
  tags: string[];
  testCases: { id: string; isHidden: boolean }[];
  createdAt: string;
}

const DIFFICULTY_STYLES: Record<string, string> = {
  easy: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  medium: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  hard: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
};

const PAGE_SIZE = 20;

export default function AdminDsaProblemsPage() {
  const [problems, setProblems] = useState<DsaProblem[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchProblems = () => {
    setLoading(true);
    fetch('/api/admin/dsa/problems')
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
  }, []);

  const deleteProblem = async (id: string) => {
    if (!confirm('Delete this problem? This cannot be undone.')) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/admin/dsa/problems/${id}`, { method: 'DELETE' });
      if (res.ok) setProblems((prev) => prev.filter((p) => p.id !== id));
      else setError('Failed to delete problem');
    } finally {
      setDeletingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(problems.length / PAGE_SIZE));
  const pageProblems = problems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-foreground text-3xl font-bold">DSA Problems</h1>
          <p className="text-muted-foreground mt-1">Manage DSA practice problems.</p>
        </div>
        <Link
          href="/admin/dsa/problems/new"
          className="bg-primary text-primary-foreground flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          New Problem
        </Link>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Pagination controls */}
      <div className="mb-2 flex items-center justify-between">
        <p className="text-muted-foreground text-sm">
          {loading ? 'Loading…' : `${problems.length} problem${problems.length !== 1 ? 's' : ''}`}
        </p>
        <div className="text-muted-foreground flex items-center gap-2 text-sm">
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="hover:bg-accent rounded p-1 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="hover:bg-accent rounded p-1 disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="text-muted-foreground h-8 w-8 animate-spin" />
        </div>
      ) : pageProblems.length === 0 ? (
        <div className="border-border bg-card rounded-xl border border-dashed p-12 text-center">
          <p className="text-muted-foreground">No problems yet.</p>
          <Link
            href="/admin/dsa/problems/new"
            className="text-primary mt-2 inline-block text-sm underline"
          >
            Create your first problem →
          </Link>
        </div>
      ) : (
        <div className="border-border bg-card overflow-hidden rounded-xl border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-border bg-muted/40 border-b text-left">
                <th className="text-muted-foreground px-4 py-3 font-medium">Title</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Difficulty</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Category</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Test Cases</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Created</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageProblems.map((p, i) => (
                <tr
                  key={p.id}
                  className={`border-border border-b last:border-0 ${i % 2 === 0 ? '' : 'bg-muted/20'}`}
                >
                  <td className="text-foreground max-w-[220px] truncate px-4 py-3 font-medium">
                    {p.title}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${DIFFICULTY_STYLES[p.difficulty]}`}
                    >
                      {p.difficulty}
                    </span>
                  </td>
                  <td className="text-muted-foreground px-4 py-3">{p.category}</td>
                  <td className="text-muted-foreground px-4 py-3 font-mono text-xs">
                    {(p.testCases ?? []).filter(tc => !tc.isHidden).length} vis ·{' '}
                    {(p.testCases ?? []).filter(tc => tc.isHidden).length} hid
                  </td>
                  <td className="text-muted-foreground px-4 py-3 text-xs">
                    {new Date(p.createdAt).toLocaleDateString()}
                  </td>
                  <td className="flex items-center gap-2 px-4 py-3">
                    <Link
                      href={`/admin/dsa/problems/new?edit=${p.id}`}
                      className="text-muted-foreground hover:text-foreground rounded p-1"
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </Link>
                    <button
                      onClick={() => void deleteProblem(p.id)}
                      disabled={deletingId === p.id}
                      className="text-muted-foreground hover:text-red-500 rounded p-1 disabled:opacity-50"
                      title="Delete"
                    >
                      {deletingId === p.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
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
