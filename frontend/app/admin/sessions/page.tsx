'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Trash2, Search } from 'lucide-react';

interface SessionRecord {
  _id: string;
  sessionId: string;
  userId: string;
  topicName: string;
  score: number;
  summary: string;
  startedAt: string;
  endedAt: string;
}

export default function SessionsPage() {
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [userFilter, setUserFilter] = useState('');
  const [filterInput, setFilterInput] = useState('');
  const limit = 20;

  const fetchSessions = (p: number, uid?: string) => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(p), limit: String(limit) });
    if (uid) params.set('userId', uid);
    fetch(`/api/admin/sessions?${params}`)
      .then((r) => r.json())
      .then((data) => {
        setSessions(data.sessions ?? []);
        setTotal(data.total ?? 0);
      })
      .catch(() => setError('Failed to load sessions'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchSessions(page, userFilter || undefined);
  }, [page, userFilter]);

  const handleDelete = async (sessionId: string) => {
    if (!confirm('Delete this interview session? This cannot be undone.')) return;
    setDeletingId(sessionId);
    try {
      const res = await fetch(`/api/admin/sessions/${sessionId}`, { method: 'DELETE' });
      if (res.ok) {
        fetchSessions(page, userFilter || undefined);
      } else {
        const body = await res.json().catch(() => ({}));
        alert(body.error ?? 'Delete failed');
      }
    } finally {
      setDeletingId(null);
    }
  };

  const applyFilter = () => {
    setPage(1);
    setUserFilter(filterInput.trim());
  };

  const clearFilter = () => {
    setFilterInput('');
    setPage(1);
    setUserFilter('');
  };

  const totalPages = Math.ceil(total / limit);

  const scoreColor = (score: number) => {
    if (score >= 80) return 'text-green-500';
    if (score >= 60) return 'text-yellow-500';
    return 'text-red-500';
  };

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground">Interview Sessions</h1>
        <p className="mt-1 text-muted-foreground">
          Browse and manage all interview sessions stored in MongoDB.
        </p>
      </div>

      {/* User ID filter */}
      <div className="mb-6 flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Filter by User ID…"
            value={filterInput}
            onChange={(e) => setFilterInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && applyFilter()}
            className="w-full rounded-md border border-border bg-background pl-9 pr-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <button
          onClick={applyFilter}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Filter
        </button>
        {userFilter && (
          <button
            onClick={clearFilter}
            className="rounded-md border border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent"
          >
            Clear
          </button>
        )}
        <span className="ml-auto text-sm text-muted-foreground">
          {total} session{total !== 1 ? 's' : ''}
        </span>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground">
          Loading…
        </div>
      ) : sessions.length === 0 ? (
        <div className="rounded-lg border border-border bg-card px-6 py-16 text-center text-muted-foreground">
          {userFilter
            ? 'No sessions found for this user.'
            : 'No interview sessions in the database yet.'}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-muted/50">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Session ID</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">User ID</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Topic</th>
                <th className="px-4 py-3 text-right font-medium text-muted-foreground">Score</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Ended At</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Summary</th>
                <th className="px-4 py-3 text-center font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sessions.map((s) => (
                <tr key={s._id ?? s.sessionId} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground truncate max-w-[160px]" title={s.sessionId}>
                    {s.sessionId ?? '—'}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground truncate max-w-[160px]" title={s.userId}>
                    {s.userId}
                  </td>
                  <td className="px-4 py-3 text-foreground">{s.topicName}</td>
                  <td className={`px-4 py-3 text-right font-semibold ${scoreColor(s.score)}`}>
                    {s.score}%
                  </td>
                  <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                    {s.endedAt ? new Date(s.endedAt).toLocaleString() : '—'}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground max-w-[260px] truncate" title={s.summary}>
                    {s.summary || '—'}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => handleDelete(s.sessionId)}
                      disabled={deletingId === s.sessionId}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-destructive hover:bg-destructive/10 disabled:opacity-50 transition-colors"
                      title="Delete session"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {deletingId === s.sessionId ? 'Deleting…' : 'Delete'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> Previous
          </button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent disabled:opacity-40"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
