'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Trash2, Search, MessageSquare, X } from 'lucide-react';

interface SessionRecord {
  _id: string;
  sessionId: string;
  userId: string;
  topicName: string;
  score: number;
  summary: string;
  startedAt: string;
  endedAt: string;
  questionsAsked?: { question: string; userAnswer: string; rating: number; feedback: string }[];
  transcript?: { role: 'user' | 'assistant'; text: string; ts: number }[];
}

// ── Transcript panel ─────────────────────────────────────────────────────────

function TranscriptPanel({
  session,
  onClose,
}: {
  session: SessionRecord;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<SessionRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/admin/sessions/${session.sessionId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else setDetail(data.session as SessionRecord);
      })
      .catch(() => setError('Failed to load session detail'))
      .finally(() => setLoading(false));
  }, [session.sessionId]);

  const transcript = detail?.transcript ?? [];
  const questionsAsked = detail?.questionsAsked ?? [];

  return (
    // Backdrop
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      {/* Drawer */}
      <div className="relative flex h-full w-full max-w-2xl flex-col bg-background shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Interview Transcript
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {session.topicName} · {session.score}% ·{' '}
              {session.endedAt ? new Date(session.endedAt).toLocaleString() : '—'}
            </p>
            <p className="text-xs text-muted-foreground font-mono mt-0.5">{session.userId}</p>
          </div>
          <button
            onClick={onClose}
            className="ml-4 rounded-md p-1.5 text-muted-foreground hover:bg-accent"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="flex items-center justify-center py-20 text-muted-foreground">
              Loading transcript…
            </div>
          ) : error ? (
            <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          ) : (
            <>
              {/* Summary */}
              {detail?.summary && (
                <div className="rounded-lg border border-border bg-muted/40 p-4">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Summary
                  </p>
                  <p className="text-sm text-foreground">{detail.summary}</p>
                </div>
              )}

              {/* Structured Q&A */}
              {questionsAsked.length > 0 && (
                <div>
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Evaluated Q&amp;A ({questionsAsked.length})
                  </p>
                  <div className="space-y-3">
                    {questionsAsked.map((qa, i) => (
                      <div
                        key={i}
                        className="rounded-lg border border-border bg-card p-4 text-sm"
                      >
                        <p className="font-medium text-foreground">{qa.question}</p>
                        <p className="mt-1 text-muted-foreground">{qa.userAnswer}</p>
                        <div className="mt-2 flex items-center gap-3">
                          <span
                            className={`font-semibold ${
                              qa.rating >= 7
                                ? 'text-green-500'
                                : qa.rating >= 4
                                  ? 'text-yellow-500'
                                  : 'text-red-500'
                            }`}
                          >
                            {qa.rating}/10
                          </span>
                          <span className="text-xs text-muted-foreground">{qa.feedback}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Conversation transcript */}
              {transcript.length > 0 ? (
                <div>
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Full Conversation ({transcript.length} turns)
                  </p>
                  <div className="space-y-2">
                    {transcript.map((turn, i) => (
                      <div
                        key={i}
                        className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                            turn.role === 'user'
                              ? 'bg-primary text-primary-foreground rounded-br-sm'
                              : 'bg-muted text-foreground rounded-bl-sm'
                          }`}
                        >
                          <p className={`mb-1 text-[10px] font-semibold uppercase tracking-wide ${
                            turn.role === 'user' ? 'text-primary-foreground/70' : 'text-muted-foreground'
                          }`}>
                            {turn.role === 'user' ? 'Candidate' : 'AI Interviewer'}
                          </p>
                          <p>{turn.text}</p>
                          {turn.ts > 0 && (
                            <p className={`mt-1 text-[10px] ${
                              turn.role === 'user' ? 'text-primary-foreground/60' : 'text-muted-foreground/60'
                            }`}>
                              {new Date(turn.ts * 1000).toLocaleTimeString()}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">
                  No conversation transcript available for this session.
                  <p className="mt-1 text-xs">
                    Transcripts are captured for sessions recorded after this feature was deployed.
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function SessionsPage() {
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [userFilter, setUserFilter] = useState('');
  const [filterInput, setFilterInput] = useState('');
  const [selectedSession, setSelectedSession] = useState<SessionRecord | null>(null);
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
        if (selectedSession?.sessionId === sessionId) setSelectedSession(null);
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
          Browse and manage all interview sessions stored in MongoDB. Click{' '}
          <MessageSquare className="inline h-4 w-4 text-muted-foreground" /> to view the full
          conversation transcript.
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
                <tr
                  key={s._id ?? s.sessionId}
                  className={`hover:bg-muted/30 transition-colors ${
                    selectedSession?.sessionId === s.sessionId ? 'bg-muted/40' : ''
                  }`}
                >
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
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => setSelectedSession(s)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-blue-500 hover:bg-blue-500/10 transition-colors"
                        title="View transcript"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        Transcript
                      </button>
                      <button
                        onClick={() => handleDelete(s.sessionId)}
                        disabled={deletingId === s.sessionId}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-destructive hover:bg-destructive/10 disabled:opacity-50 transition-colors"
                        title="Delete session"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {deletingId === s.sessionId ? 'Deleting…' : 'Delete'}
                      </button>
                    </div>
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

      {/* Transcript slide-over */}
      {selectedSession && (
        <TranscriptPanel
          session={selectedSession}
          onClose={() => setSelectedSession(null)}
        />
      )}
    </div>
  );
}
