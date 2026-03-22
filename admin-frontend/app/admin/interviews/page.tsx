'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, EyeOff, Loader2 } from 'lucide-react';

interface InterviewSession {
  sessionId: string;
  userId: string;
  topicName: string;
  score: number;
  endedAt: string;
  isPublic?: boolean;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export default function AdminInterviewsPage() {
  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const limit = 20;

  const fetchSessions = (p: number) => {
    setLoading(true);
    fetch(`/api/admin/interviews?page=${p}&limit=${limit}`)
      .then((r) => r.json())
      .then((data) => {
        setSessions(data.sessions ?? []);
        setPagination(data.pagination ?? null);
      })
      .catch((err) => {
        console.error('[Admin interviews]', err);
        setError('Failed to load interviews');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchSessions(page);
  }, [page]);

  const toggleVisibility = async (session: InterviewSession) => {
    setTogglingId(session.sessionId);
    try {
      const res = await fetch(`/api/admin/interviews/${session.sessionId}/visibility`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublic: !session.isPublic }),
      });
      if (res.ok) {
        setSessions((prev) =>
          prev.map((s) => (s.sessionId === session.sessionId ? { ...s, isPublic: !s.isPublic } : s))
        );
      } else {
        setError('Failed to update visibility');
      }
    } finally {
      setTogglingId(null);
    }
  };

  const totalPages = pagination?.totalPages ?? 1;

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-6">
        <h1 className="text-foreground text-3xl font-bold">Interview Sessions</h1>
        <p className="text-muted-foreground mt-1">
          Control which interview sessions are publicly visible on the platform.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="mb-2 flex items-center justify-between">
        <p className="text-muted-foreground text-sm">
          {loading ? 'Loading…' : `${pagination?.total ?? 0} total sessions`}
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
        <div className="flex items-center justify-center py-20">
          <Loader2 className="text-muted-foreground h-8 w-8 animate-spin" />
        </div>
      ) : sessions.length === 0 ? (
        <div className="border-border bg-card rounded-xl border border-dashed p-12 text-center">
          <p className="text-muted-foreground">No interview sessions found.</p>
        </div>
      ) : (
        <div className="border-border bg-card overflow-hidden rounded-xl border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-border bg-muted/40 border-b text-left">
                <th className="text-muted-foreground px-4 py-3 font-medium">Topic</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">User ID</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Score</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Date</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Visibility</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s, i) => (
                <tr
                  key={s.sessionId}
                  className={`border-border border-b last:border-0 ${
                    i % 2 === 0 ? '' : 'bg-muted/20'
                  }`}
                >
                  <td className="text-foreground max-w-[160px] truncate px-4 py-3 font-medium">
                    {s.topicName}
                  </td>
                  <td className="text-muted-foreground max-w-[120px] truncate px-4 py-3 font-mono text-xs">
                    {s.userId}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-sm font-semibold ${
                        s.score >= 70
                          ? 'text-emerald-500'
                          : s.score >= 50
                            ? 'text-amber-500'
                            : 'text-red-500'
                      }`}
                    >
                      {s.score}%
                    </span>
                  </td>
                  <td className="text-muted-foreground px-4 py-3 text-xs">
                    {new Date(s.endedAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        s.isPublic
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {s.isPublic ? 'Public' : 'Private'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleVisibility(s)}
                      disabled={togglingId === s.sessionId}
                      title={s.isPublic ? 'Make private' : 'Make public'}
                      className={`rounded-lg p-1.5 transition-colors disabled:opacity-50 ${
                        s.isPublic
                          ? 'text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950'
                          : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                      }`}
                    >
                      {togglingId === s.sessionId ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : s.isPublic ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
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
