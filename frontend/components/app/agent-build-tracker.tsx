'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bot, BookOpen, CheckCircle2, Clock, Globe, Loader2,
  Mic, Search, Sparkles, Video, XCircle, Zap,
} from 'lucide-react';
import Link from 'next/link';

// ─── Types ─────────────────────────────────────────────────────────────────

interface BuildStep {
  key: string;
  label: string;
  detail: string;
  status: 'pending' | 'running' | 'done' | 'error';
  startedAt?: string;
  completedAt?: string;
}

interface AgentRequest {
  id: string;
  domain: string;
  title: string;
  description: string;
  status: 'pending' | 'approved' | 'building' | 'published' | 'rejected';
  buildSteps: BuildStep[];
  rejectionReason?: string;
  kbDocCount?: number;
  agentId?: string;
  interviewTypeId?: string;
  createdAt: string;
  updatedAt: string;
}

// ─── Step icon map ──────────────────────────────────────────────────────────

function StepIcon({ stepKey, className }: { stepKey: string; className?: string }) {
  const map: Record<string, React.ReactNode> = {
    approved:       <Sparkles className={className} />,
    agent:          <Bot className={className} />,
    interview_type: <BookOpen className={className} />,
    google_scrape:  <Globe className={className} />,
    yt_scrape:      <Video className={className} />,
    kb_index:       <Search className={className} />,
    test:           <Mic className={className} />,
    publish:        <Zap className={className} />,
  };
  return <>{map[stepKey] ?? <Sparkles className={className} />}</>;
}

// ─── Single Step Row ────────────────────────────────────────────────────────

function StepRow({ step, index, isLast }: { step: BuildStep; index: number; isLast: boolean }) {
  const isDone    = step.status === 'done';
  const isRunning = step.status === 'running';
  const isPending = step.status === 'pending';
  const isError   = step.status === 'error';

  return (
    <div className="relative flex gap-4">
      {/* Vertical connector line */}
      {!isLast && (
        <div className="absolute left-5 top-10 bottom-0 w-px">
          <div
            className={`h-full w-full transition-colors duration-700 ${
              isDone ? 'bg-emerald-500/60' : 'bg-zinc-700/60'
            }`}
          />
        </div>
      )}

      {/* Step icon circle */}
      <div className="relative z-10 shrink-0">
        <AnimatePresence mode="wait">
          {isDone && (
            <motion.div
              key="done"
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/15"
            >
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            </motion.div>
          )}
          {isRunning && (
            <motion.div
              key="running"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-violet-500/40 bg-violet-500/15"
            >
              {/* Pulse ring */}
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-violet-400/20" />
              <StepIcon stepKey={step.key} className="h-4 w-4 text-violet-400" />
            </motion.div>
          )}
          {isPending && (
            <motion.div
              key="pending"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-700/60 bg-zinc-800/60"
            >
              <StepIcon stepKey={step.key} className="h-4 w-4 text-zinc-600" />
            </motion.div>
          )}
          {isError && (
            <motion.div
              key="error"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-red-500/40 bg-red-500/15"
            >
              <XCircle className="h-5 w-5 text-red-400" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Step content */}
      <motion.div
        initial={{ opacity: 0, x: -8 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: index * 0.06 }}
        className="flex-1 pb-8"
      >
        <div className="flex items-center gap-2">
          <p
            className={`text-sm font-semibold ${
              isDone    ? 'text-emerald-300' :
              isRunning ? 'text-violet-300'  :
              isError   ? 'text-red-300'     :
              'text-zinc-500'
            }`}
          >
            {step.label}
          </p>
          {isRunning && (
            <span className="flex items-center gap-1 rounded-full bg-violet-500/15 border border-violet-500/25 px-2 py-0.5 text-[10px] font-semibold text-violet-400">
              <Loader2 className="h-2.5 w-2.5 animate-spin" /> running
            </span>
          )}
          {isDone && (
            <span className="rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
              done
            </span>
          )}
        </div>
        <AnimatePresence>
          {(isRunning || isDone) && (
            <motion.p
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className={`mt-0.5 text-xs leading-relaxed ${isDone ? 'text-zinc-400' : 'text-zinc-500'}`}
            >
              {isRunning ? (
                <span className="flex items-center gap-1.5">
                  <span className="inline-flex gap-0.5">
                    {[0,1,2].map(i => (
                      <motion.span
                        key={i}
                        className="inline-block h-1 w-1 rounded-full bg-violet-400"
                        animate={{ opacity: [0.3, 1, 0.3] }}
                        transition={{ repeat: Infinity, duration: 1.2, delay: i * 0.2 }}
                      />
                    ))}
                  </span>
                  {step.detail}
                </span>
              ) : step.detail}
            </motion.p>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

// ─── Main status tracker ────────────────────────────────────────────────────

export function AgentBuildTracker({ requestId }: { requestId: string }) {
  const [request, setRequest] = useState<AgentRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  async function fetchStatus() {
    try {
      const res = await fetch(`/api/agent-requests/${requestId}`);
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Failed to load status'); return; }
      setRequest(data.request);
      // Stop polling once terminal state
      if (['published', 'rejected'].includes(data.request.status)) {
        if (pollRef.current) clearInterval(pollRef.current);
      }
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchStatus();
    pollRef.current = setInterval(fetchStatus, 2000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [requestId]);

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-violet-400" />
      </div>
    );
  }
  if (error || !request) {
    return (
      <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-8 text-center">
        <XCircle className="mx-auto mb-3 h-10 w-10 text-red-400" />
        <p className="text-red-300">{error ?? 'Request not found'}</p>
      </div>
    );
  }

  const isBuilding  = request.status === 'building';
  const isPublished = request.status === 'published';
  const isPending   = request.status === 'pending';
  const isRejected  = request.status === 'rejected';

  const doneCount   = request.buildSteps.filter(s => s.status === 'done').length;
  const totalSteps  = request.buildSteps.length;
  const progressPct = Math.round((doneCount / totalSteps) * 100);

  return (
    <div className="mx-auto max-w-2xl">
      {/* Header card */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 overflow-hidden rounded-2xl border border-zinc-700/50 bg-zinc-900/80 backdrop-blur-sm"
      >
        {/* Status bar */}
        <div className={`px-6 py-4 ${
          isPublished ? 'bg-gradient-to-r from-emerald-600/20 to-teal-600/20 border-b border-emerald-500/20' :
          isBuilding  ? 'bg-gradient-to-r from-violet-600/15 to-indigo-600/15 border-b border-violet-500/20' :
          isPending   ? 'bg-zinc-800/60 border-b border-zinc-700/40' :
          'bg-red-600/10 border-b border-red-500/20'
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {isBuilding && (
                <div className="relative flex h-8 w-8 items-center justify-center rounded-full bg-violet-500/20">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-violet-400/25" />
                  <Loader2 className="h-4 w-4 animate-spin text-violet-400" />
                </div>
              )}
              {isPublished && (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/20">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                </div>
              )}
              {isPending && (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/20">
                  <Clock className="h-4 w-4 text-amber-400" />
                </div>
              )}
              {isRejected && (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500/20">
                  <XCircle className="h-4 w-4 text-red-400" />
                </div>
              )}
              <div>
                <p className="text-sm font-bold text-white">{request.title}</p>
                <p className="text-xs text-zinc-400">{request.domain} · Requested {new Date(request.createdAt).toLocaleDateString()}</p>
              </div>
            </div>
            <span className={`rounded-full border px-3 py-1 text-xs font-bold ${
              isPublished ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' :
              isBuilding  ? 'border-violet-500/30 bg-violet-500/10 text-violet-400'   :
              isPending   ? 'border-amber-500/30 bg-amber-500/10 text-amber-400'      :
              'border-red-500/30 bg-red-500/10 text-red-400'
            }`}>
              {isPublished ? '✓ Published' : isBuilding ? 'Building…' : isPending ? 'Awaiting Approval' : 'Not Approved'}
            </span>
          </div>
        </div>

        {/* Progress bar */}
        {(isBuilding || isPublished) && (
          <div className="px-6 py-3 border-b border-zinc-700/40">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-zinc-500">{doneCount} of {totalSteps} steps complete</span>
              <span className={`font-semibold ${isPublished ? 'text-emerald-400' : 'text-violet-400'}`}>{progressPct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
              <motion.div
                className={`h-full rounded-full ${isPublished ? 'bg-emerald-500' : 'bg-gradient-to-r from-violet-500 to-indigo-500'}`}
                initial={{ width: 0 }}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
              />
            </div>
          </div>
        )}

        {/* Pending state */}
        {isPending && (
          <div className="flex items-start gap-3 px-6 py-4">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <p className="text-sm text-zinc-400">
              Your request is in the queue. An admin will review it soon — you'll see the build progress here automatically once approved.
            </p>
          </div>
        )}

        {/* Rejected */}
        {isRejected && (
          <div className="flex items-start gap-3 px-6 py-4">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <div>
              <p className="text-sm font-medium text-red-300">Request not approved</p>
              {request.rejectionReason && (
                <p className="mt-0.5 text-xs text-zinc-400">{request.rejectionReason}</p>
              )}
            </div>
          </div>
        )}

        {/* Published success */}
        {isPublished && (
          <div className="px-6 py-5 text-center">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 200 }}
            >
              <div className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 shadow-lg shadow-emerald-500/30">
                <Sparkles className="h-7 w-7 text-white" />
              </div>
              <h3 className="mb-1 text-lg font-bold text-emerald-300">Your agent is live! 🎉</h3>
              <p className="mb-4 text-sm text-zinc-400">
                {request.kbDocCount ? `Knowledge base loaded with ${request.kbDocCount} chunks.` : 'Knowledge base indexed.'} Start your interview now.
              </p>
              <Link
                href={request.interviewTypeId ? `/interview?topic=${request.interviewTypeId}&agentConfigId=${request.agentId}` : '/interview'}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all hover:scale-105"
              >
                <Mic className="h-4 w-4" /> Start Interview
              </Link>
            </motion.div>
          </div>
        )}
      </motion.div>

      {/* Build steps */}
      {(isBuilding || isPublished) && request.buildSteps.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="rounded-2xl border border-zinc-700/50 bg-zinc-900/60 px-6 py-5"
        >
          <p className="mb-5 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-zinc-500">
            <Zap className="h-3.5 w-3.5" /> Build Pipeline
          </p>
          {request.buildSteps.map((step, i) => (
            <StepRow
              key={step.key}
              step={step}
              index={i}
              isLast={i === request.buildSteps.length - 1}
            />
          ))}
        </motion.div>
      )}
    </div>
  );
}
