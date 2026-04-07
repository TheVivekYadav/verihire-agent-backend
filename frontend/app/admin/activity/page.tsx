'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, Search, X, Bot, Globe, Wrench, BookOpen, MessageSquare, CheckCircle } from 'lucide-react';

interface ActivityLog {
  userId: string;
  event: string;
  path: string;
  method: string;
  statusCode?: number;
  details?: Record<string, any>;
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

function getAgentEventIcon(event: string) {
  switch (event) {
    case 'agent_tool_call':
    case 'agent_tool_invoke': return <Wrench className="h-4 w-4 text-blue-500" />;
    case 'agent_tool_success': return <CheckCircle className="h-4 w-4 text-emerald-500" />;
    case 'agent_tool_error':
    case 'agent_tool_exception': return <Wrench className="h-4 w-4 text-red-500" />;
    case 'agent_kb_search': return <BookOpen className="h-4 w-4 text-purple-500" />;
    case 'agent_context_fetch': return <MessageSquare className="h-4 w-4 text-emerald-500" />;
    case 'agent_interview_end': return <CheckCircle className="h-4 w-4 text-amber-500" />;
    default: return <Bot className="h-4 w-4 text-muted-foreground" />;
  }
}

function getAgentEventLabel(event: string) {
    switch (event) {
        case 'agent_tool_call':
        case 'agent_tool_invoke': return 'Tool Call';
        case 'agent_tool_success': return 'Tool Success';
        case 'agent_tool_error': return 'Tool Error';
        case 'agent_tool_exception': return 'Tool Exception';
        case 'agent_kb_search': return 'Knowledge Search';
        case 'agent_context_fetch': return 'Context Fetch';
        case 'agent_interview_end': return 'Interview Ended';
        default: return event;
    }
}

export default function AdminActivityPage() {
  const [activeTab, setActiveTab] = useState<'http' | 'ai'>('http');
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

  // Tab switching resets pagination and filters (except we keep userId filter if they want to track a user across tabs)
  const handleTabChange = (tab: 'http' | 'ai') => {
    setActiveTab(tab);
    setPage(1);
    setEventFilter('');
    setAppliedEvent('');
  };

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

  // Filter logs locally based on the active tab type
  // HTTP logs = not starting with "agent_"
  // AI Logs = starting with "agent_"
  const filteredLogs = logs.filter(log => 
    activeTab === 'ai' ? log.event.startsWith('agent_') : !log.event.startsWith('agent_')
  );

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="mb-6">
        <h1 className="text-foreground text-3xl font-bold">Activity Logs</h1>
        <p className="text-muted-foreground mt-1">
          Track user and admin actions across the platform, including errors and failures.
        </p>
      </div>

      {/* Tabs */}
      <div className="border-b border-border/60 mb-6 flex gap-6">
        <button
          onClick={() => handleTabChange('http')}
          className={`flex items-center gap-2 pb-3 text-sm font-medium transition-colors border-b-2 ${
            activeTab === 'http' 
            ? 'border-primary text-primary' 
            : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Globe className="h-4 w-4" />
          HTTP Logs
        </button>
        <button
          onClick={() => handleTabChange('ai')}
          className={`flex items-center gap-2 pb-3 text-sm font-medium transition-colors border-b-2 ${
            activeTab === 'ai' 
            ? 'border-primary text-primary' 
            : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Bot className="h-4 w-4" />
          AI Agent Logs
        </button>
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
        
        {/* Only show event filter for HTTP logs since AI logs are explicitly agent_* */}
        {activeTab === 'http' && (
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
        )}
        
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
          {loading ? 'Loading…' : `${filteredLogs.length} entries on this page (Tab Filtering)`}
        </p>
        <div className="text-muted-foreground flex items-center gap-2 text-sm">
          <span>
            Database Page {page} of {totalPages}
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
      ) : filteredLogs.length === 0 ? (
        <div className="border-border bg-card rounded-xl border border-dashed p-12 text-center">
          <p className="text-muted-foreground">No {activeTab === 'ai' ? 'AI Agent' : 'HTTP'} logs found on this page.</p>
        </div>
      ) : activeTab === 'http' ? (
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
              {filteredLogs.map((log, i) => (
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
      ) : (
        <div className="space-y-4">
            {/* AI Agent Timeline View */}
            {filteredLogs.map((log, i) => (
                <div key={i} className="border-border bg-card overflow-hidden rounded-xl border">
                    <div className="flex items-center gap-4 bg-muted/30 px-4 py-3 border-b border-border/50">
                        <div className="p-2 border border-border/50 bg-background rounded-md shadow-sm">
                            {getAgentEventIcon(log.event)}
                        </div>
                        <div className="flex-1">
                            <h3 className="font-semibold text-sm">{getAgentEventLabel(log.event)}</h3>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                                <span className="font-mono">{new Date(log.timestamp).toLocaleString()}</span>
                                {log.details?.sessionId && (
                                    <>
                                        <span>•</span>
                                        <span className="font-mono">Session: {log.details.sessionId}</span>
                                    </>
                                )}
                                <span>•</span>
                                <span className="font-mono">User: {log.userId}</span>
                            </div>
                        </div>
                    </div>
                    
                    <div className="p-4 bg-card">
                        {log.event === 'agent_kb_search' && (
                            <div className="space-y-3">
                                <div>
                                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Query</span>
                                    <p className="text-sm mt-1">{log.details?.query}</p>
                                </div>
                                
                                {log.details?.matches > 0 ? (
                                    <div>
                                        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Top Matches ({log.details?.matches} found)</span>
                                        <ul className="mt-2 space-y-2">
                                            {log.details?.topMatches?.map((match: any, idx: number) => (
                                                <li key={idx} className="text-sm flex items-center gap-2 bg-muted/40 p-2 rounded-md border border-border/40">
                                                    <span className="font-medium">{match.title}</span>
                                                    <span className="text-muted-foreground text-xs font-mono ml-auto">Score: {match.score?.toFixed(3)}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                ) : (
                                    <div className="text-sm text-amber-500 font-medium bg-amber-500/10 p-2 rounded-md border border-amber-500/20">
                                        No relevant context found in Knowledge Base.
                                    </div>
                                )}
                            </div>
                        )}

                        {(log.event === 'agent_tool_call' || log.event === 'agent_tool_invoke') && (
                            <div className="space-y-3">
                                <div>
                                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Tool Invoked</span>
                                    <div className="mt-1 font-mono text-sm inline-block bg-muted px-2 py-1 rounded-md text-primary">{log.details?.tool}</div>
                                </div>
                                <div>
                                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Details</span>
                                    <pre className="mt-1 text-xs bg-muted/50 p-3 rounded-md border border-border/50 text-foreground overflow-x-auto">
                                        {JSON.stringify(Object.fromEntries(
                                            Object.entries(log.details || {}).filter(([k]) => k !== 'tool' && k !== 'sessionId')
                                        ), null, 2)}
                                    </pre>
                                </div>
                            </div>
                        )}

                        {log.event === 'agent_tool_success' && (
                            <div className="space-y-3">
                                <div>
                                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Tool</span>
                                    <div className="mt-1 font-mono text-sm inline-block bg-muted px-2 py-1 rounded-md text-emerald-500">{log.details?.tool}</div>
                                </div>
                                {log.details?.statusCode !== undefined && (
                                    <p className="text-xs text-muted-foreground">Status: {String(log.details.statusCode)}</p>
                                )}
                            </div>
                        )}

                        {(log.event === 'agent_tool_error' || log.event === 'agent_tool_exception') && (
                            <div className="space-y-3">
                                <div>
                                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Tool</span>
                                    <div className="mt-1 font-mono text-sm inline-block bg-muted px-2 py-1 rounded-md text-red-500">{log.details?.tool}</div>
                                </div>
                                {(log.details?.response || log.details?.error) && (
                                    <div>
                                        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                            {log.event === 'agent_tool_error' ? 'Response' : 'Exception'}
                                        </span>
                                        <pre className="mt-1 text-xs bg-red-500/10 p-3 rounded-md border border-red-500/20 text-red-400 overflow-x-auto whitespace-pre-wrap break-words">
                                            {String(log.details?.response ?? log.details?.error ?? '')}
                                        </pre>
                                    </div>
                                )}
                            </div>
                        )}

                        {log.event === 'agent_context_fetch' && (
                            <div className="space-y-3">
                                <div>
                                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Context Loaded</span>
                                    <p className="text-sm mt-1 font-medium">{log.details?.contextType === 'profile' ? 'Candidate Profile' : 'Interview Topic Information'}</p>
                                    {log.details?.topic && <p className="text-sm text-muted-foreground mt-1">Topic: {log.details.topic}</p>}
                                </div>
                            </div>
                        )}
                        
                        {log.event === 'agent_interview_end' && (
                            <div className="space-y-3">
                                <div className="flex gap-6">
                                    <div>
                                        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Topic Assessed</span>
                                        <p className="text-sm mt-1 font-medium">{log.details?.topic}</p>
                                    </div>
                                    <div>
                                        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Final Score</span>
                                        <p className="text-sm mt-1 font-bold text-emerald-500">{log.details?.score}/100</p>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            ))}
        </div>
      )}
    </div>
  );
}
