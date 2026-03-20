'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, Mic, Trophy } from 'lucide-react';
import { motion } from 'motion/react';

interface PublicSession {
  sessionId: string;
  userId: string;
  topicName: string;
  score: number;
  summary: string;
  endedAt: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export default function PublicInterviewsPage() {
  const [sessions, setSessions] = useState<PublicSession[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSessions = async (p: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/interview/public?page=${p}&limit=20`);
      if (!res.ok) throw new Error('Failed to load sessions');
      const data = await res.json();
      setSessions(data.sessions ?? []);
      setPagination(data.pagination ?? null);
    } catch (err) {
      console.error('[Public interviews]', err);
      setError('Could not load public interviews. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions(page);
  }, [page]);

  const scoreColor = (score: number) =>
    score >= 70 ? 'text-emerald-500' : score >= 50 ? 'text-amber-500' : 'text-red-500';

  const scoreBg = (score: number) =>
    score >= 70
      ? 'bg-emerald-500/10'
      : score >= 50
        ? 'bg-amber-500/10'
        : 'bg-red-500/10';

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground">Community Interviews</h1>
          <p className="mt-1 text-muted-foreground">
            Browse publicly shared interview sessions from our community.
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : sessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-16 text-center">
            <Mic className="mx-auto mb-4 h-10 w-10 text-muted-foreground/40" />
            <p className="text-muted-foreground">No public interview sessions yet.</p>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {sessions.map((session, i) => (
                <motion.div
                  key={session.sessionId}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="rounded-xl border border-border bg-card p-5 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-foreground truncate">{session.topicName}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {new Date(session.endedAt).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </p>
                    </div>
                    <div
                      className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold ${scoreBg(session.score)} ${scoreColor(session.score)}`}
                    >
                      <Trophy className="h-3.5 w-3.5" />
                      {session.score}%
                    </div>
                  </div>

                  {session.summary && (
                    <p className="mt-3 text-sm text-muted-foreground line-clamp-3">
                      {session.summary}
                    </p>
                  )}
                </motion.div>
              ))}
            </div>

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-3">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground hover:bg-accent disabled:opacity-40 transition"
                >
                  <ChevronLeft className="h-4 w-4" /> Prev
                </button>
                <span className="text-sm text-muted-foreground">
                  {page} / {pagination.totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  disabled={page >= pagination.totalPages}
                  className="flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground hover:bg-accent disabled:opacity-40 transition"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </>
        )}
      </motion.div>
    </div>
  );
}
