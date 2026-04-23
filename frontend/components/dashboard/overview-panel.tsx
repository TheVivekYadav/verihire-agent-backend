'use client';
import { Mic, BarChart3, BookOpen, Users, FileText } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { CircularRing } from './ui/circular-ring';

interface DashboardStats {
  totalInterviews: number;
  averageScore: number;
  bestDomain: string;
  recentInterviews: { topic: string; score: number; createdAt: string }[];
  proficiency: { domain: string; score: number }[];
}
interface InterviewType {
  id: string; name: string; description: string;
  category: 'core' | 'dev' | 'custom'; subtopics: string[]; agentConfigId?: string;
}
interface PublicRoom { name: string; numParticipants: number; creationTime: string; }

const CATEGORY_STYLE: Record<string, string> = {
  core: 'border-violet-500/30 from-violet-500/5',
  dev: 'border-blue-500/30 from-blue-500/5',
  custom: 'border-emerald-500/30 from-emerald-500/5',
};
const CATEGORY_BADGE: Record<string, string> = {
  core: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  dev: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  custom: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
};
const RING_COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ef4444'];

function scoreColor(s: number) {
  return s >= 70 ? 'text-emerald-600 bg-emerald-500/10' : s >= 50 ? 'text-amber-600 bg-amber-500/10' : 'text-red-600 bg-red-500/10';
}

export function OverviewPanel({
  stats, loading, interviewTypes, loadingTypes, publicRooms, loadingPublicRooms, onStartInterview,
}: {
  stats: DashboardStats | null; loading: boolean;
  interviewTypes: InterviewType[]; loadingTypes: boolean;
  publicRooms: PublicRoom[]; loadingPublicRooms: boolean;
  onStartInterview: (url: string, topic: string) => void;
}) {
  return (
    <div className="space-y-8">
      {/* ── Row 1: Recent interviews + Proficiency ─── */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Recent interviews */}
        <div className="border-border bg-card rounded-2xl border p-5 shadow-sm">
          <h2 className="text-foreground mb-4 flex items-center gap-2 font-semibold">
            <Mic className="h-4 w-4 text-violet-500" /> Recent Sessions
          </h2>
          {loading ? (
            <div className="space-y-2">{[0,1,2].map(i=><Skeleton key={i} className="h-12 w-full rounded-lg"/>)}</div>
          ) : stats?.recentInterviews?.length ? (
            <ul className="space-y-2">
              {stats.recentInterviews.map((iv, i) => (
                <li key={i} className="flex items-center justify-between rounded-xl bg-muted/40 px-4 py-2.5">
                  <div>
                    <p className="text-foreground text-sm font-medium capitalize">{iv.topic ?? 'General'}</p>
                    <p className="text-muted-foreground text-xs">{iv.createdAt ? new Date(iv.createdAt).toLocaleDateString() : '—'}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${scoreColor(iv.score ?? 0)}`}>{iv.score ?? 0}%</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm py-6 text-center">No sessions yet — start your first interview!</p>
          )}
        </div>

        {/* Domain proficiency — circular rings */}
        <div className="border-border bg-card rounded-2xl border p-5 shadow-sm">
          <h2 className="text-foreground mb-4 flex items-center gap-2 font-semibold">
            <BarChart3 className="h-4 w-4 text-blue-500" /> Domain Proficiency
          </h2>
          {loading ? (
            <div className="flex flex-wrap gap-4">{[0,1,2].map(i=><Skeleton key={i} className="h-20 w-20 rounded-full"/>)}</div>
          ) : stats?.proficiency?.length ? (
            <div className="flex flex-wrap gap-4 justify-center">
              {stats.proficiency.slice(0, 5).map((item, i) => (
                <CircularRing key={item.domain} value={item.score} color={RING_COLORS[i % RING_COLORS.length]} label={item.domain} size={84} />
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm py-6 text-center">Complete interviews to unlock proficiency rings.</p>
          )}
        </div>
      </div>

      {/* ── Row 2: Interview types ─── */}
      <div>
        <h2 className="text-foreground mb-4 flex items-center gap-2 text-lg font-bold">
          <Mic className="h-5 w-5 text-primary" /> Start an Interview
        </h2>
        {loadingTypes ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[0,1,2].map(i=><Skeleton key={i} className="h-36 w-full rounded-2xl"/>)}
          </div>
        ) : interviewTypes.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {interviewTypes.map((type) => {
              const url = `/interview?topic=${encodeURIComponent(type.name)}&interviewTypeId=${encodeURIComponent(type.id)}${type.agentConfigId ? `&agentConfigId=${encodeURIComponent(type.agentConfigId)}` : ''}`;
              const style = CATEGORY_STYLE[type.category] ?? CATEGORY_STYLE.custom;
              const badge = CATEGORY_BADGE[type.category] ?? CATEGORY_BADGE.custom;
              return (
                <div key={type.id} className={`relative overflow-hidden rounded-2xl border bg-gradient-to-br ${style} to-transparent p-5 transition-all hover:shadow-md hover:-translate-y-0.5 flex flex-col`}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${badge}`}>{type.category}</span>
                  </div>
                  <h3 className="text-foreground font-bold mb-1">{type.name}</h3>
                  <p className="text-muted-foreground text-xs mb-3 flex-grow line-clamp-2">{type.description}</p>
                  {type.subtopics?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-3">
                      {type.subtopics.slice(0,3).map((t,i)=>(
                        <span key={i} className="rounded-md bg-background/60 border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">{t}</span>
                      ))}
                      {type.subtopics.length>3&&<span className="text-[10px] text-muted-foreground">+{type.subtopics.length-3}</span>}
                    </div>
                  )}
                  <button onClick={()=>onStartInterview(url, type.name)} className="bg-primary text-primary-foreground w-full rounded-xl py-2 text-sm font-semibold hover:opacity-90 transition-opacity flex items-center justify-center gap-2">
                    <Mic className="h-3.5 w-3.5" /> Start Interview
                  </button>
                </div>
              );
            })}
            {/* General fallback */}
            <div className="rounded-2xl border border-dashed border-border bg-card p-5 flex flex-col items-center justify-center text-center gap-3">
              <div className="bg-muted rounded-full p-3"><Mic className="h-5 w-5 text-muted-foreground"/></div>
              <div>
                <h3 className="text-foreground font-bold text-sm">General Interview</h3>
                <p className="text-muted-foreground text-xs">Standard software engineering Qs</p>
              </div>
              <button onClick={()=>onStartInterview('/interview?topic=general','General')} className="border-border text-foreground rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-muted transition-colors">Start General</button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-primary/30 bg-primary/5 p-10 text-center">
            <p className="text-foreground font-semibold mb-2">No custom interview types yet</p>
            <p className="text-muted-foreground text-sm mb-4">Ask your admin to add types, or try the general interview.</p>
            <button onClick={()=>onStartInterview('/interview?topic=general','General')} className="bg-primary text-primary-foreground rounded-xl px-6 py-2.5 text-sm font-semibold hover:opacity-90">
              <Mic className="inline h-4 w-4 mr-2"/>Start General
            </button>
          </div>
        )}
      </div>

      {/* ── Row 3: DSA + Public Rooms ─── */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="border-border bg-card rounded-2xl border p-5 shadow-sm">
          <h2 className="text-foreground mb-2 flex items-center gap-2 font-semibold"><BookOpen className="h-4 w-4 text-violet-500"/>DSA Practice</h2>
          <p className="text-muted-foreground text-sm mb-4">Explain your approach, get AI feedback, unlock solutions after your trial window.</p>
          <a href="/dsa" className="inline-flex items-center gap-2 rounded-xl bg-violet-500 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-600 transition-colors">
            <BookOpen className="h-3.5 w-3.5"/>Browse Problems
          </a>
        </div>

        <div className="border-border bg-card rounded-2xl border p-5 shadow-sm">
          <h2 className="text-foreground mb-3 flex items-center gap-2 font-semibold"><Users className="h-4 w-4 text-primary"/>Public Rooms</h2>
          {loadingPublicRooms ? (
            <div className="space-y-2">{[0,1].map(i=><Skeleton key={i} className="h-10 w-full rounded-lg"/>)}</div>
          ) : publicRooms.length > 0 ? (
            <ul className="space-y-2">
              {publicRooms.slice(0,3).map(room=>(
                <li key={room.name} className="flex items-center justify-between rounded-xl bg-muted/40 px-3 py-2">
                  <div>
                    <p className="text-foreground text-sm font-medium truncate max-w-[140px]">{room.name}</p>
                    <p className="text-muted-foreground text-xs">{room.numParticipants} live</p>
                  </div>
                  <button onClick={()=>onStartInterview(`/interview?room=${encodeURIComponent(room.name)}`,room.name)} className="bg-primary text-primary-foreground rounded-lg px-3 py-1.5 text-xs font-semibold hover:opacity-90">Join</button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm py-4 text-center">No live rooms right now.</p>
          )}
        </div>
      </div>
    </div>
  );
}
