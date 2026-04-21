'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BarChart3, BookOpen, Bot, Code2, Database, FolderOpen, Mic, Users, Video } from 'lucide-react';

interface AdminStats {
  totalUsers: number;
  totalInterviews: number;
  totalInterviewTypes: number;
  totalKnowledgeBaseEntries: number;
  recentInterviews: {
    userId: string;
    topicName: string;
    score: number;
    endedAt: string;
  }[];
}

export default function AdminPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/stats')
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else setStats(data);
      })
      .catch(() => setError('Failed to load stats'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="mb-8">
        <h1 className="text-foreground text-3xl font-bold">Admin Dashboard</h1>
        <p className="text-muted-foreground mt-1">
          Manage interview types, knowledge base, and users from one place.
        </p>
      </div>

      {/* Stats */}
      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard
          icon={<Users className="h-5 w-5 text-blue-500" />}
          label="Total Users"
          value={loading ? '…' : String(stats?.totalUsers ?? 0)}
          bg="bg-blue-500/10"
        />
        <StatCard
          icon={<Mic className="h-5 w-5 text-emerald-500" />}
          label="Interviews"
          value={loading ? '…' : String(stats?.totalInterviews ?? 0)}
          bg="bg-emerald-500/10"
        />
        <StatCard
          icon={<FolderOpen className="h-5 w-5 text-violet-500" />}
          label="Interview Types"
          value={loading ? '…' : String(stats?.totalInterviewTypes ?? 0)}
          bg="bg-violet-500/10"
        />
        <StatCard
          icon={<BookOpen className="h-5 w-5 text-amber-500" />}
          label="KB Entries"
          value={loading ? '…' : String(stats?.totalKnowledgeBaseEntries ?? 0)}
          bg="bg-amber-500/10"
        />
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Quick links */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <QuickLink
          href="/admin/interview-types"
          icon={<FolderOpen className="h-6 w-6 text-violet-500" />}
          title="Interview Types"
          description="Create and manage custom interview categories with their own knowledge bases."
        />
        <QuickLink
          href="/admin/knowledge-base"
          icon={<BookOpen className="h-6 w-6 text-amber-500" />}
          title="Knowledge Base"
          description="Upload YouTube transcripts, book excerpts, and GitHub project content for agent context."
        />
        <QuickLink
          href="/admin/agents"
          icon={<Bot className="h-6 w-6 text-teal-500" />}
          title="Voice Agents"
          description="Create and manage voice agent configurations with custom behavior and model settings."
        />
        <QuickLink
          href="/admin/users"
          icon={<Users className="h-6 w-6 text-blue-500" />}
          title="Users"
          description="View all users and manage their roles and subscription status."
        />
        <QuickLink
          href="/admin/interviews"
          icon={<Mic className="h-6 w-6 text-emerald-500" />}
          title="Interview Visibility"
          description="Choose which interview sessions are publicly visible on the platform."
        />
        <QuickLink
          href="/admin/activity"
          icon={<BarChart3 className="h-6 w-6 text-rose-500" />}
          title="Activity Logs"
          description="Track every user action on the platform, including errors and failures."
        />
        <QuickLink
          href="/admin/database"
          icon={<Database className="h-6 w-6 text-sky-500" />}
          title="Database Overview"
          description="Inspect MongoDB collections, Neo4j nodes, and vector DB status in real time."
        />
        <QuickLink
          href="/admin/rooms"
          icon={<Video className="h-6 w-6 text-indigo-500" />}
          title="Active Rooms"
          description="View live interview rooms and generate invite tokens for observers or agents."
        />
        <QuickLink
          href="/admin/dsa/problems"
          icon={<Code2 className="h-6 w-6 text-violet-500" />}
          title="DSA Practice"
          description="Manage DSA problems, view user attempts, and configure the trial window and hint limits."
        />
      </div>

      {/* Recent activity */}
      {!loading && (stats?.recentInterviews?.length ?? 0) > 0 && (
        <div className="border-border bg-card rounded-xl border p-6">
          <h2 className="text-foreground mb-4 flex items-center gap-2 text-lg font-semibold">
            <BarChart3 className="text-muted-foreground h-5 w-5" />
            Recent Interviews
          </h2>
          <div className="divide-border divide-y">
            {stats!.recentInterviews.map((item, i) => (
              <div key={i} className="flex items-center justify-between py-3">
                <div>
                  <p className="text-foreground text-sm font-medium">{item.topicName}</p>
                  <p className="text-muted-foreground text-xs">User: {item.userId}</p>
                </div>
                <div className="text-right">
                  <span
                    className={`text-sm font-semibold ${
                      item.score >= 70
                        ? 'text-emerald-500'
                        : item.score >= 50
                          ? 'text-amber-500'
                          : 'text-red-500'
                    }`}
                  >
                    {item.score}%
                  </span>
                  <p className="text-muted-foreground text-xs">
                    {new Date(item.endedAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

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
    <div className="border-border bg-card rounded-xl border p-5">
      <div className={`mb-3 inline-flex rounded-lg p-2 ${bg}`}>{icon}</div>
      <p className="text-foreground text-2xl font-bold">{value}</p>
      <p className="text-muted-foreground mt-1 text-sm">{label}</p>
    </div>
  );
}

function QuickLink({
  href,
  icon,
  title,
  description,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="group border-border bg-card hover:border-primary/50 hover:bg-accent flex flex-col gap-3 rounded-xl border p-6 transition-colors"
    >
      <div>{icon}</div>
      <div>
        <p className="text-foreground group-hover:text-primary font-semibold">{title}</p>
        <p className="text-muted-foreground mt-1 text-sm">{description}</p>
      </div>
    </Link>
  );
}
