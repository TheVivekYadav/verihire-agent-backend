'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Briefcase,
  Check,
  ChevronLeft,
  ChevronRight,
  Code,
  GraduationCap,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  User,
  Github,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// ── Types ─────────────────────────────────────────────────────────────────────

interface ExperienceEntry {
  title: string;
  company: string;
  duration: string;
}

interface EducationEntry {
  degree: string;
  school: string;
  year?: string;
}

interface ProfileDraft {
  name: string;
  linkedinUrl: string;
  skills: string[];
  experience: ExperienceEntry[];
  education: EducationEntry[];
  githubUsername: string;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const STEPS = [
  { id: 'basics', label: 'Basics', icon: User },
  { id: 'skills', label: 'Skills', icon: Code },
  { id: 'experience', label: 'Experience', icon: Briefcase },
  { id: 'education', label: 'Education', icon: GraduationCap },
  { id: 'github', label: 'GitHub', icon: Github },
  { id: 'preview', label: 'Preview', icon: Sparkles },
] as const;

type StepId = (typeof STEPS)[number]['id'];

const SKILL_SUGGESTIONS = [
  'JavaScript', 'TypeScript', 'Python', 'React', 'Node.js', 'Next.js',
  'Go', 'Rust', 'Java', 'C++', 'SQL', 'PostgreSQL', 'MongoDB', 'Redis',
  'Docker', 'Kubernetes', 'AWS', 'GCP', 'Azure', 'GraphQL', 'REST APIs',
  'Machine Learning', 'TensorFlow', 'PyTorch', 'DevOps', 'CI/CD', 'Git',
];

const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 80 : -80,
    opacity: 0,
  }),
  center: { x: 0, opacity: 1 },
  exit: (direction: number) => ({
    x: direction < 0 ? 80 : -80,
    opacity: 0,
  }),
};

// ── Helper components ─────────────────────────────────────────────────────────

function StepIndicator({ currentStep }: { currentStep: number }) {
  return (
    <div className="flex items-center gap-1 justify-center flex-wrap">
      {STEPS.map((step, i) => {
        const Icon = step.icon;
        const done = i < currentStep;
        const active = i === currentStep;
        return (
          <div key={step.id} className="flex items-center">
            <motion.div
              animate={{
                scale: active ? 1.1 : 1,
                backgroundColor: done
                  ? 'var(--color-primary)'
                  : active
                    ? 'var(--color-primary)'
                    : 'var(--color-muted)',
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full"
              title={step.label}
            >
              {done ? (
                <Check className="h-4 w-4 text-white" />
              ) : (
                <Icon className={`h-4 w-4 ${active ? 'text-white' : 'text-muted-foreground'}`} />
              )}
            </motion.div>
            {i < STEPS.length - 1 && (
              <div
                className={`mx-1 h-0.5 w-6 rounded transition-colors ${
                  i < currentStep ? 'bg-primary' : 'bg-muted'
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium text-foreground">{label}</label>
      {children}
    </div>
  );
}

const inputCls =
  'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition';

// ── Step Components ───────────────────────────────────────────────────────────

function BasicsStep({
  draft,
  onChange,
}: {
  draft: ProfileDraft;
  onChange: (updates: Partial<ProfileDraft>) => void;
}) {
  return (
    <div className="space-y-5">
      <FieldRow label="Full Name *">
        <input
          className={inputCls}
          placeholder="Jane Smith"
          value={draft.name}
          onChange={(e) => onChange({ name: e.target.value })}
        />
      </FieldRow>
      <FieldRow label="LinkedIn URL">
        <input
          className={inputCls}
          placeholder="https://linkedin.com/in/your-profile"
          value={draft.linkedinUrl}
          onChange={(e) => onChange({ linkedinUrl: e.target.value })}
        />
      </FieldRow>
    </div>
  );
}

function SkillsStep({
  draft,
  onChange,
}: {
  draft: ProfileDraft;
  onChange: (updates: Partial<ProfileDraft>) => void;
}) {
  const [input, setInput] = useState('');

  const addSkill = (skill: string) => {
    const trimmed = skill.trim();
    if (!trimmed || draft.skills.includes(trimmed)) return;
    onChange({ skills: [...draft.skills, trimmed] });
    setInput('');
  };

  const removeSkill = (skill: string) =>
    onChange({ skills: draft.skills.filter((s) => s !== skill) });

  const suggestions = SKILL_SUGGESTIONS.filter(
    (s) => !draft.skills.includes(s) && s.toLowerCase().includes(input.toLowerCase())
  ).slice(0, 12);

  return (
    <div className="space-y-5">
      <FieldRow label="Add a skill">
        <div className="flex gap-2">
          <input
            className={inputCls}
            placeholder="e.g. React, Python, Docker…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addSkill(input);
              }
            }}
          />
          <button
            type="button"
            onClick={() => addSkill(input)}
            className="flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition"
          >
            <Plus className="h-4 w-4" /> Add
          </button>
        </div>
      </FieldRow>

      {/* Added skills */}
      {draft.skills.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <AnimatePresence>
            {draft.skills.map((skill) => (
              <motion.span
                key={skill}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                className="flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary"
              >
                {skill}
                <button
                  type="button"
                  onClick={() => removeSkill(skill)}
                  className="ml-1 hover:text-red-500 transition-colors"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </motion.span>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Suggestions */}
      {suggestions.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Suggestions</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => addSkill(s)}
                className="rounded-full border border-dashed border-border px-3 py-1 text-xs text-muted-foreground hover:border-primary hover:text-primary transition"
              >
                + {s}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ExperienceStep({
  draft,
  onChange,
}: {
  draft: ProfileDraft;
  onChange: (updates: Partial<ProfileDraft>) => void;
}) {
  const [form, setForm] = useState<ExperienceEntry>({ title: '', company: '', duration: '' });

  const addEntry = () => {
    if (!form.title || !form.company) return;
    onChange({ experience: [...draft.experience, { ...form }] });
    setForm({ title: '', company: '', duration: '' });
  };

  return (
    <div className="space-y-5">
      {/* Form to add new entry */}
      <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3">
        <p className="text-sm font-medium text-foreground">Add experience</p>
        <FieldRow label="Job Title *">
          <input
            className={inputCls}
            placeholder="Software Engineer"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
        </FieldRow>
        <FieldRow label="Company *">
          <input
            className={inputCls}
            placeholder="Acme Inc."
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
          />
        </FieldRow>
        <FieldRow label="Duration">
          <input
            className={inputCls}
            placeholder="Jan 2022 – Present"
            value={form.duration}
            onChange={(e) => setForm({ ...form, duration: e.target.value })}
          />
        </FieldRow>
        <button
          type="button"
          onClick={addEntry}
          disabled={!form.title || !form.company}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition"
        >
          <Plus className="h-4 w-4" /> Add Entry
        </button>
      </div>

      {/* Existing entries */}
      <AnimatePresence>
        {draft.experience.map((exp, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-start justify-between rounded-xl border border-border bg-card p-4"
          >
            <div>
              <p className="font-semibold text-foreground">{exp.title}</p>
              <p className="text-sm text-muted-foreground">{exp.company}</p>
              {exp.duration && <p className="text-xs text-muted-foreground/70">{exp.duration}</p>}
            </div>
            <button
              type="button"
              onClick={() =>
                onChange({ experience: draft.experience.filter((_, idx) => idx !== i) })
              }
              className="ml-2 text-muted-foreground hover:text-red-500 transition-colors"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>

      {draft.experience.length === 0 && (
        <p className="text-center text-sm text-muted-foreground py-4">
          No experience added yet. Add your first role above.
        </p>
      )}
    </div>
  );
}

function EducationStep({
  draft,
  onChange,
}: {
  draft: ProfileDraft;
  onChange: (updates: Partial<ProfileDraft>) => void;
}) {
  const [form, setForm] = useState<EducationEntry>({ degree: '', school: '', year: '' });

  const addEntry = () => {
    if (!form.degree || !form.school) return;
    onChange({ education: [...draft.education, { ...form }] });
    setForm({ degree: '', school: '', year: '' });
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3">
        <p className="text-sm font-medium text-foreground">Add education</p>
        <FieldRow label="Degree / Qualification *">
          <input
            className={inputCls}
            placeholder="B.Sc. Computer Science"
            value={form.degree}
            onChange={(e) => setForm({ ...form, degree: e.target.value })}
          />
        </FieldRow>
        <FieldRow label="Institution *">
          <input
            className={inputCls}
            placeholder="MIT"
            value={form.school}
            onChange={(e) => setForm({ ...form, school: e.target.value })}
          />
        </FieldRow>
        <FieldRow label="Graduation Year">
          <input
            className={inputCls}
            placeholder="2022"
            value={form.year}
            onChange={(e) => setForm({ ...form, year: e.target.value })}
          />
        </FieldRow>
        <button
          type="button"
          onClick={addEntry}
          disabled={!form.degree || !form.school}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition"
        >
          <Plus className="h-4 w-4" /> Add Entry
        </button>
      </div>

      <AnimatePresence>
        {draft.education.map((edu, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-start justify-between rounded-xl border border-border bg-card p-4"
          >
            <div>
              <p className="font-semibold text-foreground">{edu.school}</p>
              <p className="text-sm text-muted-foreground">{edu.degree}</p>
              {edu.year && <p className="text-xs text-muted-foreground/70">{edu.year}</p>}
            </div>
            <button
              type="button"
              onClick={() =>
                onChange({ education: draft.education.filter((_, idx) => idx !== i) })
              }
              className="ml-2 text-muted-foreground hover:text-red-500 transition-colors"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>

      {draft.education.length === 0 && (
        <p className="text-center text-sm text-muted-foreground py-4">
          No education added yet. Add your first entry above.
        </p>
      )}
    </div>
  );
}

function GitHubStep({
  draft,
  onChange,
}: {
  draft: ProfileDraft;
  onChange: (updates: Partial<ProfileDraft>) => void;
}) {
  return (
    <div className="space-y-5">
      <FieldRow label="GitHub Username">
        <input
          className={inputCls}
          placeholder="octocat"
          value={draft.githubUsername}
          onChange={(e) => onChange({ githubUsername: e.target.value })}
        />
      </FieldRow>
      <p className="text-sm text-muted-foreground">
        Linking your GitHub lets the platform enrich your profile with your top languages,
        repositories, and topics automatically.
      </p>
    </div>
  );
}

function PreviewStep({ draft }: { draft: ProfileDraft }) {
  return (
    <div className="space-y-6">
      {/* Basics */}
      <div className="flex items-center gap-4">
        <div className="bg-primary/10 flex h-16 w-16 items-center justify-center rounded-full">
          <User className="text-primary h-8 w-8" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">{draft.name || '—'}</h2>
          {draft.linkedinUrl && (
            <a
              href={draft.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary underline"
            >
              LinkedIn
            </a>
          )}
        </div>
      </div>

      {draft.skills.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-foreground">Skills ({draft.skills.length})</p>
          <div className="flex flex-wrap gap-2">
            {draft.skills.map((s) => (
              <span
                key={s}
                className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground"
              >
                {s}
              </span>
            ))}
          </div>
        </div>
      )}

      {draft.experience.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-foreground">
            Experience ({draft.experience.length})
          </p>
          {draft.experience.map((e, i) => (
            <div key={i} className="rounded-lg border border-border p-3">
              <p className="font-medium text-foreground text-sm">{e.title}</p>
              <p className="text-xs text-muted-foreground">
                {e.company}{e.duration ? ` · ${e.duration}` : ''}
              </p>
            </div>
          ))}
        </div>
      )}

      {draft.education.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-foreground">
            Education ({draft.education.length})
          </p>
          {draft.education.map((edu, i) => (
            <div key={i} className="rounded-lg border border-border p-3">
              <p className="font-medium text-foreground text-sm">{edu.school}</p>
              <p className="text-xs text-muted-foreground">
                {edu.degree}{edu.year ? ` · ${edu.year}` : ''}
              </p>
            </div>
          ))}
        </div>
      )}

      {draft.githubUsername && (
        <div className="flex items-center gap-2">
          <Github className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-foreground">@{draft.githubUsername}</span>
        </div>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function ProfileSetupPage() {
  const router = useRouter();
  const [stepIdx, setStepIdx] = useState(0);
  const [direction, setDirection] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ProfileDraft>({
    name: '',
    linkedinUrl: '',
    skills: [],
    experience: [],
    education: [],
    githubUsername: '',
  });

  const currentStepId: StepId = STEPS[stepIdx].id;

  const updateDraft = (updates: Partial<ProfileDraft>) =>
    setDraft((prev) => ({ ...prev, ...updates }));

  const canProceed = () => {
    if (currentStepId === 'basics') return draft.name.trim().length > 0;
    return true;
  };

  const go = (delta: number) => {
    setDirection(delta);
    setStepIdx((prev) => Math.max(0, Math.min(STEPS.length - 1, prev + delta)));
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      // 1. Save basic profile data
      const profilePayload: Record<string, unknown> = {
        name: draft.name,
        skills: draft.skills,
        experience: draft.experience,
        education: draft.education,
      };
      if (draft.linkedinUrl) profilePayload.linkedinUrl = draft.linkedinUrl;

      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profilePayload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || body.message || 'Failed to save profile');
      }

      // 2. Link GitHub if provided
      if (draft.githubUsername.trim()) {
        await fetch('/api/profile/github', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: draft.githubUsername.trim() }),
        });
      }

      // 3. Save LinkedIn URL if provided
      if (draft.linkedinUrl.trim()) {
        await fetch('/api/profile/linkedin', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ linkedinUrl: draft.linkedinUrl.trim() }),
        });
      }

      router.push('/profile');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setSaving(false);
    }
  };

  const stepContent = () => {
    switch (currentStepId) {
      case 'basics':
        return <BasicsStep draft={draft} onChange={updateDraft} />;
      case 'skills':
        return <SkillsStep draft={draft} onChange={updateDraft} />;
      case 'experience':
        return <ExperienceStep draft={draft} onChange={updateDraft} />;
      case 'education':
        return <EducationStep draft={draft} onChange={updateDraft} />;
      case 'github':
        return <GitHubStep draft={draft} onChange={updateDraft} />;
      case 'preview':
        return <PreviewStep draft={draft} />;
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-lg"
      >
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/80 to-primary shadow-lg">
            <Sparkles className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-foreground">Build Your Profile</h1>
          <p className="mt-1 text-muted-foreground">
            {stepIdx < STEPS.length - 1
              ? 'Fill in your details step by step'
              : 'Review and save your profile'}
          </p>
        </div>

        {/* Step indicator */}
        <div className="mb-8">
          <StepIndicator currentStep={stepIdx} />
          <p className="mt-3 text-center text-sm font-medium text-muted-foreground">
            Step {stepIdx + 1} of {STEPS.length} — {STEPS[stepIdx].label}
          </p>
        </div>

        {/* Card */}
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          {/* Step title bar */}
          <div className="border-b border-border bg-muted/30 px-6 py-4">
            <h2 className="font-semibold text-foreground">{STEPS[stepIdx].label}</h2>
          </div>

          {/* Animated step content */}
          <div className="relative min-h-[280px] px-6 py-6">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={stepIdx}
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.25, ease: 'easeInOut' }}
              >
                {stepContent()}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Error */}
          {error && (
            <div className="mx-6 mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
              {error}
            </div>
          )}

          {/* Navigation */}
          <div className="flex items-center justify-between border-t border-border px-6 py-4">
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={stepIdx === 0}
              className="flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-30 transition"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </button>

            {stepIdx < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => go(1)}
                disabled={!canProceed()}
                className="flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    Save Profile
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Skip link */}
        <p className="mt-4 text-center text-sm text-muted-foreground">
          Already have a profile?{' '}
          <button
            type="button"
            onClick={() => router.push('/profile')}
            className="text-primary underline hover:no-underline"
          >
            View profile
          </button>
        </p>
      </motion.div>
    </div>
  );
}
