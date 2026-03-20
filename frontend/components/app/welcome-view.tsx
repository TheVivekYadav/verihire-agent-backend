import { useState } from 'react';
import { CheckCircle2, Github, Loader2, X } from 'lucide-react';
import type { AppConfig } from '@/app-config';
import { InterviewModeSelector } from '@/components/app/interview-mode-selector';
import { Button } from '@/components/livekit/button';

function VeriHireLogo() {
  return (
    <div className="mb-8 flex flex-col items-center gap-4">
      <div className="flex items-center gap-3">
        <div className="from-primary to-primary/60 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br shadow-2xl">
          <span className="text-3xl font-bold text-white">V</span>
        </div>
        <div>
          <h1 className="text-foreground text-4xl font-bold tracking-tight">VeriHire</h1>
          <p className="text-muted-foreground text-sm">AI-Powered Interview Platform</p>
        </div>
      </div>
    </div>
  );
}

interface AttachedProject {
  owner: string;
  repo: string;
  githubUrl: string;
}

/** Optional GitHub project attachment section shown before starting an interview. */
function ProjectAttachment({
  project,
  onAttach,
  onRemove,
}: {
  project: AttachedProject | null;
  onAttach: (project: AttachedProject) => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [attaching, setAttaching] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);

  const handleAttach = async (e: React.FormEvent) => {
    e.preventDefault();
    setAttachError(null);
    setAttaching(true);
    try {
      const r = await fetch('/api/interview/attach-project', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ githubUrl: url }),
      });
      const data = await r.json();
      if (!r.ok) {
        setAttachError(data.error ?? 'Failed to attach project');
      } else {
        onAttach({ owner: data.owner, repo: data.repo, githubUrl: data.githubUrl });
        setOpen(false);
        setUrl('');
      }
    } catch (err) {
      console.error('[AttachProject] network error:', err);
      setAttachError('Network error. Please try again.');
    } finally {
      setAttaching(false);
    }
  };

  if (project) {
    return (
      <div className="mb-4 flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-800 dark:bg-emerald-950">
        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
        <div className="flex-1 text-left">
          <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
            Project attached
          </p>
          <p className="text-xs text-emerald-600 dark:text-emerald-400">
            {project.owner}/{project.repo} — the interviewer will reference your project.
          </p>
        </div>
        <button
          onClick={onRemove}
          className="rounded p-1 text-emerald-500 hover:bg-emerald-100 dark:hover:bg-emerald-900"
          title="Remove project"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="mb-4 w-full text-left">
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-lg border border-dashed border-border px-4 py-2.5 text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
        >
          <Github className="h-4 w-4" />
          Attach a GitHub project (optional)
        </button>
      ) : (
        <form
          onSubmit={handleAttach}
          className="rounded-lg border border-border bg-card p-4 text-left"
        >
          <p className="mb-2 text-sm font-medium text-foreground">Attach GitHub Project</p>
          <p className="mb-3 text-xs text-muted-foreground">
            Share a project repository so the AI interviewer can ask project-specific questions.
          </p>
          <div className="flex gap-2">
            <input
              className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://github.com/owner/repo"
              required
            />
            <button
              type="submit"
              disabled={attaching}
              className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
              {attaching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Attach'}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setAttachError(null);
              }}
              className="rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground hover:bg-accent"
            >
              Cancel
            </button>
          </div>
          {attachError && (
            <p className="mt-2 text-xs text-red-500">{attachError}</p>
          )}
        </form>
      )}
    </div>
  );
}

interface WelcomeViewProps {
  startButtonText: string;
  initialMode?: AppConfig['interviewMode'];
  onStartCall: (mode: AppConfig['interviewMode']) => void;
}

export const WelcomeView = ({
  startButtonText,
  initialMode = 'general',
  onStartCall,
  ref,
}: React.ComponentProps<'div'> & WelcomeViewProps) => {
  const [selectedMode, setSelectedMode] = useState<AppConfig['interviewMode']>(initialMode);
  const [connecting, setConnecting] = useState(false);
  const [attachedProject, setAttachedProject] = useState<AttachedProject | null>(null);

  const handleStart = () => {
    setConnecting(true);
    onStartCall(selectedMode);
  };

  return (
    <div ref={ref} className="flex min-h-screen items-center justify-center">
      <section className="mx-auto flex max-w-2xl flex-col items-center text-center">
        <VeriHireLogo />

        <h2 className="text-foreground mb-4 text-3xl font-bold tracking-tight">
          Welcome to Your Interview
        </h2>

        <p className="text-muted-foreground mb-8 max-w-prose text-lg leading-relaxed">
          Experience the future of technical interviews with our AI-powered platform featuring live
          coding, collaborative whiteboarding, and intelligent voice interaction.
        </p>

        <div className="mb-8 grid grid-cols-3 gap-6 text-left">
          <div className="border-input bg-background rounded-lg border p-4">
            <div className="mb-2 text-2xl">💻</div>
            <h3 className="text-foreground mb-1 font-semibold">Live Coding</h3>
            <p className="text-muted-foreground text-xs">Write and execute code in real-time</p>
          </div>
          <div className="border-input bg-background rounded-lg border p-4">
            <div className="mb-2 text-2xl">✏️</div>
            <h3 className="text-foreground mb-1 font-semibold">Whiteboard</h3>
            <p className="text-muted-foreground text-xs">Draw diagrams and explain concepts</p>
          </div>
          <div className="border-input bg-background rounded-lg border p-4">
            <div className="mb-2 text-2xl">🤖</div>
            <h3 className="text-foreground mb-1 font-semibold">AI Interviewer</h3>
            <p className="text-muted-foreground text-xs">Natural voice conversations</p>
          </div>
        </div>

        <div className="mb-6 flex w-full justify-center">
          <InterviewModeSelector mode={selectedMode} onModeChange={setSelectedMode} />
        </div>

        {/* Optional project attachment */}
        <div className="mb-2 w-full">
          <ProjectAttachment
            project={attachedProject}
            onAttach={setAttachedProject}
            onRemove={() => setAttachedProject(null)}
          />
        </div>

        <Button
          variant="primary"
          size="lg"
          onClick={handleStart}
          disabled={connecting}
          className="h-14 min-w-[280px] text-base font-bold shadow-xl hover:shadow-2xl disabled:opacity-70"
        >
          {connecting ? (
            <span className="flex items-center gap-2">
              <Loader2 className="h-5 w-5 animate-spin" />
              Connecting…
            </span>
          ) : (
            startButtonText
          )}
        </Button>

        <p className="text-muted-foreground mt-6 text-xs">
          Make sure your microphone is enabled for the best experience
        </p>
      </section>
    </div>
  );
};
