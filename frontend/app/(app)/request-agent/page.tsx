'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight, Bot, CheckCircle2, ChevronDown, ChevronRight,
  Clock, Loader2, Plus, Sparkles, XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { INTERVIEW_TEMPLATES } from '@/lib/interview-templates';
import { useUser } from '@clerk/nextjs';

// ── Types ───────────────────────────────────────────────────────────────────

interface AgentRequest {
  id: string;
  domain: string;
  title: string;
  description: string;
  status: 'pending' | 'approved' | 'building' | 'published' | 'rejected';
  buildSteps: { status: string }[];
  kbDocCount?: number;
  createdAt: string;
}

// ── Domain options ───────────────────────────────────────────────────────────

const DOMAINS = INTERVIEW_TEMPLATES.map(t => ({ value: t.id, label: `${t.emoji} ${t.label}` }))
  .concat([{ value: 'custom', label: '✨ Something else (describe below)' }]);

// ── Status helpers ───────────────────────────────────────────────────────────

const STATUS_CONFIG = {
  pending:   { label: 'Awaiting Review', color: 'text-amber-400',   bg: 'bg-amber-500/10 border-amber-500/20',   Icon: Clock },
  approved:  { label: 'Approved',        color: 'text-blue-400',    bg: 'bg-blue-500/10 border-blue-500/20',     Icon: CheckCircle2 },
  building:  { label: 'Building…',       color: 'text-violet-400',  bg: 'bg-violet-500/10 border-violet-500/20', Icon: Loader2 },
  published: { label: 'Published ✓',     color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20', Icon: CheckCircle2 },
  rejected:  { label: 'Not Approved',   color: 'text-red-400',     bg: 'bg-red-500/10 border-red-500/20',       Icon: XCircle },
} as const;

// ── Request card ─────────────────────────────────────────────────────────────

function RequestCard({ req }: { req: AgentRequest }) {
  const cfg = STATUS_CONFIG[req.status] ?? STATUS_CONFIG.pending;
  const { Icon } = cfg;
  const doneSteps = req.buildSteps.filter(s => s.status === 'done').length;
  const totalSteps = req.buildSteps.length;
  const pct = totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0;

  return (
    <Link href={`/request-agent/${req.id}`}>
      <motion.div
        whileHover={{ y: -2 }}
        className="group flex items-start gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md"
      >
        {/* Status icon */}
        <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${cfg.bg}`}>
          <Icon className={`h-4 w-4 shrink-0 ${cfg.color} ${req.status === 'building' ? 'animate-spin' : ''}`} />
        </div>

        {/* Info */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-foreground truncate">{req.title}</span>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${cfg.bg} ${cfg.color}`}>
              {cfg.label}
            </span>
          </div>
          <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{req.description}</p>

          {/* Build progress */}
          {(req.status === 'building' || req.status === 'published') && totalSteps > 0 && (
            <div className="mt-2">
              <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
                <span>{doneSteps}/{totalSteps} steps</span>
                <span className={`font-semibold ${req.status === 'published' ? 'text-emerald-400' : 'text-violet-400'}`}>{pct}%</span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full ${req.status === 'published' ? 'bg-emerald-500' : 'bg-gradient-to-r from-violet-500 to-indigo-500'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )}

          {req.status === 'published' && req.kbDocCount && (
            <p className="mt-1 text-[11px] text-emerald-500">📚 {req.kbDocCount} KB chunks indexed</p>
          )}

          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Requested {new Date(req.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
          </p>
        </div>

        <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5" />
      </motion.div>
    </Link>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────

export default function RequestAgentPage() {
  const router = useRouter();
  const { user } = useUser();

  // Requests list
  const [requests, setRequests] = useState<AgentRequest[]>([]);
  const [loadingReqs, setLoadingReqs] = useState(true);

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<string | null>(null); // requestId after submit
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({ domain: '', title: '', description: '', useCase: '' });

  // ── Fetch user's requests ────────────────────────────────────────────────

  const loadRequests = useCallback(async () => {
    try {
      const res = await fetch('/api/agent-requests/mine');
      const data = await res.json();
      if (res.ok) setRequests(data.requests ?? []);
    } finally {
      setLoadingReqs(false);
    }
  }, []);

  useEffect(() => { loadRequests(); }, [loadRequests]);

  // ── Auto-fill title when domain changes ──────────────────────────────────

  const handleDomainChange = (value: string) => {
    const template = INTERVIEW_TEMPLATES.find(t => t.id === value);
    setForm(f => ({ ...f, domain: value, title: template ? `${template.label} Interviewer` : f.title }));
  };

  // ── Submit ───────────────────────────────────────────────────────────────

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.domain || !form.title || !form.description || !form.useCase) {
      setError('Please fill in all fields.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/agent-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          userName: user?.fullName ?? user?.username ?? 'User',
          userEmail: user?.primaryEmailAddress?.emailAddress,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Failed to submit'); return; }
      setSubmitted(data.request.id);
      setShowForm(false);
      await loadRequests();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">

      {/* ── Success toast after submit ─────────────────────────────────── */}
      <AnimatePresence>
        {submitted && (
          <motion.div
            initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
            className="mb-6 flex items-center gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3"
          >
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-emerald-300">Request submitted!</p>
              <p className="text-xs text-muted-foreground">Pending admin review. You'll see live progress once approved.</p>
            </div>
            <button
              onClick={() => router.push(`/request-agent/${submitted}`)}
              className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/25 transition-colors"
            >
              Track →
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="mb-8 flex items-start justify-between">
        <div>
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-lg shadow-emerald-500/25">
            <Bot className="h-5 w-5 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">Custom Agent Requests</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Request a dedicated AI interviewer for any domain — our team builds and publishes it for you.
          </p>
        </div>
        <button
          onClick={() => { setShowForm(v => !v); setError(null); }}
          className="flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-emerald-500/20 hover:shadow-emerald-500/35 transition-all hover:scale-[1.02]"
        >
          <Plus className="h-4 w-4" /> New Request
        </button>
      </div>

      {/* ── Collapsible Request Form ────────────────────────────────────── */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            key="form"
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            className="mb-8 overflow-hidden"
          >
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <p className="flex items-center gap-2 text-sm font-bold">
                  <Sparkles className="h-4 w-4 text-emerald-400" /> New Agent Request
                </p>
                <button onClick={() => setShowForm(false)} className="text-xs text-muted-foreground hover:text-foreground">
                  Cancel
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Domain */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Interview Domain <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <select
                      value={form.domain}
                      onChange={e => handleDomainChange(e.target.value)}
                      className="w-full appearance-none rounded-xl border border-border bg-background px-3 py-2.5 pr-8 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                    >
                      <option value="">Select a domain…</option>
                      {DOMAINS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  </div>
                </div>

                {/* Title */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Agent Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                    placeholder="e.g., Cloud Security Specialist"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Topics to cover <span className="text-red-400">*</span>
                  </label>
                  <textarea
                    value={form.description}
                    onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                    placeholder="e.g., AWS security, IAM policies, GuardDuty, incident response, SOC2…"
                    rows={3}
                    className="w-full resize-y rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>

                {/* Use case */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Use case <span className="text-red-400">*</span>
                  </label>
                  <textarea
                    value={form.useCase}
                    onChange={e => setForm(f => ({ ...f, useCase: e.target.value }))}
                    placeholder="e.g., Screening cloud security engineers for a fintech startup…"
                    rows={2}
                    className="w-full resize-y rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>

                {/* KB hint */}
                <div className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <p className="text-xs text-muted-foreground">
                    Once approved, we auto-scrape Google Scholar &amp; YouTube and build a domain knowledge base — so the AI becomes a genuine expert in your topic.
                  </p>
                </div>

                {error && (
                  <p className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 transition-all hover:scale-[1.01] disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                  {submitting ? 'Submitting…' : 'Submit Request'}
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── My Requests list ───────────────────────────────────────────── */}
      {loadingReqs ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
        </div>
      ) : requests.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-16 text-center"
        >
          <Bot className="mb-4 h-12 w-12 text-muted-foreground/30" />
          <p className="text-sm font-semibold text-muted-foreground">No requests yet</p>
          <p className="mt-1 text-xs text-muted-foreground/60">Click "New Request" to get started</p>
        </motion.div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Your requests ({requests.length})
          </p>
          {requests.map((req, i) => (
            <motion.div key={req.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <RequestCard req={req} />
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
