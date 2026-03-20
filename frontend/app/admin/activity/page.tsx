'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, Search, X } from 'lucide-react';

interface ActivityLog {
  userId: string;
  event: string;
  path: string;
  method: string;
  statusCode?: number;
  details?: Record<string, unknown>;
  error?: string;
  timestamp: string;
  ip?: string;
  userAgent?: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const STATUS_COLOR: Record<string, string> = {
  '2': 'text-emerald-500',
  '3': 'text-blue-500',
  '4': 'text-amber-500',
  '5': 'text-red-500',
};

function statusColor(code?: number) {
  if (!code) return 'text-muted-foreground';
  return STATUS_COLOR[String(code)[0]] ?? 'text-muted-foreground';
}

export default function AdminActivityPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [userIdFilter, setUserIdFilter] = useState('');
  const [eventFilter, setEventFilter] = useState('');
  const [appliedUserId, setAppliedUserId] = useState('');
  const [appliedEvent, setAppliedEvent] = useState('');
  const limit = 50;

  const fetchLogs = (p: number, uid: string, evt: string) => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({
      page: String(p),
      limit: String(limit),
      ...(uid ? { userId: uid } : {}),
      ...(evt ? { event: evt } : {}),
    });
    fetch(`/api/admin/activity-logs?${params}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          setError(data.error);
        } else {
          setLogs(data.logs ?? []);
          setPagination(data.pagination ?? null);
        }
      })
      .catch((err) => {
        console.error('[Admin activity logs]', err);
        setError('Failed to load activity logs');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchLogs(page, appliedUserId, appliedEvent);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, appliedUserId, appliedEvent]);

  const applyFilters = () => {
    setPage(1);
    setAppliedUserId(userIdFilter.trim());
    setAppliedEvent(eventFilter.trim());
  };

  const clearFilters = () => {
    setUserIdFilter('');
    setEventFilter('');
    setPage(1);
    setAppliedUserId('');
    setAppliedEvent('');
  };

  const totalPages = pagination?.totalPages ?? 1;
  const inputCls =
    'rounded-lg border border-input bg-background px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition';

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">Activity Logs</h1>
        <p className="mt-1 text-muted-foreground">
          Track user and admin actions across the platform, including errors and failures.
        </p>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">User ID</label>
          <input
            className={inputCls}
            placeholder="Filter by user…"
            value={userIdFilter}
            onChange={(e) => setUserIdFilter(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Event type</label>
          <input
            className={inputCls}
            placeholder="e.g. profile_update"
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
          />
        </div>
        <button
          onClick={applyFilters}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition"
        >
          <Search className="h-4 w-4" /> Apply
        </button>
        {(appliedUserId || appliedEvent) && (
          <button
            onClick={clearFilters}
            className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent transition"
          >
            <X className="h-4 w-4" /> Clear
          </button>
        )}
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Pagination header */}
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {loading ? 'Loading…' : `${pagination?.total ?? 0} log entries`}
        </p>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="rounded p-1 hover:bg-accent disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="rounded p-1 hover:bg-accent disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
          <p className="text-muted-foreground">No activity logs found.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-left">
                <th className="px-3 py-3 font-medium text-muted-foreground">Timestamp</th>
                <th className="px-3 py-3 font-medium text-muted-foreground">Event</th>
                <th className="px-3 py-3 font-medium text-muted-foreground">Method</th>
                <th className="px-3 py-3 font-medium text-muted-foreground">Path</th>
                <th className="px-3 py-3 font-medium text-muted-foreground">Status</th>
                <th className="px-3 py-3 font-medium text-muted-foreground">User</th>
                <th className="px-3 py-3 font-medium text-muted-foreground">Error</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log, i) => (
                <tr
                  key={i}
                  className={`border-b border-border last:border-0 ${
                    log.error ? 'bg-red-50/40 dark:bg-red-950/20' : i % 2 === 0 ? '' : 'bg-muted/10'
                  }`}
                >
                  <td className="px-3 py-2.5 font-mono text-muted-foreground whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-secondary-foreground">
                      {log.event}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-muted-foreground">{log.method}</td>
                  <td className="px-3 py-2.5 font-mono text-muted-foreground max-w-[200px] truncate">
                    {log.path}
                  </td>
                  <td className={`px-3 py-2.5 font-mono font-semibold ${statusColor(log.statusCode)}`}>
                    {log.statusCode ?? '—'}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-muted-foreground max-w-[100px] truncate">
                    {log.userId}
                  </td>
                  <td className="px-3 py-2.5 text-red-500 max-w-[180px] truncate">
                    {log.error || ''}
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
