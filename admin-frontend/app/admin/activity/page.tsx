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
        <h1 className="text-foreground text-3xl font-bold">Activity Logs</h1>
        <p className="text-muted-foreground mt-1">
          Track user and admin actions across the platform, including errors and failures.
        </p>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label className="text-muted-foreground text-xs font-medium">User ID</label>
          <input
            className={inputCls}
            placeholder="Filter by user…"
            value={userIdFilter}
            onChange={(e) => setUserIdFilter(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
          />
        </div>
        <div className="space-y-1">
          <label className="text-muted-foreground text-xs font-medium">Event type</label>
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
          className="bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition"
        >
          <Search className="h-4 w-4" /> Apply
        </button>
        {(appliedUserId || appliedEvent) && (
          <button
            onClick={clearFilters}
            className="border-border text-muted-foreground hover:bg-accent flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm transition"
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
        <p className="text-muted-foreground text-sm">
          {loading ? 'Loading…' : `${pagination?.total ?? 0} log entries`}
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
      ) : logs.length === 0 ? (
        <div className="border-border bg-card rounded-xl border border-dashed p-12 text-center">
          <p className="text-muted-foreground">No activity logs found.</p>
        </div>
      ) : (
        <div className="border-border bg-card overflow-x-auto rounded-xl border">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-border bg-muted/40 border-b text-left">
                <th className="text-muted-foreground px-3 py-3 font-medium">Timestamp</th>
                <th className="text-muted-foreground px-3 py-3 font-medium">Event</th>
                <th className="text-muted-foreground px-3 py-3 font-medium">Method</th>
                <th className="text-muted-foreground px-3 py-3 font-medium">Path</th>
                <th className="text-muted-foreground px-3 py-3 font-medium">Status</th>
                <th className="text-muted-foreground px-3 py-3 font-medium">User</th>
                <th className="text-muted-foreground px-3 py-3 font-medium">Error</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log, i) => (
                <tr
                  key={i}
                  className={`border-border border-b last:border-0 ${
                    log.error ? 'bg-red-50/40 dark:bg-red-950/20' : i % 2 === 0 ? '' : 'bg-muted/10'
                  }`}
                >
                  <td className="text-muted-foreground px-3 py-2.5 font-mono whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="bg-secondary text-secondary-foreground rounded-md px-1.5 py-0.5 font-mono">
                      {log.event}
                    </span>
                  </td>
                  <td className="text-muted-foreground px-3 py-2.5 font-mono">{log.method}</td>
                  <td className="text-muted-foreground max-w-[200px] truncate px-3 py-2.5 font-mono">
                    {log.path}
                  </td>
                  <td
                    className={`px-3 py-2.5 font-mono font-semibold ${statusColor(log.statusCode)}`}
                  >
                    {log.statusCode ?? '—'}
                  </td>
                  <td className="text-muted-foreground max-w-[100px] truncate px-3 py-2.5 font-mono">
                    {log.userId}
                  </td>
                  <td className="max-w-[180px] truncate px-3 py-2.5 text-red-500">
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
