'use client';

import { useUser } from '@clerk/nextjs';
import { BarChart3, BookOpen, FileText, Github, Mic, TrendingUp, Trophy, Users, AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence } from 'motion/react';
import { GitHubSection } from './github-section';
import { ResumeSection } from './resume-section';
import { Skeleton } from '@/components/ui/skeleton';
import { InterviewLaunchOverlay } from '@/components/app/interview-launch-overlay';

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

interface TrendPoint {
  date: string;
  score: number;
  topic: string;
}

interface WeakArea {
  topic: string;
  averageScore: number;
  count: number;
}

type ActiveTab = 'overview' | 'trends' | 'resume' | 'github';

interface InterviewType {
  id: string;
  name: string;
  description: string;
  category: 'core' | 'dev' | 'custom';
  subtopics: string[];
  agentConfigId?: string;
}

interface PublicRoom {
  name: string;
  numParticipants: number;
  creationTime: string;
}

interface UserAccessInfo {
  isPaid: boolean;
  credits: number;
}

const CREDIT_PACKS = [
  { id: 'small' as const, label: '10 Credits', description: 'Starter pack' },
  { id: 'medium' as const, label: '30 Credits', description: 'Most popular' },
  { id: 'large' as const, label: '100 Credits', description: 'Best value' },
];

/** Topics with average score below this threshold are listed as weak areas */
const WEAK_AREAS_THRESHOLD = 60;

export function Dashboard() {
  const { user } = useUser();
  const searchParams = useSearchParams();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [interviewTypes, setInterviewTypes] = useState<InterviewType[]>([]);
  const [loadingTypes, setLoadingTypes] = useState(true);
  const [publicRooms, setPublicRooms] = useState<PublicRoom[]>([]);
  const [loadingPublicRooms, setLoadingPublicRooms] = useState(true);
  const [accessInfo, setAccessInfo] = useState<UserAccessInfo>({ isPaid: false, credits: 0 });
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [selectedPack, setSelectedPack] = useState<'small' | 'medium' | 'large'>('small');
  const [billingToast, setBillingToast] = useState<'success' | 'cancel' | null>(null);
  const [profileScore, setProfileScore] = useState<number | null>(null);
  const [trend, setTrend] = useState<TrendPoint[]>([]);
  const [weakAreas, setWeakAreas] = useState<WeakArea[]>([]);
  const [loadingTrends, setLoadingTrends] = useState(false);
  const [launchOverlay, setLaunchOverlay] = useState<{ topic: string; url: string } | null>(null);

  const startInterview = (url: string, topic: string) => {
    setLaunchOverlay({ topic, url });
  };

  // Show a toast when Stripe redirects back with ?billing=success / ?billing=cancel
  useEffect(() => {
    const billing = searchParams.get('billing');
    if (billing === 'success') {
      setBillingToast('success');
      setTimeout(() => setBillingToast(null), 6000);
    } else if (billing === 'cancel') {
      setBillingToast('cancel');
      setTimeout(() => setBillingToast(null), 6000);
    }
  }, [searchParams]);

  const startCheckout = async (pack: 'small' | 'medium' | 'large') => {
    setCheckoutLoading(true);
    setBillingError(null);
    try {
      const res = await fetch('/api/billing/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pack }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setBillingError(data.error || 'Failed to start checkout');
        return;
      }
      window.location.href = data.url as string;
    } catch {
      setBillingError('Failed to start checkout');
    } finally {
      setCheckoutLoading(false);
    }
  };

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

    async function fetchInterviewTypes() {
      try {
        const res = await fetch('/api/interview-types');
        if (res.ok) {
          const data = await res.json();
          setInterviewTypes(data.interviewTypes || []);
        }
      } catch (err) {
        console.error('Failed to load interview types', err);
      } finally {
        setLoadingTypes(false);
      }
    }

    async function fetchPublicRooms() {
      try {
        const res = await fetch('/api/dashboard/public-rooms');
        if (res.ok) {
          const data = await res.json();
          setPublicRooms(data.rooms || []);
        }
      } catch {
        // Optional section
      } finally {
        setLoadingPublicRooms(false);
      }
    }

    async function fetchAccessInfo() {
      try {
        const res = await fetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          setAccessInfo({
            isPaid: data.isPaid === true,
            credits: Number(data.credits ?? 0),
          });
        }
      } catch {
        // Optional section
      }
    }

    async function fetchProfileScore() {
      try {
        const res = await fetch('/api/profile/completeness');
        if (res.ok) {
          const data = await res.json();
          setProfileScore(Number(data.score ?? 0));
        }
      } catch {
        // Non-critical
      }
    }

    fetchStats();
    fetchInterviewTypes();
    fetchPublicRooms();
    fetchAccessInfo();
    fetchProfileScore();
  }, []);

  // Fetch trends data when Trends tab is activated
  useEffect(() => {
    if (activeTab !== 'trends' || trend.length > 0) return;
    setLoadingTrends(true);
    fetch('/api/dashboard/trends')
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data) {
          setTrend(data.trend ?? []);
          setWeakAreas(data.weakAreas ?? []);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingTrends(false));
  }, [activeTab, trend.length]);

  const firstName = user?.firstName ?? user?.username ?? 'there';

  return (
    <div className="bg-background min-h-screen">
      {/* Interview launch overlay */}
      <AnimatePresence>
        {launchOverlay && (
          <InterviewLaunchOverlay
            topic={launchOverlay.topic}
            targetUrl={launchOverlay.url}
            onCancel={() => setLaunchOverlay(null)}
          />
        )}
      </AnimatePresence>

      {/* Billing toast */}
      {billingToast === 'success' && (
        <div className="fixed top-4 right-4 z-50 rounded-lg border border-emerald-300 bg-emerald-50 px-5 py-3 text-sm font-medium text-emerald-800 shadow-lg dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          🎉 Payment successful! Your credits have been added.
        </div>
      )}
      {billingToast === 'cancel' && (
        <div className="fixed top-4 right-4 z-50 rounded-lg border border-amber-300 bg-amber-50 px-5 py-3 text-sm font-medium text-amber-800 shadow-lg dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
          Checkout was cancelled — no charge was made.
        </div>
      )}

      {/* Hero greeting */}
      <div className="border-border bg-card border-b px-6 py-8">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col gap-1">
            <p className="text-muted-foreground text-sm font-medium">Welcome back,</p>
            <h1 className="text-foreground text-3xl font-bold tracking-tight">{firstName} 👋</h1>
            <p className="text-muted-foreground mt-1">
              Prepare smarter. Interview better. Track your progress.
            </p>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-6 py-8">
        {/* Profile completeness nudge */}
        {profileScore !== null && profileScore < 40 && (
          <div className="mb-6 rounded-xl border border-blue-300 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-950">
            <p className="text-sm font-medium text-blue-700 dark:text-blue-300">
              Your profile is {profileScore}% complete.
            </p>
            <p className="text-muted-foreground mt-1 text-sm">
              Completing your profile lets the AI ask personalized questions during interviews.{' '}
              <a href="/profile" className="underline">Complete your profile →</a>
            </p>
          </div>
        )}

        {/* Stats row */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
          <StatCard
            icon={<Trophy className="h-5 w-5 text-violet-500" />}
            label="Credits"
            value={String(accessInfo.credits ?? 0)}
            bg="bg-violet-500/10"
          />
        </div>

        {/* Credit pack selector */}
        <div className="mb-6 rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="text-foreground mb-3 text-sm font-semibold">Buy Interview Credits</p>
          <div className="flex flex-wrap gap-3">
            {CREDIT_PACKS.map((pack) => (
              <button
                key={pack.id}
                onClick={() => setSelectedPack(pack.id)}
                className={`flex flex-col items-start rounded-lg border px-4 py-3 text-left text-sm transition-all ${
                  selectedPack === pack.id
                    ? 'border-primary bg-primary/10 text-primary font-semibold'
                    : 'border-border text-muted-foreground hover:border-primary/40'
                }`}
              >
                <span className="font-medium">{pack.label}</span>
                <span className="text-xs">{pack.description}</span>
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              onClick={() => void startCheckout(selectedPack)}
              disabled={checkoutLoading}
              className="bg-primary text-primary-foreground inline-flex items-center rounded-lg px-4 py-2 text-sm font-semibold hover:opacity-90 disabled:opacity-60"
            >
              {checkoutLoading ? 'Redirecting…' : `Buy ${CREDIT_PACKS.find((p) => p.id === selectedPack)?.label}`}
            </button>
            {process.env.NEXT_PUBLIC_CREDITS_PURCHASE_URL && (
              <a
                href={process.env.NEXT_PUBLIC_CREDITS_PURCHASE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground rounded-lg border px-3 py-2 text-xs"
              >
                Use hosted billing page
              </a>
            )}
            {billingError && <span className="text-xs text-red-500">{billingError}</span>}
          </div>
        </div>

        {(accessInfo.credits ?? 0) <= 0 && (
          <div className="mb-6 rounded-xl border border-orange-300 bg-orange-50 p-4 dark:border-orange-900 dark:bg-orange-950">
            <p className="text-sm font-medium text-orange-700 dark:text-orange-300">
              You have no interview credits remaining.
            </p>
            <p className="text-muted-foreground mt-1 text-sm">
              You can still join public/admin rooms, but you cannot start your own interview session.
            </p>
          </div>
        )}

        {/* Tab navigation */}
        <div className="border-border bg-muted mb-6 flex gap-1 rounded-xl border p-1">
          {(
            [
              { key: 'overview', label: 'Overview', icon: <BarChart3 className="h-4 w-4" /> },
              { key: 'trends', label: 'Trends', icon: <TrendingUp className="h-4 w-4" /> },
              { key: 'resume', label: 'Resume', icon: <FileText className="h-4 w-4" /> },
              { key: 'github', label: 'GitHub Interview', icon: <Github className="h-4 w-4" /> },
            ] as { key: ActiveTab; label: string; icon: React.ReactNode }[]
          ).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${activeTab === tab.key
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
        {activeTab === 'overview' && (
          <OverviewPanel
            stats={stats}
            loading={loadingStats}
            interviewTypes={interviewTypes}
            loadingTypes={loadingTypes}
            publicRooms={publicRooms}
            loadingPublicRooms={loadingPublicRooms}
            onStartInterview={startInterview}
          />
        )}
        {activeTab === 'trends' && (
          <TrendsPanel trend={trend} weakAreas={weakAreas} loading={loadingTrends} />
        )}
        {activeTab === 'resume' && <ResumeSection />}
        {activeTab === 'github' && <GitHubSection />}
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
    <div className="border-border bg-card flex items-center gap-4 rounded-xl border p-5 shadow-sm">
      <div className={`flex h-11 w-11 items-center justify-center rounded-lg ${bg}`}>{icon}</div>
      <div>
        <p className="text-muted-foreground text-xs font-medium">{label}</p>
        <p className="text-foreground text-2xl font-bold">{value}</p>
      </div>
    </div>
  );
}

function OverviewPanel({
  stats,
  loading,
  interviewTypes,
  loadingTypes,
  publicRooms,
  loadingPublicRooms,
  onStartInterview,
}: {
  stats: DashboardStats | null;
  loading: boolean;
  interviewTypes: InterviewType[];
  loadingTypes: boolean;
  publicRooms: PublicRoom[];
  loadingPublicRooms: boolean;
  onStartInterview: (url: string, topic: string) => void;
}) {
  if (loading) {
    return (
      <div className="grid gap-6 md:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="border-border bg-card rounded-xl border p-6 shadow-sm space-y-4">
            <Skeleton className="h-6 w-40" />
            {Array.from({ length: 3 }).map((_, j) => (
              <div key={j} className="flex items-center justify-between rounded-lg px-4 py-3 bg-muted/50">
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-20" />
                </div>
                <Skeleton className="h-6 w-14 rounded-full" />
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Recent interviews */}
      <div className="border-border bg-card rounded-xl border p-6 shadow-sm">
        <h2 className="text-foreground mb-4 flex items-center gap-2 text-lg font-semibold">
          <Mic className="h-5 w-5 text-blue-500" />
          Recent Interviews
        </h2>
        {stats?.recentInterviews && stats.recentInterviews.length > 0 ? (
          <ul className="space-y-3">
            {stats.recentInterviews.map((interview, i) => (
              <li
                key={i}
                className="bg-muted/50 flex items-center justify-between rounded-lg px-4 py-3"
              >
                <div>
                  <p className="text-foreground text-sm font-medium capitalize">
                    {interview.topic ?? 'General'}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {interview.createdAt
                      ? new Date(interview.createdAt).toLocaleDateString()
                      : 'Unknown date'}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${(interview.score ?? 0) >= 70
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
      <div className="border-border bg-card rounded-xl border p-6 shadow-sm">
        <h2 className="text-foreground mb-4 flex items-center gap-2 text-lg font-semibold">
          <BarChart3 className="h-5 w-5 text-purple-500" />
          Domain Proficiency
        </h2>
        {stats?.proficiency && stats.proficiency.length > 0 ? (
          <ul className="space-y-3">
            {stats.proficiency.map((item, i) => (
              <li key={i}>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-foreground text-sm font-medium capitalize">
                    {item.domain}
                  </span>
                  <span className="text-muted-foreground text-xs">{item.score}%</span>
                </div>
                <div className="bg-muted h-2 overflow-hidden rounded-full">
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

      {/* DSA Practice widget */}
      <div className="md:col-span-2 mt-2">
        <div className="border-border bg-card rounded-xl border p-6 shadow-sm">
          <h2 className="text-foreground mb-3 flex items-center gap-2 text-lg font-semibold">
            <BookOpen className="h-5 w-5 text-violet-500" />
            DSA Practice
          </h2>
          <p className="text-muted-foreground mb-4 text-sm">
            Explain your approach in pseudo-code, get AI feedback, and unlock the solution after your
            trial window. Build understanding, not just muscle memory.
          </p>
          <a
            href="/dsa"
            className="inline-flex items-center gap-2 rounded-lg bg-violet-500 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-600"
          >
            <BookOpen className="h-4 w-4" />
            Browse Problems
          </a>
        </div>
      </div>

      {/* Public rooms section */}
      <div className="md:col-span-2 mt-2">
        <h2 className="text-foreground mb-4 text-xl font-bold flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          Public Rooms
        </h2>

        {loadingPublicRooms ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="border-border bg-card rounded-xl border p-4 shadow-sm space-y-3">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-9 w-full rounded-lg" />
              </div>
            ))}
          </div>
        ) : publicRooms.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {publicRooms.map((room) => (
              <div key={room.name} className="border-border bg-card rounded-xl border p-4 shadow-sm">
                <p className="text-foreground truncate font-semibold">{room.name}</p>
                <p className="text-muted-foreground mt-1 text-xs">
                  {room.numParticipants} participant{room.numParticipants !== 1 ? 's' : ''} • Created{' '}
                  {new Date(room.creationTime).toLocaleTimeString()}
                </p>
                <button
                  onClick={() => onStartInterview(`/interview?room=${encodeURIComponent(room.name)}`, room.name)}
                  className="bg-primary text-primary-foreground mt-3 inline-flex w-full items-center justify-center rounded-lg px-3 py-2 text-sm font-semibold hover:opacity-90"
                >
                  Join Room
                </button>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState message="No public rooms live right now." />
        )}
      </div>

      {/* Interview types section */}
      <div className="md:col-span-2 mt-2">
        <h2 className="text-foreground mb-4 text-xl font-bold flex items-center gap-2">
          <Mic className="h-5 w-5 text-primary" />
          Ready to practice? Select an Interview Type
        </h2>

        {loadingTypes ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="border-border bg-card rounded-xl border p-5 shadow-sm space-y-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-7 w-7 rounded-md" />
                  <Skeleton className="h-4 w-28" />
                </div>
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-9 w-full rounded-lg" />
              </div>
            ))}
          </div>
        ) : interviewTypes.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {interviewTypes.map((type) => {
              const interviewUrl = `/interview?topic=${encodeURIComponent(type.name)}&interviewTypeId=${encodeURIComponent(type.id)}${type.agentConfigId ? `&agentConfigId=${encodeURIComponent(type.agentConfigId)}` : ''}`;
              return (
                <div
                  key={type.id}
                  className="border-primary/20 from-primary/5 to-transparent rounded-xl border bg-gradient-to-br p-5 shadow-sm transition-all hover:shadow-md hover:border-primary/50 group flex flex-col h-full"
                >
                  <div className="mb-2 flex items-center gap-2">
                    <div className="bg-primary/10 rounded-md p-1.5">
                      <FileText className="h-4 w-4 text-primary" />
                    </div>
                    <h3 className="text-foreground font-semibold">{type.name}</h3>
                  </div>
                  <p className="text-muted-foreground text-sm flex-grow mb-4 line-clamp-2">
                    {type.description}
                  </p>

                  {type.subtopics && type.subtopics.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-4">
                      {type.subtopics.slice(0, 3).map((topic, i) => (
                        <span key={i} className="bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-xs">
                          {topic}
                        </span>
                      ))}
                      {type.subtopics.length > 3 && (
                        <span className="bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-xs">
                          +{type.subtopics.length - 3}
                        </span>
                      )}
                    </div>
                  )}

                  <button
                    onClick={() => onStartInterview(interviewUrl, type.name)}
                    className="bg-primary text-primary-foreground inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold shadow-sm transition-opacity hover:opacity-90 w-full mt-auto"
                  >
                    <Mic className="h-4 w-4" />
                    Start Interview
                  </button>
                </div>
              );
            })}

            {/* General fallback option just in case */}
            <div className="border-border bg-card rounded-xl border border-dashed p-5 flex flex-col items-center justify-center text-center gap-3">
              <div className="bg-muted rounded-full p-3">
                <Mic className="h-6 w-6 text-muted-foreground" />
              </div>
              <div>
                <h3 className="text-foreground font-bold">General Interview</h3>
                <p className="text-muted-foreground text-sm">Practice standard software engineering questions</p>
              </div>
              <button
                onClick={() => onStartInterview('/interview?topic=general', 'General')}
                className="bg-secondary text-secondary-foreground mt-2 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold shadow-sm hover:bg-secondary/80"
              >
                Start General
              </button>
            </div>
          </div>
        ) : (
          <div className="border-primary/30 from-primary/5 to-primary/10 rounded-xl border bg-gradient-to-br p-8 shadow-sm text-center">
            <h3 className="text-foreground mb-2 text-lg font-semibold">No custom interview types found</h3>
            <p className="text-muted-foreground mb-6 text-sm">
              Your admins haven&apos;t created any custom interview types yet, but you can still do a general practice run.
            </p>
            <button
              onClick={() => onStartInterview('/interview?topic=general', 'General')}
              className="bg-primary text-primary-foreground inline-flex items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold shadow-sm transition-opacity hover:opacity-90"
            >
              <Mic className="h-4 w-4" />
              Start General Interview
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function TrendsPanel({
  trend,
  weakAreas,
  loading,
}: {
  trend: TrendPoint[];
  weakAreas: WeakArea[];
  loading: boolean;
}) {
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="border-border bg-card rounded-xl border p-6 shadow-sm space-y-4">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-48 w-full rounded-lg" />
        </div>
        <div className="border-border bg-card rounded-xl border p-6 shadow-sm space-y-4">
          <Skeleton className="h-6 w-36" />
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-6 w-14 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const maxScore = trend.length > 0 ? Math.max(...trend.map((p) => p.score), 100) : 100;

  return (
    <div className="space-y-6">
      {/* Score trend chart */}
      <div className="border-border bg-card rounded-xl border p-6 shadow-sm">
        <h2 className="text-foreground mb-4 flex items-center gap-2 text-lg font-semibold">
          <TrendingUp className="h-5 w-5 text-blue-500" />
          Score History
        </h2>
        {trend.length === 0 ? (
          <EmptyState message="No interview data yet. Complete interviews to see your score trend." />
        ) : (
          <div className="relative">
            {/* Simple bar chart */}
            <div className="flex items-end gap-1.5 h-40">
              {trend.map((point, i) => {
                const height = Math.max((point.score / maxScore) * 100, 4);
                const color =
                  point.score >= 70
                    ? 'bg-emerald-500'
                    : point.score >= 50
                      ? 'bg-amber-500'
                      : 'bg-red-500';
                return (
                  <div key={i} className="group relative flex flex-1 flex-col items-center justify-end h-full">
                    <div
                      className={`w-full rounded-t-sm transition-all duration-700 ${color} opacity-80 group-hover:opacity-100`}
                      style={{ height: `${height}%` }}
                    />
                    {/* Tooltip */}
                    <div className="pointer-events-none absolute bottom-full mb-1.5 hidden group-hover:flex flex-col items-center z-10">
                      <div className="rounded bg-foreground px-2 py-1 text-center text-xs text-background shadow-lg whitespace-nowrap">
                        <p className="font-semibold">{point.score}%</p>
                        <p className="capitalize">{point.topic}</p>
                        <p className="opacity-75">{new Date(point.date).toLocaleDateString()}</p>
                      </div>
                      <div className="h-1.5 w-1.5 rotate-45 bg-foreground" />
                    </div>
                  </div>
                );
              })}
            </div>
            {/* X-axis labels (first, middle, last) */}
            <div className="mt-1 flex justify-between text-xs text-muted-foreground">
              <span>{trend[0] ? new Date(trend[0].date).toLocaleDateString() : ''}</span>
              <span>{trend[Math.floor(trend.length / 2)] ? new Date(trend[Math.floor(trend.length / 2)].date).toLocaleDateString() : ''}</span>
              <span>{trend[trend.length - 1] ? new Date(trend[trend.length - 1].date).toLocaleDateString() : ''}</span>
            </div>
          </div>
        )}
      </div>

      {/* Weak areas */}
      <div className="border-border bg-card rounded-xl border p-6 shadow-sm">
        <h2 className="text-foreground mb-4 flex items-center gap-2 text-lg font-semibold">
          <AlertTriangle className="h-5 w-5 text-amber-500" />
          Weak Areas
          <span className="text-xs text-muted-foreground font-normal">(avg score &lt; 60)</span>
        </h2>
        {weakAreas.length === 0 ? (
          <EmptyState message="No weak areas found. Great work — or complete more interviews for insights!" />
        ) : (
          <ul className="space-y-3">
            {weakAreas.map((area, i) => (
              <li key={i}>
                <div className="mb-1 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-foreground text-sm font-medium capitalize">{area.topic}</span>
                    <span className="text-muted-foreground text-xs">({area.count} session{area.count !== 1 ? 's' : ''})</span>
                  </div>
                  <span className="text-xs font-semibold text-amber-600">{area.averageScore}%</span>
                </div>
                <div className="bg-muted h-1.5 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-500/70 transition-all duration-700"
                    style={{ width: `${Math.min(area.averageScore, 100)}%` }}
                  />
                </div>
                <div className="mt-1.5">
                  <a
                    href={`/history?topic=${encodeURIComponent(area.topic)}`}
                    className="text-xs text-primary hover:underline"
                  >
                    Review {area.topic} sessions →
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="bg-muted/40 flex h-24 items-center justify-center rounded-lg">
      <p className="text-muted-foreground text-sm">{message}</p>
    </div>
  );
}

