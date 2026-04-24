'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight, Bot, CheckCircle2, ChevronDown, Loader2, Sparkles,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { INTERVIEW_TEMPLATES } from '@/lib/interview-templates';
import { useUser } from '@clerk/nextjs';

const DOMAINS = INTERVIEW_TEMPLATES.map(t => ({ value: t.id, label: `${t.emoji} ${t.label}` }))
  .concat([{ value: 'custom', label: '✨ Something else (describe below)' }]);

export default function RequestAgentPage() {
  const router = useRouter();
  const { user } = useUser();

  const [step, setStep] = useState<'form' | 'submitted'>('form');
  const [submitting, setSubmitting] = useState(false);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    domain: '',
    title: '',
    description: '',
    useCase: '',
  });

  const handleDomainChange = (value: string) => {
    const template = INTERVIEW_TEMPLATES.find(t => t.id === value);
    setForm(f => ({
      ...f,
      domain: value,
      title: template ? `${template.label} Interviewer` : f.title,
    }));
  };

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
      setRequestId(data.request.id);
      setStep('submitted');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <AnimatePresence mode="wait">
        {step === 'form' ? (
          <motion.div key="form" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            {/* Header */}
            <div className="mb-8 text-center">
              <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 shadow-lg shadow-violet-500/30">
                <Bot className="h-7 w-7 text-white" />
              </div>
              <h1 className="mb-2 text-3xl font-extrabold tracking-tight">Request a Custom Agent</h1>
              <p className="text-muted-foreground text-sm">
                Don't see the interview type you need? Tell us what you want — our team will build and publish a dedicated AI interviewer for you.
              </p>
            </div>

            {/* Form */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
              <form onSubmit={handleSubmit} className="space-y-5">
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

                {/* What should it cover */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    What topics should it cover? <span className="text-red-400">*</span>
                  </label>
                  <textarea
                    value={form.description}
                    onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                    placeholder="e.g., AWS security, IAM policies, GuardDuty, incident response in cloud environments, compliance (SOC2, ISO27001)…"
                    rows={4}
                    className="w-full resize-y rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>

                {/* Use case */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    What's your use case? <span className="text-red-400">*</span>
                  </label>
                  <textarea
                    value={form.useCase}
                    onChange={e => setForm(f => ({ ...f, useCase: e.target.value }))}
                    placeholder="e.g., We're hiring a cloud security engineer and need to screen 50+ candidates on AWS security fundamentals…"
                    rows={3}
                    className="w-full resize-y rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>

                {/* Info banner */}
                <div className="flex items-start gap-3 rounded-xl border border-violet-500/20 bg-violet-500/5 px-4 py-3">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                  <p className="text-xs text-zinc-400">
                    Once approved, we automatically scrape relevant Google Scholar articles, YouTube tutorials, and index them as a knowledge base — so the AI becomes a genuine expert in your domain.
                  </p>
                </div>

                {error && (
                  <p className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 transition-all hover:scale-[1.01] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                  {submitting ? 'Submitting…' : 'Submit Request'}
                </button>
              </form>
            </div>
          </motion.div>
        ) : (
          <motion.div key="submitted" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
            <div className="mb-6 inline-flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-xl shadow-emerald-500/30">
              <CheckCircle2 className="h-10 w-10 text-white" />
            </div>
            <h2 className="mb-2 text-2xl font-extrabold">Request submitted! 🎉</h2>
            <p className="mb-8 text-sm text-muted-foreground max-w-md mx-auto">
              Your request is now pending admin review. Once approved, the build pipeline will start automatically and you'll see live progress.
            </p>
            {requestId && (
              <button
                onClick={() => router.push(`/request-agent/${requestId}`)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-7 py-3 text-sm font-semibold text-white shadow-lg transition-all hover:scale-105"
              >
                <Sparkles className="h-4 w-4" /> Track Build Progress
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
