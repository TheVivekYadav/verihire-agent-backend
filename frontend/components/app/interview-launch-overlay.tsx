'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Mic } from 'lucide-react';

interface UserProfile {
  name?: string;
  skills?: string[];
  experience?: { role?: string; title?: string; company: string }[];
}

interface Props {
  topic: string;
  targetUrl: string;
  onCancel: () => void;
}

const PHASES = [
  'greeting',   // 0–0.8s: show user name
  'skills',     // 0.8–1.8s: show skills
  'topic',      // 1.8–3s: show topic
  'launch',     // 3s+: fade to dark and navigate
] as const;

export function InterviewLaunchOverlay({ topic, targetUrl, onCancel }: Props) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [phase, setPhase] = useState<(typeof PHASES)[number]>('greeting');

  // Fetch profile for personalization
  useEffect(() => {
    fetch('/api/profile')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setProfile(d))
      .catch(() => {});
  }, []);

  // Phase progression
  useEffect(() => {
    const t1 = setTimeout(() => setPhase('skills'), 800);
    const t2 = setTimeout(() => setPhase('topic'), 1800);
    const t3 = setTimeout(() => setPhase('launch'), 3000);
    const t4 = setTimeout(() => { window.location.href = targetUrl; }, 3600);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); clearTimeout(t4); };
  }, [targetUrl]);

  const displayName = profile?.name?.split(' ')[0] ?? null;
  const topSkills = (profile?.skills ?? []).slice(0, 5);
  const latestRole = profile?.experience?.[0];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-zinc-950 px-6"
    >
      {/* Cancel button */}
      <button
        onClick={onCancel}
        className="absolute top-5 right-5 text-zinc-500 hover:text-zinc-300 text-sm transition-colors"
      >
        Cancel
      </button>

      {/* Mic pulse */}
      <motion.div
        animate={{ scale: [1, 1.07, 1], opacity: [0.7, 1, 0.7] }}
        transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        className="mb-10 flex h-20 w-20 items-center justify-center rounded-full bg-white/5 ring-1 ring-white/10"
      >
        <Mic className="h-9 w-9 text-white" />
      </motion.div>

      <div className="text-center">
        {/* Greeting */}
        <AnimatePresence mode="wait">
          {phase === 'greeting' && (
            <motion.div
              key="greeting"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.45 }}
            >
              <p className="text-zinc-400 text-lg font-light">Getting ready for</p>
              <h1 className="mt-2 text-4xl font-bold tracking-tight text-white">
                {displayName ? `Hey, ${displayName} 👋` : 'Hey, challenger 👋'}
              </h1>
              {latestRole && (
                <p className="mt-3 text-zinc-400 text-sm">
                  {latestRole.role ?? latestRole.title} @ {latestRole.company}
                </p>
              )}
            </motion.div>
          )}

          {phase === 'skills' && (
            <motion.div
              key="skills"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.45 }}
            >
              <p className="text-zinc-400 text-lg font-light">Your strengths</p>
              {topSkills.length > 0 ? (
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {topSkills.map((skill, i) => (
                    <motion.span
                      key={skill}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: i * 0.08, duration: 0.3 }}
                      className="rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-sm font-medium text-white"
                    >
                      {skill}
                    </motion.span>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-2xl font-bold text-white">Ready to go!</p>
              )}
            </motion.div>
          )}

          {(phase === 'topic' || phase === 'launch') && (
            <motion.div
              key="topic"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.45 }}
            >
              <p className="text-zinc-400 text-lg font-light">Starting interview</p>
              <h2 className="mt-2 text-4xl font-bold tracking-tight text-white capitalize">{topic}</h2>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="mt-4 text-zinc-500 text-sm"
              >
                {phase === 'launch' ? 'Launching…' : 'Initializing your session…'}
              </motion.p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Progress bar */}
      <motion.div
        className="absolute bottom-0 left-0 h-0.5 bg-white/30"
        initial={{ width: '0%' }}
        animate={{ width: '100%' }}
        transition={{ duration: 3.6, ease: 'linear' }}
      />
    </motion.div>
  );
}
