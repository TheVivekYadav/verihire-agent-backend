'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle, Bot, Check, CheckCircle2, ChevronRight,
  Clock, Loader2, RefreshCw, Sparkles, X, XCircle,
} from 'lucide-react';
import Link from 'next/link';

interface BuildStep {
  key: string;
  label: string;
  detail: string;
  status: 'pending' | 'running' | 'done' | 'error';
}

interface AgentRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail?: string;
  domain: string;
  title: string;
  description: string;
  useCase: string;
  status: 'pending' | 'approved' | 'building' | 'published' | 'rejected';
  buildSteps: BuildStep[];
  rejectionReason?: string;
  kbDocCount?: number;
  createdAt: string;
  updatedAt: string;
}

const STATUS_STYLES: Record<string, string> = {
  pending:   'border-amber-500/30 bg-amber-500/10 text-amber-400',
  approved:  'border-blue-500/30 bg-blue-500/10 text-blue-400',
  building:  'border-violet-500/30 bg-violet-500/10 text-violet-400',
  published: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
  rejected:  'border-red-500/30 bg-red-500/10 text-red-400',
};

const STATUS_LABEL: Record<string, string> = {
  pending:   '⏳ Pending',
  approved:  '✓ Approved',
  building:  '⚙ Building',
  published: '✅ Published',
  rejected:  '✗ Rejected',
};

export default function AdminAgentRequestsPage() {
  const [requests, setRequests] = useState<AgentRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [actioning, setActioning] = useState<string | null>(null);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [filter, setFilter] = useState<string>('all');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/agent-requests');
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Failed to load'); return; }
      setRequests(data.requests ?? []);
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function approve(id: string) {
    setActioning(id);
    setError(null);
    try {
      const res = await fetch(`/api/agent-requests/${id}/approve`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Failed to approve'); return; }
      setSuccess('Build pipeline started!');
      await load();
      setTimeout(() => setSuccess(null), 4000);
    } catch {
      setError('Network error');
    } finally {
      setActioning(null);
    }
  }

  async function reject(id: string) {
    setActioning(id);
    setError(null);
    try {
      const res = await fetch(`/api/agent-requests/${id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: rejectReason || 'Not approved at this time.' }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Failed to reject'); return; }
      setSuccess('Request rejected.');
      setRejectId(null);
      setRejectReason('');
      await load();
      setTimeout(() => setSuccess(null), 3000);
    } catch {
      setError('Network error');
    } finally {
      setActioning(null);
    }
  }

  const filtered = filter === 'all' ? requests : requests.filter(r => r.status === filter);

  return (
    <div className="flex h-[calc(100vh-56px)] flex-col overflow-hidden">
      {/* Header */}
      <div className="border-b border-border px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/15">
              <Bot className="h-4 w-4 text-violet-400" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-foreground">Agent Requests</h1>
              <p className="text-xs text-muted-foreground">{requests.length} total · {requests.filter(r => r.status === 'pending').length} pending</p>
            </div>
          </div>
          <button onClick={load} className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>

        {/* Filter tabs */}
        <div className="mt-3 flex gap-1.5 flex-wrap">
          {['all', 'pending', 'building', 'published', 'rejected'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors capitalize ${
                filter === f
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card border border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              {f === 'all' ? `All (${requests.length})` : `${STATUS_LABEL[f] ?? f} (${requests.filter(r => r.status === f).length})`}
            </button>
          ))}
        </div>
      </div>

      {/* Toasts */}
      <AnimatePresence>
        {(error || success) && (
          <motion.div
            initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            className="shrink-0 px-6 pt-3"
          >
            {error && (
              <div className="mb-2 flex items-center gap-3 rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-2.5 text-sm text-red-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span className="flex-1">{error}</span>
                <button onClick={() => setError(null)}><X className="h-4 w-4" /></button>
              </div>
            )}
            {success && (
              <div className="mb-2 flex items-center gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-400">
                <Check className="h-4 w-4 shrink-0" />
                <span className="flex-1">{success}</span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Bot className="mb-3 h-12 w-12 text-muted-foreground/30" />
            <p className="text-sm font-semibold text-muted-foreground">No {filter !== 'all' ? filter : ''} requests</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(r => (
              <motion.div
                key={r.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl border border-border bg-card overflow-hidden"
              >
                {/* Main row */}
                <div className="flex items-start gap-4 p-4">
                  {/* Icon */}
                  <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${STATUS_STYLES[r.status]}`}>
                    {r.status === 'published' ? <CheckCircle2 className="h-4 w-4" /> :
                     r.status === 'building'  ? <Loader2 className="h-4 w-4 animate-spin" /> :
                     r.status === 'rejected'  ? <XCircle className="h-4 w-4" /> :
                     r.status === 'pending'   ? <Clock className="h-4 w-4" /> :
                     <Sparkles className="h-4 w-4" />}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-foreground">{r.title}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS_STYLES[r.status]}`}>
                        {STATUS_LABEL[r.status]}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">{r.description}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                      <span>👤 {r.userName}</span>
                      {r.userEmail && <span>✉ {r.userEmail}</span>}
                      <span>🏷 {r.domain}</span>
                      <span>🕐 {new Date(r.createdAt).toLocaleDateString()}</span>
                      {r.kbDocCount && <span>📚 {r.kbDocCount} KB chunks</span>}
                    </div>

                    {/* Build progress mini bar */}
                    {(r.status === 'building' || r.status === 'published') && (
                      <div className="mt-2">
                        <div className="mb-1 flex items-center justify-between text-[10px] text-zinc-500">
                          <span>{r.buildSteps.filter(s => s.status === 'done').length}/{r.buildSteps.length} steps</span>
                          <Link href={`/request-agent/${r.id}`} className="text-violet-400 hover:underline flex items-center gap-0.5">
                            View details <ChevronRight className="h-3 w-3" />
                          </Link>
                        </div>
                        <div className="h-1 w-full overflow-hidden rounded-full bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 transition-all duration-500"
                            style={{ width: `${Math.round((r.buildSteps.filter(s => s.status === 'done').length / r.buildSteps.length) * 100)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {r.rejectionReason && (
                      <p className="mt-1 text-[11px] text-red-400">Reason: {r.rejectionReason}</p>
                    )}
                  </div>

                  {/* Actions */}
                  {r.status === 'pending' && (
                    <div className="flex shrink-0 gap-2">
                      <button
                        onClick={() => approve(r.id)}
                        disabled={actioning === r.id}
                        className="flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/20 transition-colors disabled:opacity-50"
                      >
                        {actioning === r.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                        Approve & Build
                      </button>
                      <button
                        onClick={() => setRejectId(r.id)}
                        className="flex items-center gap-1.5 rounded-xl border border-red-500/20 bg-red-500/5 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/10 transition-colors"
                      >
                        <X className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  )}
                </div>

                {/* Reject form inline */}
                <AnimatePresence>
                  {rejectId === r.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                      className="border-t border-border"
                    >
                      <div className="flex items-center gap-3 px-4 py-3">
                        <textarea
                          value={rejectReason}
                          onChange={e => setRejectReason(e.target.value)}
                          placeholder="Reason for rejection (optional)…"
                          rows={2}
                          className="flex-1 resize-none rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                        />
                        <div className="flex flex-col gap-1.5">
                          <button
                            onClick={() => reject(r.id)}
                            disabled={actioning === r.id}
                            className="rounded-lg bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/25 transition-colors"
                          >
                            {actioning === r.id ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Confirm'}
                          </button>
                          <button onClick={() => setRejectId(null)} className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
                            Cancel
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
