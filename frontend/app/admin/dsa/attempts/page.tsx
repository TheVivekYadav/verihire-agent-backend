'use client';

import { ChevronLeft, ChevronRight, Eye, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

interface DsaAttempt {
  id: string;
  userId: string;
  problemId: string;
  status: string;
  trialStartedAt: string;
  trialEndsAt: string;
  isBlocked: boolean;
  totalHintsUsed: number;
  solutionViewedAt?: string;
  markedUnderstoodAt?: string;
  createdAt: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const STATUS_STYLES: Record<string, string> = {
  in_trial: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  solution_viewed: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  re_attempt: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
};

export default function AdminDsaAttemptsPage() {
  const [attempts, setAttempts] = useState<DsaAttempt[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterUserId, setFilterUserId] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const limit = 20;

  const fetchAttempts = (p: number) => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(p), limit: String(limit) });
    if (filterUserId.trim()) params.set('userId', filterUserId.trim());
    if (filterStatus) params.set('status', filterStatus);
    fetch(`/api/admin/dsa/attempts?${params}`)
      .then((r) => r.json())
      .then((data) => {
        setAttempts(data.attempts ?? []);
        setPagination(data.pagination ?? null);
      })
      .catch(() => setError('Failed to load attempts'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchAttempts(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, filterUserId, filterStatus]);

  const totalPages = pagination?.totalPages ?? 1;

  const handleUnlock = async (id: string) => {
    if (!confirm('Are you sure you want to bypass the trial timer for this attempt?')) return;
    try {
      const res = await fetch(`/api/admin/dsa/attempts/${id}/unlock`, { method: 'POST' });
      if (!res.ok) throw new Error('Failed to unlock');
      alert('Attempt unlocked successfully');
      fetchAttempts(page);
    } catch (e) {
      alert('Error unlocking attempt');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-6">
        <h1 className="text-foreground text-3xl font-bold">DSA Attempts</h1>
        <p className="text-muted-foreground mt-1">
          View all user attempts across all DSA problems.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-3">
        <input
          type="text"
          value={filterUserId}
          onChange={(e) => { setFilterUserId(e.target.value); setPage(1); }}
          placeholder="Filter by User ID"
          className="border-border bg-card text-foreground rounded-lg border px-3 py-2 text-sm"
        />
        <select
          value={filterStatus}
          onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }}
          className="border-border bg-card text-foreground rounded-lg border px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="in_trial">In Trial</option>
          <option value="solution_viewed">Solution Viewed</option>
          <option value="re_attempt">Re-attempt</option>
        </select>
      </div>

      {/* Pagination */}
      <div className="mb-2 flex items-center justify-between">
        <p className="text-muted-foreground text-sm">
          {loading ? 'Loading…' : `${pagination?.total ?? 0} total attempts`}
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
      ) : attempts.length === 0 ? (
        <div className="border-border bg-card rounded-xl border border-dashed p-12 text-center">
          <p className="text-muted-foreground">No attempts found.</p>
        </div>
      ) : (
        <div className="border-border bg-card overflow-hidden rounded-xl border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-border bg-muted/40 border-b text-left">
                <th className="text-muted-foreground px-4 py-3 font-medium">User ID</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Problem ID</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Status</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Blocked</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Hints Used</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Trial Ends</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Started</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {attempts.map((a, i) => {
                const isTimerActive = a.status === 'in_trial' && Date.now() < new Date(a.trialEndsAt).getTime();
                return (
                  <tr
                    key={a.id}
                    className={`border-border border-b last:border-0 ${i % 2 === 0 ? '' : 'bg-muted/20'}`}
                  >
                    <td className="text-muted-foreground max-w-[120px] truncate px-4 py-3 font-mono text-xs">
                      {a.userId}
                    </td>
                    <td className="text-muted-foreground max-w-[120px] truncate px-4 py-3 font-mono text-xs">
                      {a.problemId}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[a.status] ?? 'bg-muted text-muted-foreground'}`}
                      >
                        {a.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${a.isBlocked ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' : 'bg-muted text-muted-foreground'}`}
                      >
                        {a.isBlocked ? 'Yes' : 'No'}
                      </span>
                    </td>
                    <td className="text-muted-foreground px-4 py-3 text-center text-sm">
                      {a.totalHintsUsed}
                    </td>
                    <td className="text-muted-foreground px-4 py-3 text-xs">
                      {new Date(a.trialEndsAt).toLocaleDateString()}
                    </td>
                    <td className="text-muted-foreground px-4 py-3 text-xs">
                      {new Date(a.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {isTimerActive && (
                          <button
                            onClick={() => handleUnlock(a.id)}
                            className="text-xs font-medium text-emerald-500 hover:text-emerald-600 dark:text-emerald-400 dark:hover:text-emerald-300"
                            title="Unlock coding phase"
                          >
                            Unlock
                          </button>
                        )}
                        <Link
                          href={`/admin/dsa/conversations/${a.id}`}
                          className="text-muted-foreground hover:text-foreground rounded p-1"
                          title="View conversation"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
