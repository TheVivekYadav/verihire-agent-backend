'use client';

import { useUser } from '@clerk/nextjs';
import { BarChart3, FileText, Github, Mic, Shield, TrendingUp, Trophy, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence } from 'motion/react';
import { GitHubSection } from './github-section';
import { ResumeSection } from './resume-section';
import { InterviewLaunchOverlay } from '@/components/app/interview-launch-overlay';
import { StatCard } from './ui/stat-card';
import { OverviewPanel } from './overview-panel';
import { TrendsPanel } from './trends-panel';

// ─── Types ───────────────────────────────────────────────
interface DashboardStats {
  totalInterviews: number; averageScore: number; bestDomain: string;
  recentInterviews: { topic: string; score: number; createdAt: string }[];
  proficiency: { domain: string; score: number }[];
}
interface TrendPoint { date: string; score: number; topic: string; }
interface WeakArea { topic: string; averageScore: number; count: number; }
type ActiveTab = 'overview' | 'trends' | 'resume' | 'github';
interface InterviewType {
  id: string; name: string; description: string;
  category: 'core' | 'dev' | 'custom'; subtopics: string[]; agentConfigId?: string;
}
interface PublicRoom { name: string; numParticipants: number; creationTime: string; }
interface UserAccessInfo { isPaid: boolean; credits: number; }

const TABS: { key: ActiveTab; label: string; icon: React.ReactNode }[] = [
  { key: 'overview', label: 'Overview', icon: <BarChart3 className="h-3.5 w-3.5" /> },
  { key: 'trends', label: 'Trends', icon: <TrendingUp className="h-3.5 w-3.5" /> },
  { key: 'resume', label: 'Resume', icon: <FileText className="h-3.5 w-3.5" /> },
  { key: 'github', label: 'GitHub', icon: <Github className="h-3.5 w-3.5" /> },
];

// ─── Main Dashboard ───────────────────────────────────────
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
  const [profileScore, setProfileScore] = useState<number | null>(null);
  const [trend, setTrend] = useState<TrendPoint[]>([]);
  const [weakAreas, setWeakAreas] = useState<WeakArea[]>([]);
  const [loadingTrends, setLoadingTrends] = useState(false);
  const [launchOverlay, setLaunchOverlay] = useState<{ topic: string; url: string } | null>(null);
  const [billingToast, setBillingToast] = useState<'success' | 'cancel' | null>(null);

  const startInterview = (url: string, topic: string) => setLaunchOverlay({ topic, url });

  useEffect(() => {
    const billing = searchParams.get('billing');
    if (billing === 'success') { setBillingToast('success'); setTimeout(() => setBillingToast(null), 5000); }
    else if (billing === 'cancel') { setBillingToast('cancel'); setTimeout(() => setBillingToast(null), 5000); }
  }, [searchParams]);

  useEffect(() => {
    const json = (r: Response) => (r.ok ? r.json() : null);
    fetch('/api/dashboard').then(json).then(d => d && setStats(d)).finally(() => setLoadingStats(false));
    fetch('/api/interview-types').then(json).then(d => d && setInterviewTypes(d.interviewTypes ?? [])).finally(() => setLoadingTypes(false));
    fetch('/api/dashboard/public-rooms').then(json).then(d => d && setPublicRooms(d.rooms ?? [])).finally(() => setLoadingPublicRooms(false));
    fetch('/api/auth/me').then(json).then(d => d && setAccessInfo({ isPaid: d.isPaid === true, credits: Number(d.credits ?? 0) }));
    fetch('/api/profile/completeness').then(json).then(d => d && setProfileScore(Number(d.score ?? 0)));
  }, []);

  useEffect(() => {
    if (activeTab !== 'trends' || trend.length > 0) return;
    setLoadingTrends(true);
    fetch('/api/dashboard/trends').then(r => r.ok ? r.json() : null)
      .then(d => d && (setTrend(d.trend ?? []), setWeakAreas(d.weakAreas ?? [])))
      .catch(() => {}).finally(() => setLoadingTrends(false));
  }, [activeTab, trend.length]);

  const firstName = user?.firstName ?? user?.username ?? 'there';
  const avatarUrl = user?.imageUrl;

  return (
    <div className="bg-background min-h-screen">
      <AnimatePresence>
        {launchOverlay && (
          <InterviewLaunchOverlay topic={launchOverlay.topic} targetUrl={launchOverlay.url} onCancel={() => setLaunchOverlay(null)} />
        )}
      </AnimatePresence>

      {/* Billing toasts */}
      {billingToast && (
        <div className={`fixed top-4 right-4 z-50 rounded-xl border px-5 py-3 text-sm font-medium shadow-lg ${billingToast === 'success' ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300'}`}>
          {billingToast === 'success' ? '🎉 Payment successful! Credits added.' : 'Checkout cancelled — no charge made.'}
        </div>
      )}

      {/* ── Hero ───────────────────────────────────────────── */}
      <div className="relative overflow-hidden border-b border-border bg-card px-6 py-8">
        {/* gradient blob */}
        <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
        <div className="mx-auto max-w-6xl">
          <div className="flex items-center gap-4">
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="h-14 w-14 rounded-2xl object-cover ring-2 ring-primary/20" />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-2xl font-bold text-primary">
                {firstName[0]?.toUpperCase()}
              </div>
            )}
            <div>
              <p className="text-muted-foreground text-sm">Welcome back</p>
              <h1 className="text-foreground text-3xl font-extrabold tracking-tight">{firstName} 👋</h1>
            </div>
            <div className="ml-auto flex flex-col items-end gap-1">
              <div className="flex items-center gap-1.5 rounded-full bg-primary/10 border border-primary/20 px-3 py-1 text-xs font-semibold text-primary">
                <Zap className="h-3 w-3" /> {accessInfo.credits} credits
              </div>
              {accessInfo.isPaid && (
                <div className="flex items-center gap-1 rounded-full bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-amber-600">
                  <Shield className="h-2.5 w-2.5" /> Pro
                </div>
              )}
            </div>
          </div>

          {/* Profile nudge */}
          {profileScore !== null && profileScore < 40 && (
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-blue-300/50 bg-blue-50/50 dark:border-blue-800/50 dark:bg-blue-950/30 px-4 py-2.5 text-sm">
              <span className="text-blue-600 dark:text-blue-400">Your profile is <strong>{profileScore}%</strong> complete. A richer profile = smarter interview questions.</span>
              <a href="/profile" className="ml-auto shrink-0 rounded-lg bg-blue-500 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-600">Complete →</a>
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-6 py-8 space-y-8">
        {/* ── Stat cards ─────────────────────────────────────── */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard icon={<Mic className="h-5 w-5 text-violet-500"/>} label="Total Interviews"
            value={loadingStats ? 0 : (stats?.totalInterviews ?? 0)} accent="bg-violet-500" gradient="from-violet-500/15" />
          <StatCard icon={<TrendingUp className="h-5 w-5 text-emerald-500"/>} label="Average Score"
            value={loadingStats ? 0 : (stats?.averageScore ?? 0)} unit="%" accent="bg-emerald-500" gradient="from-emerald-500/15" />
          <StatCard icon={<Trophy className="h-5 w-5 text-amber-500"/>} label="Best Domain"
            value={loadingStats ? '—' : (stats?.bestDomain ?? 'N/A')} accent="bg-amber-500" gradient="from-amber-500/15" />
          <StatCard icon={<Zap className="h-5 w-5 text-blue-500"/>} label="Credits Left"
            value={accessInfo.credits} accent="bg-blue-500" gradient="from-blue-500/15" />
        </div>

        {/* ── Tab bar ────────────────────────────────────────── */}
        <div className="flex gap-1 rounded-2xl border border-border bg-muted p-1">
          {TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-all ${activeTab === tab.key ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {tab.icon}{tab.label}
            </button>
          ))}
        </div>

        {/* ── Tab panels ─────────────────────────────────────── */}
        {activeTab === 'overview' && (
          <OverviewPanel stats={stats} loading={loadingStats} interviewTypes={interviewTypes}
            loadingTypes={loadingTypes} publicRooms={publicRooms} loadingPublicRooms={loadingPublicRooms}
            onStartInterview={startInterview} />
        )}
        {activeTab === 'trends' && <TrendsPanel trend={trend} weakAreas={weakAreas} loading={loadingTrends} />}
        {activeTab === 'resume' && <ResumeSection />}
        {activeTab === 'github' && <GitHubSection />}
      </div>
    </div>
  );
}
