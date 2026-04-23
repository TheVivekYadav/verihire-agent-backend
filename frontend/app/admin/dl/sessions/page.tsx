'use client';

import {
  ChevronLeft,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

interface DlQuestion {
  id: string;
  questionType: 'simulation' | 'conceptual' | 'design';
  userAnswer?: string;
  rating?: number;
}

interface DlSession {
  id: string;
  userId: string;
  circuitId: string;
  status: 'active' | 'completed';
  questionsAsked: DlQuestion[];
  score?: number;
  startedAt: string;
  endedAt?: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const STATUS_STYLES = {
  active: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  completed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
};

const LIMIT = 20;

export default function AdminDlSessionsPage() {
  const [sessions, setSessions] = useState<DlSession[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/admin/dl/sessions?page=${page}&limit=${LIMIT}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else {
          setSessions(data.sessions ?? []);
          setPagination(data.pagination ?? null);
        }
      })
      .catch(() => setError('Failed to load sessions'))
      .finally(() => setLoading(false));
  }, [page]);

  const totalPages = pagination?.totalPages ?? 1;

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-foreground text-3xl font-bold">DL Sessions</h1>
          <p className="text-muted-foreground mt-1">
            All digital logic interview sessions across all users.
          </p>
        </div>
        <Link
          href="/admin/dl/circuits"
          className="border-border flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-muted"
        >
          ← Circuits
        </Link>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Pagination */}
      <div className="mb-2 flex items-center justify-between">
        <p className="text-muted-foreground text-sm">
          {loading ? 'Loading…' : `${pagination?.total ?? 0} session${(pagination?.total ?? 0) !== 1 ? 's' : ''}`}
        </p>
        <div className="text-muted-foreground flex items-center gap-2 text-sm">
          <span>Page {page} of {totalPages}</span>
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
      ) : sessions.length === 0 ? (
        <div className="border-border bg-card rounded-xl border border-dashed p-12 text-center">
          <p className="text-muted-foreground">No sessions yet.</p>
        </div>
      ) : (
        <div className="border-border bg-card overflow-hidden rounded-xl border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-border bg-muted/40 border-b text-left">
                <th className="text-muted-foreground px-4 py-3 font-medium">User</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Circuit</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Status</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Questions</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Score</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Started</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s, i) => (
                <tr
                  key={s.id}
                  className={`border-border border-b last:border-0 ${i % 2 === 0 ? '' : 'bg-muted/20'}`}
                >
                  <td className="text-muted-foreground max-w-[160px] truncate px-4 py-3 font-mono text-xs">
                    {s.userId}
                  </td>
                  <td className="text-muted-foreground max-w-[160px] truncate px-4 py-3 font-mono text-xs">
                    {s.circuitId}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[s.status] ?? ''}`}
                    >
                      {s.status}
                    </span>
                  </td>
                  <td className="text-muted-foreground px-4 py-3 text-xs">
                    {s.questionsAsked.filter((q) => q.userAnswer).length} / {s.questionsAsked.length}
                  </td>
                  <td className="px-4 py-3 text-xs font-bold">
                    {s.score !== undefined ? `${s.score}/100` : '—'}
                  </td>
                  <td className="text-muted-foreground px-4 py-3 text-xs">
                    {new Date(s.startedAt).toLocaleString()}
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
