'use client';

import { useUser } from '@clerk/nextjs';
import { BarChart3, Brain, FileText, Github, Mic, TrendingUp, Trophy, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { GitHubSection } from './github-section';
import { ResumeSection } from './resume-section';
import { MemoryPanel } from './memory-panel';
import { SkillGapCard } from './skill-gap-card';
import { RadarChart } from './radar-chart';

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

type ActiveTab = 'overview' | 'resume' | 'github';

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

  const firstName = user?.firstName ?? user?.username ?? 'there';

  return (
    <div className="bg-background min-h-screen">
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
      <div className="border-border bg-card relative overflow-hidden border-b px-6 py-8">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-blue-500/8 via-transparent to-violet-500/8" />
        <div className="relative mx-auto max-w-6xl">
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

        {/* AI Memory panel + Skill gap row */}
        <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <MemoryPanel compact />
          <SkillGapCard />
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
          />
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
    <div className="border-border bg-card/80 dark:backdrop-blur-sm flex items-center gap-4 rounded-xl border p-5 shadow-sm transition-shadow hover:shadow-md">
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
}: {
  stats: DashboardStats | null;
  loading: boolean;
  interviewTypes: InterviewType[];
  loadingTypes: boolean;
  publicRooms: PublicRoom[];
  loadingPublicRooms: boolean;
}) {
  if (loading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <div className="border-primary h-8 w-8 animate-spin rounded-full border-2 border-t-transparent" />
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
        {stats?.proficiency && stats.proficiency.length >= 3 ? (
          <div className="flex flex-col items-center gap-4">
            <RadarChart
              data={stats.proficiency.map((p) => ({ label: p.domain, score: Math.min(p.score, 100) }))}
              size={210}
            />
            <ul className="w-full space-y-2">
              {stats.proficiency.map((item, i) => (
                <li key={i}>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-foreground text-sm font-medium capitalize">
                      {item.domain}
                    </span>
                    <span className="text-muted-foreground text-xs">{item.score}%</span>
                  </div>
                  <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${Math.min(item.score, 100)}%`,
                        background: item.score >= 70 ? '#10b981' : item.score >= 50 ? '#f59e0b' : '#ef4444',
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : stats?.proficiency && stats.proficiency.length > 0 ? (
          <ul className="space-y-3">
            {stats.proficiency.map((item, i) => (
              <li key={i}>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-foreground text-sm font-medium capitalize">
                    {item.domain}
                  </span>
                  <span className="text-muted-foreground text-xs">{item.score}%</span>
                </div>
                <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${Math.min(item.score, 100)}%`,
                      background: item.score >= 70 ? '#10b981' : item.score >= 50 ? '#f59e0b' : '#ef4444',
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState message="Complete interviews to see your domain scores." />
        )}
      </div>

      {/* Public rooms section */}
      <div className="md:col-span-2 mt-2">
        <h2 className="text-foreground mb-4 text-xl font-bold flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          Public Rooms
        </h2>

        {loadingPublicRooms ? (
          <div className="flex h-24 items-center justify-center border-border bg-card rounded-xl border border-dashed">
            <div className="border-primary h-6 w-6 animate-spin rounded-full border-2 border-t-transparent" />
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
                <a
                  href={`/interview?room=${encodeURIComponent(room.name)}`}
                  className="bg-primary text-primary-foreground mt-3 inline-flex w-full items-center justify-center rounded-lg px-3 py-2 text-sm font-semibold hover:opacity-90"
                >
                  Join Room
                </a>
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
          <div className="flex h-32 items-center justify-center border-border bg-card rounded-xl border border-dashed">
            <div className="border-primary h-6 w-6 animate-spin rounded-full border-2 border-t-transparent" />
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

                  <a
                    href={interviewUrl}
                    className="bg-primary text-primary-foreground inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold shadow-sm transition-opacity hover:opacity-90 w-full mt-auto"
                  >
                    <Mic className="h-4 w-4" />
                    Start Interview
                  </a>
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
              <a
                href="/interview?topic=general"
                className="bg-secondary text-secondary-foreground mt-2 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold shadow-sm hover:bg-secondary/80"
              >
                Start General
              </a>
            </div>
          </div>
        ) : (
          <div className="border-primary/30 from-primary/5 to-primary/10 rounded-xl border bg-gradient-to-br p-8 shadow-sm text-center">
            <h3 className="text-foreground mb-2 text-lg font-semibold">No custom interview types found</h3>
            <p className="text-muted-foreground mb-6 text-sm">
              Your admins haven&apos;t created any custom interview types yet, but you can still do a general practice run.
            </p>
            <a
              href="/interview?topic=general"
              className="bg-primary text-primary-foreground inline-flex items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold shadow-sm transition-opacity hover:opacity-90"
            >
              <Mic className="h-4 w-4" />
              Start General Interview
            </a>
          </div>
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

