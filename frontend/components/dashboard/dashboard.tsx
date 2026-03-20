'use client';

import { useEffect, useState } from 'react';
import { useUser } from '@clerk/nextjs';
import { BarChart3, CreditCard, FileText, Github, Mic, TrendingUp, Trophy } from 'lucide-react';
import { ResumeSection } from './resume-section';
import { GitHubSection } from './github-section';

interface DashboardStats {
  totalInterviews: number;
  averageScore: number;
  bestDomain: string;
  recentInterviews: {
    topic: string;
    score: number;
    createdAt: string;
  }[];
  proficiency: {
    domain: string;
    score: number;
  }[];
}

type ActiveTab = 'overview' | 'resume' | 'github' | 'subscription';

export function Dashboard() {
  const { user } = useUser();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');

  useEffect(() => {
    async function fetchStats() {
      try {
        const res = await fetch('/api/dashboard');
        if (res.ok) {
          const data = await res.json();
          setStats(data);
        }
      } catch {
        // Stats are optional – dashboard still works without them
      } finally {
        setLoadingStats(false);
      }
    }
    fetchStats();
  }, []);

  const firstName = user?.firstName ?? user?.username ?? 'there';

  return (
    <div className="min-h-screen bg-background">
      {/* Hero greeting */}
      <div className="border-b border-border bg-card px-6 py-8">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-muted-foreground">Welcome back,</p>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">
              {firstName} 👋
            </h1>
            <p className="mt-1 text-muted-foreground">
              Prepare smarter. Interview better. Track your progress.
            </p>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-6 py-8">
        {/* Stats row */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            icon={<Mic className="h-5 w-5 text-blue-500" />}
            label="Total Interviews"
            value={loadingStats ? '—' : String(stats?.totalInterviews ?? 0)}
            bg="bg-blue-500/10"
          />
          <StatCard
            icon={<TrendingUp className="h-5 w-5 text-emerald-500" />}
            label="Average Score"
            value={loadingStats ? '—' : `${stats?.averageScore ?? 0}%`}
            bg="bg-emerald-500/10"
          />
          <StatCard
            icon={<Trophy className="h-5 w-5 text-amber-500" />}
            label="Best Domain"
            value={loadingStats ? '—' : (stats?.bestDomain ?? 'N/A')}
            bg="bg-amber-500/10"
          />
        </div>

        {/* Tab navigation */}
        <div className="mb-6 flex gap-1 rounded-xl border border-border bg-muted p-1">
          {(
            [
              { key: 'overview', label: 'Overview', icon: <BarChart3 className="h-4 w-4" /> },
              { key: 'resume', label: 'Resume', icon: <FileText className="h-4 w-4" /> },
              { key: 'github', label: 'GitHub Interview', icon: <Github className="h-4 w-4" /> },
              { key: 'subscription', label: 'Subscription', icon: <CreditCard className="h-4 w-4" /> },
            ] as { key: ActiveTab; label: string; icon: React.ReactNode }[]
          ).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                activeTab === tab.key
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab panels */}
        {activeTab === 'overview' && <OverviewPanel stats={stats} loading={loadingStats} />}
        {activeTab === 'resume' && <ResumeSection />}
        {activeTab === 'github' && <GitHubSection />}
        {activeTab === 'subscription' && <SubscriptionPanel user={user} />}
      </div>
    </div>
  );
}

// ─── Sub-components ────────────────────────────────────────────────────────

function StatCard({
  icon,
  label,
  value,
  bg,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  bg: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className={`flex h-11 w-11 items-center justify-center rounded-lg ${bg}`}>{icon}</div>
      <div>
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold text-foreground">{value}</p>
      </div>
    </div>
  );
}

function OverviewPanel({
  stats,
  loading,
}: {
  stats: DashboardStats | null;
  loading: boolean;
}) {
  if (loading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Recent interviews */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-foreground">
          <Mic className="h-5 w-5 text-blue-500" />
          Recent Interviews
        </h2>
        {stats?.recentInterviews && stats.recentInterviews.length > 0 ? (
          <ul className="space-y-3">
            {stats.recentInterviews.map((interview, i) => (
              <li
                key={i}
                className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-foreground capitalize">
                    {interview.topic ?? 'General'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {interview.createdAt
                      ? new Date(interview.createdAt).toLocaleDateString()
                      : 'Unknown date'}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    (interview.score ?? 0) >= 70
                      ? 'bg-emerald-500/15 text-emerald-600'
                      : (interview.score ?? 0) >= 50
                      ? 'bg-amber-500/15 text-amber-600'
                      : 'bg-red-500/15 text-red-600'
                  }`}
                >
                  {interview.score ?? 0}%
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState message="No interviews yet. Start your first one!" />
        )}
      </div>

      {/* Domain proficiency */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-foreground">
          <BarChart3 className="h-5 w-5 text-purple-500" />
          Domain Proficiency
        </h2>
        {stats?.proficiency && stats.proficiency.length > 0 ? (
          <ul className="space-y-3">
            {stats.proficiency.map((item, i) => (
              <li key={i}>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground capitalize">
                    {item.domain}
                  </span>
                  <span className="text-xs text-muted-foreground">{item.score}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-700"
                    style={{ width: `${Math.min(item.score, 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState message="Complete interviews to see your domain scores." />
        )}
      </div>

      {/* Quick start card */}
      <div className="rounded-xl border border-primary/30 bg-gradient-to-br from-primary/5 to-primary/10 p-6 shadow-sm md:col-span-2">
        <h2 className="mb-2 text-lg font-semibold text-foreground">Ready to practice?</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Jump into a live AI-powered interview session and get real-time feedback.
        </p>
        <a
          href="/interview"
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
        >
          <Mic className="h-4 w-4" />
          Start Interview
        </a>
      </div>
    </div>
  );
}

function SubscriptionPanel({ user }: { user: ReturnType<typeof useUser>['user'] }) {
  const isPaid = user?.publicMetadata?.isPaid === true;
  const credits = typeof user?.publicMetadata?.credits === 'number'
    ? (user.publicMetadata.credits as number)
    : 0;
  const creditSource = user?.publicMetadata?.creditSource as 'gifted' | 'paid' | undefined;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Plan status */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-foreground">
          <CreditCard className="h-5 w-5 text-primary" />
          Current Plan
        </h2>
        <div className="flex items-center gap-3">
          <span
            className={`rounded-full px-3 py-1 text-sm font-semibold ${
              isPaid
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                : 'bg-muted text-muted-foreground'
            }`}
          >
            {isPaid ? 'Paid' : 'Free'}
          </span>
          {isPaid && (
            <span className="text-sm text-muted-foreground">Full access to all features</span>
          )}
        </div>
        {!isPaid && (
          <p className="mt-3 text-sm text-muted-foreground">
            Upgrade to a paid plan to unlock unlimited interviews and advanced features.
          </p>
        )}
      </div>

      {/* Credits */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-foreground">
          <Trophy className="h-5 w-5 text-amber-500" />
          Interview Credits
        </h2>
        <div className="flex items-baseline gap-2">
          <span className="text-4xl font-bold text-foreground">{credits}</span>
          <span className="text-sm text-muted-foreground">credits remaining</span>
        </div>
        {credits > 0 && creditSource && (
          <p className="mt-2 text-xs text-muted-foreground">
            Source:{' '}
            <span className="font-medium capitalize">
              <span aria-hidden="true">{creditSource === 'gifted' ? '🎁 ' : '💳 '}</span>
              {creditSource === 'gifted' ? 'Gifted by admin' : 'Purchased'}
            </span>
          </p>
        )}
        {credits === 0 && (
          <p className="mt-3 text-sm text-muted-foreground">
            No credits available. Upgrade your plan or contact support.
          </p>
        )}
      </div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex h-24 items-center justify-center rounded-lg bg-muted/40">
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

