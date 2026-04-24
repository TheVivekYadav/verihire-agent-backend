'use client';

import { motion, useInView } from 'motion/react';
import {
  ArrowRight, BookOpen, Brain, CheckCircle2, Code2, Cpu, Github, Globe,
  Mic, Sparkles, Star, Terminal, Users, Users2, Zap, ChevronRight,
  BarChart3, Shield, Clock, Crown, Hand, Bot,
} from 'lucide-react';

import Link from 'next/link';
import { useRef } from 'react';

// ─── Reusable Animated Wrapper ────────────────────────────────────────────────
function FadeIn({
  children, delay = 0, className = '', direction = 'up',
}: {
  children: React.ReactNode; delay?: number; className?: string; direction?: 'up' | 'left' | 'right' | 'none';
}) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-60px' });
  const offsets = { up: { y: 28, x: 0 }, left: { y: 0, x: -28 }, right: { y: 0, x: 28 }, none: { y: 0, x: 0 } };
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, ...offsets[direction] }}
      animate={isInView ? { opacity: 1, x: 0, y: 0 } : {}}
      transition={{ duration: 0.6, delay, ease: [0.21, 0.47, 0.32, 0.98] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// ─── Animated gradient text ────────────────────────────────────────────────────
function GradientText({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 bg-clip-text text-transparent ${className}`}>
      {children}
    </span>
  );
}

// ─── Code snippet mock for project interview section ──────────────────────────
const CODE_SNIPPET = `// auth.service.ts — analyzed by VeriHire
async function validateToken(
  token: string
): Promise<User | null> {
  const decoded = jwt.verify(token, SECRET);
  return await db.users.findById(decoded.id);
}

// AI asks: "What happens if jwt.verify throws?
// Walk me through your error handling strategy."`;

function CodePreview() {
  return (
    <div className="relative overflow-hidden rounded-xl border border-zinc-700/50 bg-zinc-900/80 backdrop-blur-sm shadow-2xl">
      {/* Title bar */}
      <div className="flex items-center gap-2 border-b border-zinc-700/50 px-4 py-3">
        <div className="h-3 w-3 rounded-full bg-red-500/70" />
        <div className="h-3 w-3 rounded-full bg-amber-500/70" />
        <div className="h-3 w-3 rounded-full bg-green-500/70" />
        <span className="ml-2 font-mono text-xs text-zinc-400">auth.service.ts</span>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-6 text-zinc-300">
        {CODE_SNIPPET.split('\n').map((line, i) => (
          <div key={i} className={line.includes('AI asks') ? 'rounded bg-emerald-500/15 px-2 -mx-2 text-emerald-300' : ''}>
            {line}
          </div>
        ))}
      </pre>
      {/* Live indicator */}
      <div className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-emerald-600/20 border border-emerald-500/30 px-2.5 py-1 text-xs text-emerald-400">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        AI is analyzing your code
      </div>
    </div>
  );
}

// ─── Startup progress mock ────────────────────────────────────────────────────
function StartupPreview() {
  const steps = [
    { icon: <BookOpen className="h-3 w-3" />, label: 'Knowledge base ready (400+ chars)', done: true },
    { icon: <Zap className="h-3 w-3" />, label: 'Session context loaded', done: true },
    { icon: <Users className="h-3 w-3" />, label: 'Profile loaded', done: true },
    { icon: <CheckCircle2 className="h-3 w-3 text-emerald-400" />, label: 'Ready — interview starting', done: true, final: true },
  ];
  return (
    <div className="rounded-xl border border-zinc-700/50 bg-zinc-900/80 p-4 backdrop-blur-sm">
      <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
        <Zap className="h-3 w-3" /> Preparing Session
      </p>
      <div className="space-y-2">
        {steps.map((s, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 + i * 0.25 }}
            className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium ${s.final ? 'bg-emerald-500/10 text-emerald-400' : 'bg-zinc-800/60 text-zinc-400'
              }`}
          >
            {s.icon}
            {s.label}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

// ─── Features ─────────────────────────────────────────────────────────────────
const FEATURES = [
  {
    icon: <Mic className="h-6 w-6" />,
    title: 'Voice AI Interviews',
    desc: 'Real-time voice-to-voice conversations with an AI interviewer that adapts to every answer. No scripts, no repetition.',
    color: 'emerald',
  },
  {
    icon: <Code2 className="h-6 w-6" />,
    title: 'Live Coding Challenges',
    desc: 'DSA challenges in a real editor. The AI watches, hints, and asks follow-up questions based on the approach taken.',
    color: 'indigo',
  },
  {
    icon: <Github className="h-6 w-6" />,
    title: 'Project-Based Interviews',
    desc: 'Submit a GitHub repo. The AI analyzes every function and architecture decision — then interviews you on YOUR code.',
    color: 'cyan',
  },
  {
    icon: <Brain className="h-6 w-6" />,
    title: 'Adaptive Knowledge Base',
    desc: 'Admins upload docs, transcripts, and books. The AI searches them in real time so every answer is grounded in facts.',
    color: 'emerald',
  },
];

const COLOR_MAP: Record<string, string> = {
  violet: 'border-emerald-500/20 bg-emerald-500/5 text-emerald-400 group-hover:bg-emerald-500/10',
  indigo: 'border-indigo-500/20 bg-indigo-500/5 text-indigo-400 group-hover:bg-indigo-500/10',
  cyan: 'border-cyan-500/20 bg-cyan-500/5 text-cyan-400 group-hover:bg-cyan-500/10',
  emerald: 'border-emerald-500/20 bg-emerald-500/5 text-emerald-400 group-hover:bg-emerald-500/10',
};

const STEPS = [
  { n: '01', title: 'Set up your interview type', desc: 'Choose from 50+ built-in categories or create a custom one. Assign an AI agent and upload your knowledge base.' },
  { n: '02', title: 'Candidate joins with a link', desc: 'No download. No setup. The candidate opens a browser tab and the AI is already waiting with their profile loaded.' },
  { n: '03', title: 'Review AI-generated insights', desc: 'After the session: transcript, scores, per-question ratings, and suggested follow-up topics — all in history.' },
];

const STATS = [
  { value: '5+', label: 'Interviews conducted', icon: <BarChart3 className="h-5 w-5" /> },
  { value: '94%', label: 'Candidate satisfaction', icon: <Star className="h-5 w-5" /> },
  { value: '3×', label: 'Faster than manual screening', icon: <Clock className="h-5 w-5" /> },
  { value: '99.9%', label: 'Uptime SLA', icon: <Shield className="h-5 w-5" /> },
];

// ─── Main Landing Page ────────────────────────────────────────────────────────
export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#09090b] text-white overflow-x-hidden">
      {/* Background mesh */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 h-[600px] w-[600px] rounded-full bg-emerald-600/10 blur-[120px]" />
        <div className="absolute top-1/3 -right-40 h-[400px] w-[400px] rounded-full bg-emerald-600/6 blur-[100px]" />
        <div className="absolute bottom-1/4 -left-40 h-[400px] w-[400px] rounded-full bg-cyan-600/6 blur-[100px]" />
        {/* Grid */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.1) 1px, transparent 1px)', backgroundSize: '60px 60px' }}
        />
      </div>

      {/* ── Navigation ──────────────────────────────────────────────────── */}
      <nav className="relative z-50 flex items-center justify-between px-6 py-5 md:px-12">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 shadow-lg shadow-emerald-500/25">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <span className="text-lg font-bold tracking-tight">VeriHire</span>
        </div>
        <div className="hidden items-center gap-8 text-sm text-zinc-400 md:flex">
          <a href="#features" className="hover:text-white transition-colors">Features</a>
          <a href="#how-it-works" className="hover:text-white transition-colors">How it works</a>
          <a href="#panel-rooms" className="hover:text-white transition-colors">Panel Rooms</a>
          <a href="#dsa" className="hover:text-white transition-colors">DSA</a>
          <a href="#digital-logic" className="hover:text-white transition-colors">Digital Logic</a>
          <a href="#request-agent" className="hover:text-emerald-400 transition-colors font-medium">Request Agent</a>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/sign-in" className="text-sm text-zinc-400 hover:text-white transition-colors px-3 py-1.5">
            Sign in
          </Link>
          <Link
            href="/sign-up"
            className="rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all hover:scale-105"
          >
            Get started free
          </Link>
        </div>
      </nav>

      {/* ── Hero ────────────────────────────────────────────────────────── */}
      <section className="relative mx-auto max-w-7xl px-6 pt-16 pb-24 text-center md:px-12 md:pt-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
        >
          {/* Badge */}
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/5 px-4 py-1.5 text-xs font-medium text-emerald-400">
            <Sparkles className="h-3 w-3" />
            Powered by LiveKit + OpenAI — Real-time, zero latency
          </div>

          {/* Headline */}
          <h1 className="mb-6 text-5xl font-extrabold leading-[1.1] tracking-tight md:text-7xl">
            Interviews that feel{' '}
            <GradientText>human.</GradientText>
            <br />
            Powered by AI.
          </h1>

          <p className="mx-auto mb-10 max-w-2xl text-lg text-zinc-400 leading-relaxed">
            VeriHire conducts voice-to-voice technical interviews, analyzes your GitHub projects,
            runs live coding challenges, and delivers detailed insights — all without a human interviewer.
          </p>

          {/* CTAs */}
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/sign-up"
              className="group flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-7 py-3.5 text-base font-semibold text-white shadow-xl shadow-emerald-500/30 hover:shadow-emerald-500/50 transition-all hover:scale-105"
            >
              Start free trial
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/sign-in"
              className="flex items-center gap-2 rounded-xl border border-zinc-700 px-7 py-3.5 text-base font-semibold text-zinc-300 hover:border-zinc-500 hover:text-white transition-all"
            >
              <Mic className="h-4 w-4" /> See a demo
            </Link>
          </div>
        </motion.div>

        {/* Hero preview cards */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="mt-16 grid gap-4 md:grid-cols-2 max-w-4xl mx-auto"
        >
          <div>
            <StartupPreview />
          </div>
          <div>
            <CodePreview />
          </div>
        </motion.div>
      </section>

      {/* ── Stats bar ───────────────────────────────────────────────────── */}
      <section className="border-y border-zinc-800/60 bg-zinc-900/30 py-10 backdrop-blur-sm">
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-8 px-6 md:grid-cols-4 md:px-12">
          {STATS.map((s, i) => (
            <FadeIn key={i} delay={i * 0.1} className="text-center">
              <div className="mb-1 flex justify-center text-emerald-400">{s.icon}</div>
              <p className="text-3xl font-extrabold tracking-tight text-white">{s.value}</p>
              <p className="mt-0.5 text-sm text-zinc-500">{s.label}</p>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* ── Features ────────────────────────────────────────────────────── */}
      <section id="features" className="mx-auto max-w-7xl px-6 py-24 md:px-12">
        <FadeIn className="mb-14 text-center">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-emerald-400">What VeriHire does</p>
          <h2 className="text-4xl font-extrabold tracking-tight md:text-5xl">
            Every type of technical interview,{' '}
            <GradientText>in one platform</GradientText>
          </h2>
        </FadeIn>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <FadeIn key={i} delay={i * 0.08} direction="up">
              <div className="group h-full rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 transition-all hover:border-zinc-700 hover:bg-zinc-900">
                <div className={`mb-4 inline-flex rounded-xl border p-3 transition-colors ${COLOR_MAP[f.color]}`}>
                  {f.icon}
                </div>
                <h3 className="mb-2 font-bold text-white">{f.title}</h3>
                <p className="text-sm leading-relaxed text-zinc-400">{f.desc}</p>
              </div>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* ── How it works ────────────────────────────────────────────────── */}
      <section id="how-it-works" className="border-t border-zinc-800/50 bg-zinc-900/20 py-24">
        <div className="mx-auto max-w-5xl px-6 md:px-12">
          <FadeIn className="mb-14 text-center">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-emerald-400">Simple setup</p>
            <h2 className="text-4xl font-extrabold tracking-tight md:text-5xl">
              From setup to insight in{' '}
              <GradientText>minutes</GradientText>
            </h2>
          </FadeIn>
          <div className="relative space-y-6">
            {/* Connecting line */}
            <div className="absolute left-8 top-12 bottom-12 w-px bg-gradient-to-b from-emerald-500/40 via-teal-500/40 to-transparent hidden md:block" />
            {STEPS.map((s, i) => (
              <FadeIn key={i} delay={i * 0.15} direction="left">
                <div className="flex gap-6 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 hover:border-zinc-700 transition-colors">
                  <div className="shrink-0 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600/20 to-teal-600/20 border border-emerald-500/20 font-mono text-sm font-bold text-emerald-400">
                    {s.n}
                  </div>
                  <div>
                    <h3 className="mb-1 font-bold text-white">{s.title}</h3>
                    <p className="text-sm leading-relaxed text-zinc-400">{s.desc}</p>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ── Project Interview ────────────────────────────────────────────── */}
      <section id="project-interview" className="mx-auto max-w-7xl px-6 py-24 md:px-12">
        <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
          <FadeIn direction="left">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-cyan-400">
              <Github className="inline h-3.5 w-3.5 mr-1" /> Project-based interviews
            </p>
            <h2 className="mb-5 text-4xl font-extrabold tracking-tight md:text-5xl leading-[1.1]">
              The AI interviews you on{' '}
              <GradientText>your own code</GradientText>
            </h2>
            <p className="mb-6 text-zinc-400 leading-relaxed">
              Connect a GitHub repository and VeriHire's AST analysis engine maps every function, class,
              and import. The AI then uses this as its knowledge base — asking about specific design decisions
              in your actual codebase, not generic questions.
            </p>
            <ul className="space-y-3 text-sm">
              {[
                'Automatic function signature extraction across JS, TS, and Python',
                'AI-generated architecture summary and complexity metrics',
                'During interview: code snippets shown in a live side panel',
                'Suggested interview topics based on what\'s in the repo',
              ].map((item, i) => (
                <li key={i} className="flex items-start gap-2.5 text-zinc-300">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-500" />
                  {item}
                </li>
              ))}
            </ul>
            <Link
              href="/sign-up"
              className="mt-8 inline-flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/5 px-5 py-2.5 text-sm font-semibold text-cyan-400 hover:bg-cyan-500/10 transition-colors"
            >
              Try project interview <ChevronRight className="h-4 w-4" />
            </Link>
          </FadeIn>
          <FadeIn direction="right" delay={0.1}>
            <CodePreview />
          </FadeIn>
        </div>
      </section>

      {/* ── Panel Rooms ────────────────────────────────────────────────── */}
      <section id="panel-rooms" className="border-t border-zinc-800/50 bg-zinc-900/20 py-24">
        <div className="mx-auto max-w-7xl px-6 md:px-12">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">

            {/* Left: text */}
            <FadeIn direction="left">
              <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-emerald-400">
                <Users2 className="inline h-3.5 w-3.5 mr-1" /> Panel Interview Rooms
              </p>
              <h2 className="mb-5 text-4xl font-extrabold tracking-tight md:text-5xl leading-[1.1]">
                Human + AI panels,{' '}
                <GradientText>in one room</GradientText>
              </h2>
              <p className="mb-6 text-zinc-400 leading-relaxed">
                Create a shared interview room and invite your HR lead, a tech lead, and up to
                two AI co-interviewers. All seven participants join the same LiveKit session.
                AI agents listen to human questions, build on them, and never repeat — all
                coordinated through a shared session log.
              </p>
              <ul className="space-y-3 text-sm mb-8">
                {[
                  'Up to 4 human panelists + 2 AI agents + 1 candidate',
                  'Candidate joins via a shareable link — no account needed',
                  'AI takes the floor naturally after 5 seconds of silence',
                  'Full panel Q&A log saved per candidate with attribution',
                  'Admin floor controls: grant, revoke, hand-raise queue',
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-zinc-300">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    {item}
                  </li>
                ))}
              </ul>
              <Link
                href="/sign-up"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-5 py-2.5 text-sm font-semibold text-emerald-400 hover:bg-emerald-500/10 transition-colors"
              >
                Create a panel room <ChevronRight className="h-4 w-4" />
              </Link>
            </FadeIn>

            {/* Right: Panel HUD mock */}
            <FadeIn direction="right" delay={0.1}>
              <div className="relative overflow-hidden rounded-2xl border border-zinc-700/50 bg-zinc-900/80 backdrop-blur-sm shadow-2xl p-5">
                {/* Header */}
                <div className="mb-4 flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    <Users2 className="h-3.5 w-3.5" /> Panel · 5 members
                  </span>
                  <span className="rounded-full bg-emerald-500/15 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                    LIVE
                  </span>
                </div>

                {/* Roster */}
                <div className="space-y-2">
                  {[
                    { name: 'Alice', role: 'HR Lead', icon: 'A', color: 'bg-blue-500/15 text-blue-300', badge: 'text-blue-400 border-blue-500/20 bg-blue-500/10', floor: true },
                    { name: 'Bob', role: 'Tech Lead', icon: 'B', color: 'bg-emerald-500/15 text-emerald-300', badge: 'text-emerald-400 border-emerald-500/20 bg-emerald-500/10', hand: true },
                    { name: 'AI Interviewer 1', role: 'AI', icon: null, color: 'bg-teal-500/15 text-teal-300', badge: 'text-teal-400 border-teal-500/20 bg-teal-500/10', waiting: true },
                    { name: 'AI Interviewer 2', role: 'AI', icon: null, color: 'bg-teal-500/15 text-teal-300', badge: 'text-teal-400 border-teal-500/20 bg-teal-500/10' },
                    { name: 'Vivek (Candidate)', role: 'Candidate', icon: 'V', color: 'bg-zinc-700/50 text-zinc-300', badge: 'text-zinc-400 border-zinc-600/20 bg-zinc-700/20' },
                  ].map((p, i) => (
                    <div
                      key={i}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2 ${
                        p.floor ? 'bg-teal-500/10 border border-teal-500/25' : 'bg-zinc-800/40 border border-transparent'
                      }`}
                    >
                      <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${p.color}`}>
                        {p.icon ? p.icon : <Bot className="h-3.5 w-3.5" />}
                      </div>
                      <div className="flex flex-1 items-center justify-between min-w-0">
                        <div>
                          <span className="text-xs font-semibold text-white">{p.name}</span>
                          <div className="mt-0.5">
                            <span className={`rounded border px-1 py-0.5 text-[9px] font-bold ${p.badge}`}>
                              {p.role}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {p.floor && <Crown className="h-3.5 w-3.5 text-amber-400" />}
                          {p.hand && <Hand className="h-3.5 w-3.5 text-blue-400 animate-bounce" />}
                          {p.waiting && <span className="text-[9px] text-zinc-500">waiting…</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Floor controls */}
                <div className="mt-4 flex gap-2">
                  <button className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800/60 px-3 py-2 text-xs font-semibold text-zinc-400">
                    <Hand className="h-3.5 w-3.5" /> Raise Hand
                  </button>
                  <button className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-teal-500/25 bg-teal-500/10 px-3 py-2 text-xs font-semibold text-teal-300">
                    <Crown className="h-3.5 w-3.5 text-amber-400" /> Pass Floor
                  </button>
                </div>

                {/* Invite badge */}
                <div className="mt-4 rounded-xl border border-zinc-700/50 bg-zinc-800/40 px-3 py-2 flex items-center gap-2">
                  <span className="text-[10px] font-mono text-zinc-500 flex-1 truncate">verihire.app/join/tech-panel-2024</span>
                  <span className="rounded bg-zinc-700 px-1.5 py-0.5 text-[9px] font-bold text-zinc-300">Copy</span>
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </section>


      {/* ── DSA Practice ─────────────────────────────────────────────────── */}
      <section id="dsa" className="mx-auto max-w-7xl px-6 py-24 md:px-12">
        <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
          {/* Left: code editor mock */}
          <FadeIn direction="left" delay={0.1}>
            <div className="relative overflow-hidden rounded-2xl border border-zinc-700/50 bg-zinc-900/80 backdrop-blur-sm shadow-2xl">
              <div className="flex items-center gap-2 border-b border-zinc-700/50 px-4 py-3">
                <div className="h-3 w-3 rounded-full bg-red-500/70" />
                <div className="h-3 w-3 rounded-full bg-amber-500/70" />
                <div className="h-3 w-3 rounded-full bg-green-500/70" />
                <span className="ml-2 font-mono text-xs text-zinc-400">two-sum.py</span>
                <span className="ml-auto rounded-full bg-amber-500/15 border border-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-400">Medium</span>
              </div>
              <pre className="overflow-x-auto p-4 font-mono text-xs leading-6 text-zinc-300">{`def twoSum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        diff = target - n
        if diff in seen:
            return [seen[diff], i]
        seen[n] = i`}</pre>
              <div className="border-t border-zinc-700/50 bg-zinc-800/60 px-4 py-3">
                <p className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                  <Zap className="h-3 w-3" /> AI Interviewer
                </p>
                <p className="font-mono text-xs text-zinc-300">
                  "What's the time complexity? Could you solve this with O(1) space instead?"
                </p>
              </div>
              <div className="flex border-t border-zinc-700/50">
                <div className="flex-1 px-4 py-2.5 text-center">
                  <p className="text-xs font-bold text-white">47 / 50</p>
                  <p className="text-[10px] text-zinc-500">Tests passed</p>
                </div>
                <div className="flex-1 border-x border-zinc-700/50 px-4 py-2.5 text-center">
                  <p className="text-xs font-bold text-white">O(n)</p>
                  <p className="text-[10px] text-zinc-500">Time complexity</p>
                </div>
                <div className="flex-1 px-4 py-2.5 text-center">
                  <p className="text-xs font-bold text-emerald-400">3 hints left</p>
                  <p className="text-[10px] text-zinc-500">Today's quota</p>
                </div>
              </div>
            </div>
          </FadeIn>

          {/* Right: text */}
          <FadeIn direction="right">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-emerald-400">
              <Code2 className="inline h-3.5 w-3.5 mr-1" /> DSA Practice
              <span className="ml-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[9px]">BETA</span>
            </p>
            <h2 className="mb-5 text-4xl font-extrabold tracking-tight md:text-5xl leading-[1.1]">
              Code. Get challenged.{' '}
              <GradientText>Level up.</GradientText>
            </h2>
            <p className="mb-6 text-zinc-400 leading-relaxed">
              Solve real DSA problems in a live code editor. An AI interviewer watches your
              approach in real time — asking about time complexity, edge cases, and trade-offs
              as you type. It's not just about correctness; it's about how you think.
            </p>
            <ul className="space-y-3 text-sm mb-8">
              {[
                '50+ curated problems across arrays, trees, graphs, and DP',
                'AI asks follow-up questions based on your specific code',
                'Hint system with daily limits to encourage independent thinking',
                'Automatic complexity analysis and test case runner',
                'Timed trial mode — mirrors real interview pressure',
              ].map((item, i) => (
                <li key={i} className="flex items-start gap-2.5 text-zinc-300">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  {item}
                </li>
              ))}
            </ul>
            <Link
              href="/sign-up"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-5 py-2.5 text-sm font-semibold text-emerald-400 hover:bg-emerald-500/10 transition-colors"
            >
              Try a DSA problem <ChevronRight className="h-4 w-4" />
            </Link>
          </FadeIn>
        </div>
      </section>

      {/* ── Digital Logic ─────────────────────────────────────────────────── */}
      <section id="digital-logic" className="border-t border-zinc-800/50 bg-zinc-900/20 py-24">
        <div className="mx-auto max-w-7xl px-6 md:px-12">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            {/* Left: text */}
            <FadeIn direction="left">
              <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-cyan-400">
                <Cpu className="inline h-3.5 w-3.5 mr-1" /> Digital Logic Simulator
                <span className="ml-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-[9px]">BETA</span>
              </p>
              <h2 className="mb-5 text-4xl font-extrabold tracking-tight md:text-5xl leading-[1.1]">
                Build circuits.{' '}
                <GradientText>Answer why.</GradientText>
              </h2>
              <p className="mb-6 text-zinc-400 leading-relaxed">
                The only interview platform with a real digital logic simulator. Candidates
                drag and drop gates to build circuits, and the AI watches — asking about
                truth tables, gate choices, and optimization while they work.
              </p>
              <ul className="space-y-3 text-sm mb-8">
                {[
                  'Visual drag-and-drop canvas: AND, OR, NOT, XOR, NAND, NOR',
                  'Real-time simulation — outputs update as you wire gates',
                  'Auto-generated truth table for any completed circuit',
                  'AI asks: "Why XOR here? What changes if this input flips?"',
                  'Graded challenges from half-adder to 4-bit ALU',
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-zinc-300">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-500" />
                    {item}
                  </li>
                ))}
              </ul>
              <Link
                href="/sign-up"
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/5 px-5 py-2.5 text-sm font-semibold text-cyan-400 hover:bg-cyan-500/10 transition-colors"
              >
                Open the simulator <ChevronRight className="h-4 w-4" />
              </Link>
            </FadeIn>

            {/* Right: circuit mock */}
            <FadeIn direction="right" delay={0.1}>
              <div className="relative overflow-hidden rounded-2xl border border-zinc-700/50 bg-zinc-900/80 backdrop-blur-sm shadow-2xl p-5">
                <div className="mb-4 flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    <Cpu className="h-3.5 w-3.5" /> Half Adder — Medium
                  </span>
                  <span className="rounded-full bg-emerald-500/15 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                    Simulating
                  </span>
                </div>
                {/* Gate palette */}
                <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
                  {['XOR', 'AND', 'OR', 'NOT', 'NAND', 'NOR'].map((g, i) => (
                    <div key={i} className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-[10px] font-bold ${
                      ['XOR','AND'].includes(g)
                        ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                        : 'border-zinc-700 bg-zinc-800/60 text-zinc-400'
                    }`}>{g}</div>
                  ))}
                </div>
                {/* ASCII circuit */}
                <div className="rounded-xl border border-zinc-700/40 bg-zinc-950/60 p-4 font-mono text-[11px] leading-6 text-zinc-300">
                  <div className="text-zinc-500 mb-1">// Half Adder circuit</div>
                  <div>{'A ──┬──> '}<span className="text-cyan-400">[XOR]</span>{' ──> '}<span className="text-emerald-400">Sum</span></div>
                  <div>{'     │'}</div>
                  <div>{'B ──┘──> '}<span className="text-cyan-400">[AND]</span>{' ──> '}<span className="text-amber-400">Carry</span></div>
                  <div className="mt-2 text-zinc-600">Input: A=1, B=1</div>
                  <div className="text-emerald-400">Output: Sum=0, Carry=1 ✓</div>
                </div>
                {/* Truth table */}
                <div className="mt-4 overflow-hidden rounded-xl border border-zinc-700/40">
                  <div className="grid grid-cols-4 border-b border-zinc-700/40 bg-zinc-800/60 px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                    <span>A</span><span>B</span><span className="text-emerald-400">Sum</span><span className="text-amber-400">Carry</span>
                  </div>
                  {[[0,0,0,0],[0,1,1,0],[1,0,1,0],[1,1,0,1]].map(([a,b,s,c], i) => (
                    <div key={i} className={`grid grid-cols-4 px-3 py-1.5 text-[10px] font-mono ${
                      i === 3 ? 'bg-emerald-500/10 text-emerald-300' : 'text-zinc-300'
                    }`}>
                      <span>{a}</span><span>{b}</span>
                      <span className="text-emerald-400">{s}</span>
                      <span className="text-amber-400">{c}</span>
                    </div>
                  ))}
                </div>
                {/* AI question */}
                <div className="mt-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2.5">
                  <p className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                    <Zap className="h-3 w-3" /> AI Interviewer
                  </p>
                  <p className="text-xs text-zinc-300">
                    "Why does carry go HIGH only when both inputs are 1?"
                  </p>
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </section>

            {/* ── Progressive UI callout ───────────────────────────────────────── */}
      <section className="border-t border-zinc-800/50 bg-zinc-900/20 py-24">
        <div className="mx-auto max-w-7xl px-6 md:px-12">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <FadeIn direction="left" delay={0.1}>
              <div className="max-w-sm">
                <StartupPreview />
              </div>
            </FadeIn>
            <FadeIn direction="right">
              <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-emerald-400">
                <Terminal className="inline h-3.5 w-3.5 mr-1" /> Transparent AI
              </p>
              <h2 className="mb-5 text-4xl font-extrabold tracking-tight md:text-5xl leading-[1.1]">
                See exactly what{' '}
                <GradientText>the AI knows</GradientText>{' '}about you
              </h2>
              <p className="text-zinc-400 leading-relaxed mb-6">
                Before the first question is asked, a progressive startup sequence shows the candidate
                exactly what context has been loaded — knowledge base entries, past session memories,
                and profile data. No black box. Full transparency.
              </p>
              <ul className="space-y-3 text-sm">
                {[
                  'Knowledge base loaded per interview type',
                  'Past session context for returning candidates',
                  'Live tool activity shown during the session',
                  'Automatic save — even if the browser closes mid-session',
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-zinc-300">
                    <Zap className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    {item}
                  </li>
                ))}
              </ul>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* ── CTA ─────────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-4xl px-6 py-24 text-center md:px-12">
        <FadeIn>
          <div className="rounded-3xl border border-emerald-500/20 bg-gradient-to-br from-emerald-950/60 to-teal-950/60 p-12 shadow-2xl backdrop-blur-sm">
            <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-lg shadow-emerald-500/40">
              <Sparkles className="h-7 w-7 text-white" />
            </div>
            <h2 className="mb-4 text-4xl font-extrabold tracking-tight">
              Ready to transform your{' '}
              <GradientText>hiring process?</GradientText>
            </h2>
            <p className="mb-8 text-zinc-400">
              Join teams already running AI-powered technical interviews. Free to start, no credit card required.
            </p>
            <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <Link
                href="/sign-up"
                className="group flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-8 py-3.5 text-base font-semibold text-white shadow-xl shadow-emerald-500/30 hover:shadow-emerald-500/50 transition-all hover:scale-105"
              >
                Start free trial
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/sign-in"
                className="flex items-center gap-2 rounded-xl border border-zinc-700 px-8 py-3.5 text-base font-semibold text-zinc-300 hover:border-zinc-500 hover:text-white transition-all"
              >
                Sign in to dashboard
              </Link>
            </div>
          </div>
        </FadeIn>
      </section>

      {/* ── Request Custom Agent ─────────────────────────────────────────── */}
      <section id="request-agent" className="border-t border-zinc-800/50 py-24">
        <div className="mx-auto max-w-7xl px-6 md:px-12">
          <FadeIn>
            <div className="grid gap-12 md:grid-cols-2 md:items-center">
              {/* Left copy */}
              <div>
                <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-emerald-400">
                  <Sparkles className="inline h-3.5 w-3.5 mr-1" /> Custom AI Interviewers
                </p>
                <h2 className="mb-5 text-4xl font-extrabold tracking-tight md:text-5xl leading-[1.1]">
                  Don't see your domain?{' '}
                  <GradientText>Request it.</GradientText>
                </h2>
                <p className="mb-6 text-lg leading-relaxed text-zinc-400">
                  Submit a request for any interview domain — from Cloud Security to Embedded Systems. Our pipeline automatically builds a dedicated AI agent, scrapes authoritative sources, and indexes a live knowledge base.
                </p>
                <ul className="mb-8 space-y-3">
                  {[
                    'Admin reviews & approves in minutes',
                    'AI agent created with curated instructions',
                    'Google Scholar & YouTube auto-scraped for KB',
                    'Knowledge base indexed — AI becomes a domain expert',
                    'Test interview runs before publishing',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-3 text-sm text-zinc-300">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/sign-up"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all hover:scale-105"
                >
                  <Sparkles className="h-4 w-4" /> Request a Custom Agent
                </Link>
              </div>

              {/* Right: animated pipeline mock */}
              <FadeIn direction="left">
                <div className="rounded-2xl border border-zinc-700/50 bg-zinc-900/80 p-5 backdrop-blur-sm">
                  <p className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-zinc-500">
                    <Zap className="h-3.5 w-3.5 text-emerald-400" /> Build Pipeline — Cloud Security Agent
                  </p>
                  <div className="space-y-3">
                    {[
                      { icon: <CheckCircle2 className="h-4 w-4 text-emerald-400" />, label: 'Request Approved', detail: 'Admin reviewed and approved', done: true },
                      { icon: <Brain className="h-4 w-4 text-emerald-400" />, label: 'AI Agent Created', detail: 'GPT-4o-mini + Nova 3 STT configured', done: true },
                      { icon: <BookOpen className="h-4 w-4 text-emerald-400" />, label: 'Interview Type Set Up', detail: '6 subtopics · OWASP, IAM, Zero Trust…', done: true },
                      { icon: <Globe className="h-4 w-4 text-emerald-400" />, label: 'Google Scholar Scraped', detail: '14 articles on Cloud Security found', done: true },
                      { icon: <Mic className="h-4 w-4 text-emerald-400 animate-pulse" />, label: 'YouTube Videos Processing', detail: 'Extracting transcripts from 9 videos…', done: false, running: true },
                      { icon: <Terminal className="h-4 w-4 text-zinc-600" />, label: 'Indexing Knowledge Base', detail: 'Pending…', done: false },
                      { icon: <Zap className="h-4 w-4 text-zinc-600" />, label: 'Publishing Agent', detail: 'Pending…', done: false },
                    ].map((step, i, arr) => (
                      <div key={step.label} className="relative flex gap-3">
                        {i < arr.length - 1 && (
                          <div className={`absolute left-[15px] top-7 bottom-0 w-px ${
                            step.done ? 'bg-emerald-500/40' : 'bg-zinc-700/40'
                          }`} />
                        )}
                        <div className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
                          step.running ? 'border-emerald-500/40 bg-emerald-500/10' :
                          step.done    ? 'border-emerald-500/30 bg-emerald-500/10' :
                          'border-zinc-700/60 bg-zinc-800/60'
                        }`}>
                          {step.running && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400/20" />}
                          {step.icon}
                        </div>
                        <div className="pb-4">
                          <p className={`text-xs font-semibold ${
                            step.running ? 'text-emerald-300' : step.done ? 'text-zinc-200' : 'text-zinc-600'
                          }`}>{step.label}</p>
                          <p className={`text-[11px] ${
                            step.running ? 'text-zinc-400' : step.done ? 'text-zinc-500' : 'text-zinc-700'
                          }`}>{step.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  {/* Progress bar */}
                  <div className="mt-2 border-t border-zinc-800 pt-3">
                    <div className="mb-1 flex items-center justify-between text-[10px] text-zinc-500">
                      <span>4 / 7 steps complete</span>
                      <span className="text-emerald-400 font-semibold">57%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                      <div className="h-full w-[57%] rounded-full bg-gradient-to-r from-emerald-500 to-teal-500" />
                    </div>
                  </div>
                </div>
              </FadeIn>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────────────────── */}
      <footer className="border-t border-zinc-800/50 px-6 py-10 md:px-12">
        {/* Theme switcher */}
        <div className="mx-auto mb-8 flex max-w-7xl flex-col items-center gap-3">
          <p className="text-xs font-semibold uppercase tracking-widest text-zinc-600">Choose your dashboard theme</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {([
              { id: 'dark',    label: '🌙 Dark',    dot: 'bg-zinc-500' },
              { id: 'light',   label: '☀️ Light',   dot: 'bg-zinc-200' },
              { id: 'emerald', label: '🌿 Emerald', dot: 'bg-emerald-500' },
              { id: 'peach',   label: '🍑 Peach',   dot: 'bg-orange-400' },
            ] as const).map(({ id, label, dot }) => (
              <button
                key={id}
                onClick={() => {
                  if (typeof window === 'undefined') return;
                  localStorage.setItem('vh-theme', id);
                  const d = document.documentElement;
                  d.classList.remove('dark');
                  d.removeAttribute('data-theme');
                  if (id === 'dark') { d.classList.add('dark'); }
                  else if (id === 'light') { /* no class */ }
                  else if (id === 'emerald') { d.classList.add('dark'); d.setAttribute('data-theme', 'emerald'); }
                  else if (id === 'peach') { d.setAttribute('data-theme', 'peach'); }
                }}
                className="flex items-center gap-2 rounded-xl border border-zinc-700/50 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-400 transition-all hover:border-emerald-500/40 hover:text-emerald-400 hover:bg-zinc-800/80"
              >
                <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
                {label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-zinc-700">Preference saved — applies when you sign in</p>
        </div>
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 border-t border-zinc-800/40 pt-6 md:flex-row">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-emerald-500 to-teal-600">
              <Sparkles className="h-3 w-3 text-white" />
            </div>
            <span className="font-bold text-sm">VeriHire</span>
          </div>
          <p className="text-xs text-zinc-600">
            © {new Date().getFullYear()} VeriHire. Built with LiveKit, OpenAI, and Next.js.
          </p>
          <div className="flex gap-6 text-xs text-zinc-500">
            <a href="#" className="hover:text-zinc-300 transition-colors">Privacy</a>
            <a href="#" className="hover:text-zinc-300 transition-colors">Terms</a>
            <a href="#" className="hover:text-zinc-300 transition-colors">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
