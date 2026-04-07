'use client';

import { useEffect, useState } from 'react';
import { useUser } from '@clerk/nextjs';
import Link from 'next/link';
import { Briefcase, Code, GraduationCap, Loader2, NetworkIcon, Pencil, User } from 'lucide-react';
import { motion } from 'motion/react';
import { SkillGraph } from '@/components/profile/skill-graph';

interface Profile {
  name: string;
  skills: string[];
  experience: {
    title: string;
    company: string;
    duration: string;
  }[];
  education: {
    degree: string;
    school: string;
  }[];
}

type ProfileTab = 'overview' | 'graph';

export default function ProfilePage() {
  const { user } = useUser();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/profile');
      if (!res.ok) {
        if (res.status === 404) {
          setProfile(null);
        } else {
          throw new Error('Failed to fetch profile');
        }
      } else {
        const data = await res.json();
        setProfile(data);
      }
    } catch (err) {
      setError('An error occurred while loading your profile.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="text-primary h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (error) {
    return <div className="flex h-screen items-center justify-center text-red-500">{error}</div>;
  }

  if (!profile) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4">
        <h1 className="text-2xl font-bold">No Profile Found</h1>
        <p className="text-muted-foreground">Build your profile to get started!</p>
        <Link
          href="/profile/setup"
          className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-md px-4 py-2 text-sm font-medium transition-colors"
        >
          Build Profile
        </Link>
        <button
          onClick={fetchProfile}
          className="border-input hover:bg-accent hover:text-accent-foreground rounded-md border px-4 py-2 text-sm font-medium transition-colors"
        >
          Check Again
        </button>
      </div>
    );
  }

  const userId = user?.id ?? '';

  return (
    <div className="container mx-auto max-w-4xl p-6 py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="space-y-8"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b pb-6">
          <div className="flex items-center gap-4">
            <div className="bg-primary/10 flex h-20 w-20 items-center justify-center rounded-full">
              <User className="text-primary h-10 w-10" />
            </div>
            <div>
              <h1 className="text-3xl font-bold">{profile.name}</h1>
              <p className="text-muted-foreground">Candidate Profile</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link
              href="/profile/setup"
              className="bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-1.5 rounded-md px-4 py-2 text-sm font-medium transition-colors"
            >
              <Pencil className="h-4 w-4" />
              Edit Profile
            </Link>
            <button
              onClick={fetchProfile}
              className="border-input hover:bg-accent hover:text-accent-foreground rounded-md border px-4 py-2 text-sm font-medium transition-colors"
            >
              Refresh
            </button>
          </div>
        </div>

        {/* Tab navigation */}
        <div className="border-border bg-muted flex gap-1 rounded-xl border p-1">
          {(
            [
              { key: 'overview', label: 'Profile', icon: <User className="h-4 w-4" /> },
              { key: 'graph', label: 'Skill Graph', icon: <NetworkIcon className="h-4 w-4" /> },
            ] as { key: ProfileTab; label: string; icon: React.ReactNode }[]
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

        {activeTab === 'overview' && (
          <div className="space-y-8">
            {/* Skills */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Code className="text-primary h-5 w-5" />
                <h2 className="text-xl font-semibold">Skills</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {(profile.skills || []).map((skill, i) => (
                  <span
                    key={i}
                    className="bg-secondary text-secondary-foreground rounded-full px-3 py-1 text-sm font-medium"
                  >
                    {skill}
                  </span>
                ))}
                {(profile.skills || []).length === 0 && (
                  <p className="text-muted-foreground text-sm">No skills added yet.</p>
                )}
              </div>
            </div>

            {/* Experience */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Briefcase className="text-primary h-5 w-5" />
                <h2 className="text-xl font-semibold">Experience</h2>
              </div>
              <div className="grid gap-4">
                {(profile.experience || []).map((exp, i) => (
                  <div key={i} className="border-input bg-card rounded-lg border p-4 shadow-sm">
                    <h3 className="font-semibold">{exp.title}</h3>
                    <p className="text-muted-foreground">{exp.company}</p>
                    <p className="text-sm text-gray-500">{exp.duration}</p>
                  </div>
                ))}
                {(profile.experience || []).length === 0 && (
                  <p className="text-muted-foreground text-sm">No experience added yet.</p>
                )}
              </div>
            </div>

            {/* Education */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <GraduationCap className="text-primary h-5 w-5" />
                <h2 className="text-xl font-semibold">Education</h2>
              </div>
              <div className="grid gap-4">
                {(profile.education || []).map((edu, i) => (
                  <div key={i} className="border-input bg-card rounded-lg border p-4 shadow-sm">
                    <h3 className="font-semibold">{edu.school}</h3>
                    <p className="text-muted-foreground">{edu.degree}</p>
                  </div>
                ))}
                {(profile.education || []).length === 0 && (
                  <p className="text-muted-foreground text-sm">No education added yet.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'graph' && (
          <div className="border-border bg-card rounded-xl border p-6 shadow-sm">
            <h2 className="text-foreground mb-2 flex items-center gap-2 text-lg font-semibold">
              <NetworkIcon className="h-5 w-5 text-primary" />
              Skill Knowledge Graph
            </h2>
            <p className="text-muted-foreground mb-6 text-sm">
              Your skills and interview practice history visualised as a graph. Nodes sized by practice
              frequency; colour indicates proficiency score.
            </p>
            {userId ? (
              <SkillGraph userId={userId} />
            ) : (
              <p className="text-muted-foreground text-sm">Loading user data…</p>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
}
