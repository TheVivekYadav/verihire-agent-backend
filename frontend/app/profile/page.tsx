'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Briefcase, CheckCircle2, Code, FileUp, GraduationCap, Loader2, Pencil, Upload, User, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Profile {
  name: string;
  email?: string;
  summary?: string;
  skills: string[];
  experience: {
    title?: string;
    role?: string;
    company: string;
    duration: string;
  }[];
  education: {
    degree: string;
    school?: string;
    institution?: string;
  }[];
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const handleResumeUpload = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    setUploadSuccess(false);
    const formData = new FormData();
    formData.append('resume', file);
    try {
      const res = await fetch('/api/resume/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setUploadSuccess(true);
      // Refresh profile to show newly imported data
      await fetchProfile();
      setTimeout(() => setUploadSuccess(false), 4000);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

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
      <div className="flex h-screen flex-col items-center justify-center gap-6 px-4">
        <div className="bg-primary/10 flex h-20 w-20 items-center justify-center rounded-full">
          <User className="text-primary h-10 w-10" />
        </div>
        <div className="text-center">
          <h1 className="text-2xl font-bold">No Profile Found</h1>
          <p className="text-muted-foreground mt-1">Build your profile manually or upload your resume to get started.</p>
        </div>
        <div className="flex flex-col items-center gap-3 sm:flex-row">
          <Link
            href="/profile/setup"
            className="bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors"
          >
            <Pencil className="h-4 w-4" /> Build Profile
          </Link>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-muted">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {uploading ? 'Processing…' : 'Upload Resume'}
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleResumeUpload(f); }}
            />
          </label>
        </div>
        {uploadError && <p className="text-sm text-red-500">{uploadError}</p>}
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-4xl p-6 py-12">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.txt"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleResumeUpload(f); e.target.value = ''; }}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="space-y-8"
      >
        {/* Upload status toasts */}
        <AnimatePresence>
          {uploadSuccess && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-300"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Resume imported successfully! Your profile has been updated.
            </motion.div>
          )}
          {uploadError && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="flex items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400"
            >
              <span>{uploadError}</span>
              <button onClick={() => setUploadError(null)}><X className="h-4 w-4" /></button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Header */}
        <div className="flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="bg-primary/10 flex h-20 w-20 shrink-0 items-center justify-center rounded-full">
              <User className="text-primary h-10 w-10" />
            </div>
            <div>
              <h1 className="text-3xl font-bold">{profile.name}</h1>
              <p className="text-muted-foreground text-sm">{profile.email ?? 'Candidate Profile'}</p>
              {profile.summary && (
                <p className="text-muted-foreground mt-1 max-w-md text-sm leading-relaxed">{profile.summary}</p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-60"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
              {uploading ? 'Importing…' : 'Import Resume'}
            </button>
            <Link
              href="/profile/setup"
              className="bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition-colors"
            >
              <Pencil className="h-4 w-4" />
              Edit Profile
            </Link>
          </div>
        </div>

        {/* Skills */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="space-y-4"
        >
          <div className="flex items-center gap-2">
            <Code className="text-primary h-5 w-5" />
            <h2 className="text-xl font-semibold">Skills</h2>
            <span className="text-muted-foreground text-sm">({(profile.skills || []).length})</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {(profile.skills || []).map((skill, i) => (
              <motion.span
                key={skill}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.12 + i * 0.02 }}
                className="bg-secondary text-secondary-foreground rounded-full px-3 py-1 text-sm font-medium"
              >
                {skill}
              </motion.span>
            ))}
            {(profile.skills || []).length === 0 && (
              <p className="text-muted-foreground text-sm">No skills added yet. Upload a resume to auto-fill.</p>
            )}
          </div>
        </motion.div>

        {/* Experience */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="space-y-4"
        >
          <div className="flex items-center gap-2">
            <Briefcase className="text-primary h-5 w-5" />
            <h2 className="text-xl font-semibold">Experience</h2>
          </div>
          <div className="grid gap-3">
            {(profile.experience || []).map((exp, i) => (
              <div key={i} className="border-input bg-card rounded-xl border p-4 shadow-sm">
                <h3 className="font-semibold">{exp.role ?? exp.title}</h3>
                <p className="text-muted-foreground text-sm">{exp.company}</p>
                <p className="text-muted-foreground/70 mt-0.5 text-xs">{exp.duration}</p>
              </div>
            ))}
            {(profile.experience || []).length === 0 && (
              <p className="text-muted-foreground text-sm">No experience added yet.</p>
            )}
          </div>
        </motion.div>

        {/* Education */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="space-y-4"
        >
          <div className="flex items-center gap-2">
            <GraduationCap className="text-primary h-5 w-5" />
            <h2 className="text-xl font-semibold">Education</h2>
          </div>
          <div className="grid gap-3">
            {(profile.education || []).map((edu, i) => (
              <div key={i} className="border-input bg-card rounded-xl border p-4 shadow-sm">
                <h3 className="font-semibold">{edu.institution ?? edu.school}</h3>
                <p className="text-muted-foreground text-sm">{edu.degree}</p>
              </div>
            ))}
            {(profile.education || []).length === 0 && (
              <p className="text-muted-foreground text-sm">No education added yet.</p>
            )}
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
