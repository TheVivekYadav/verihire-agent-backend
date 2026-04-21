import type { AppConfig } from '@/app-config';
import { InterviewModeSelector } from '@/components/app/interview-mode-selector';
import { Button } from '@/components/livekit/button';
import { CheckCircle2, ChevronDown, ChevronUp, Github, Loader2, Sparkles, X } from 'lucide-react';
import { useState } from 'react';

function VeriHireLogo() {
  return (
    <div className="mb-8 flex flex-col items-center gap-4">
      <div className="flex items-center gap-3">
        <div className="from-primary to-primary/60 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br shadow-2xl">
          <span className="text-3xl font-bold text-white">V</span>
        </div>
        <div>
          <h1 className="text-foreground text-4xl font-bold tracking-tight">VeriHire <span className="bg-slate-100 text-slate-900 px-2 py-[3px] rounded-md text-xs border border-slate-300">
            BETA MODE
          </span></h1>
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

interface ProjectAnalysis {
  techStack?: string[];
  projectSummary?: string;
  keyFeatures?: string[];
  architectureNotes?: string;
  suggestedInterviewTopics?: string[];
  sampleQuestions?: { question: string; expectedAnswer?: string }[];
  difficultyLevel?: string;
  estimatedInterviewDuration?: string;
}

/** Shows the AI analysis results in a collapsible card. */
function AnalysisResults({
  owner,
  repo,
  languages,
  description,
  analysis,
}: {
  owner: string;
  repo: string;
  languages: string[];
  description: string;
  analysis: ProjectAnalysis;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="mb-4 rounded-lg border border-violet-200 bg-violet-50 p-4 text-left dark:border-violet-800 dark:bg-violet-950">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 shrink-0 text-violet-500" />
          <div>
            <p className="text-sm font-semibold text-violet-800 dark:text-violet-200">
              AI Analysis: {owner}/{repo}
            </p>
            {analysis.projectSummary && (
              <p className="mt-0.5 line-clamp-2 text-xs text-violet-600 dark:text-violet-400">
                {analysis.projectSummary}
              </p>
            )}
          </div>
        </div>
        <button
          onClick={() => setExpanded((v) => !v)}
          className="shrink-0 rounded p-0.5 text-violet-500 hover:bg-violet-100 dark:hover:bg-violet-900"
        >
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>

      {expanded && (
        <div className="mt-4 space-y-3 text-xs text-violet-700 dark:text-violet-300">
          {/* Tech stack */}
          {(analysis.techStack?.length ?? 0) > 0 && (
            <div>
              <p className="mb-1 font-semibold">Tech Stack</p>
              <div className="flex flex-wrap gap-1">
                {analysis.techStack!.map((t) => (
                  <span
                    key={t}
                    className="rounded-full bg-violet-200/60 px-2 py-0.5 dark:bg-violet-800/60"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Languages */}
          {languages.length > 0 && (
            <div>
              <p className="mb-1 font-semibold">Languages detected</p>
              <div className="flex flex-wrap gap-1">
                {languages.map((l) => (
                  <span
                    key={l}
                    className="rounded-full bg-violet-200/60 px-2 py-0.5 dark:bg-violet-800/60"
                  >
                    {l}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Architecture */}
          {analysis.architectureNotes && (
            <div>
              <p className="mb-1 font-semibold">Architecture</p>
              <p>{analysis.architectureNotes}</p>
            </div>
          )}

          {/* Key features */}
          {(analysis.keyFeatures?.length ?? 0) > 0 && (
            <div>
              <p className="mb-1 font-semibold">Key Features</p>
              <ul className="list-inside list-disc space-y-0.5">
                {analysis.keyFeatures!.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Interview topics */}
          {(analysis.suggestedInterviewTopics?.length ?? 0) > 0 && (
            <div>
              <p className="mb-1 font-semibold">Suggested Interview Topics</p>
              <div className="flex flex-wrap gap-1">
                {analysis.suggestedInterviewTopics!.map((t) => (
                  <span
                    key={t}
                    className="rounded-full bg-emerald-200/60 px-2 py-0.5 text-emerald-700 dark:bg-emerald-800/60 dark:text-emerald-300"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Sample questions */}
          {(analysis.sampleQuestions?.length ?? 0) > 0 && (
            <div>
              <p className="mb-1 font-semibold">Sample Questions</p>
              <ul className="space-y-2">
                {analysis.sampleQuestions!.map((q, i) => (
                  <li key={i} className="rounded bg-violet-100/60 p-2 dark:bg-violet-900/40">
                    <p className="font-medium">{q.question}</p>
                    {q.expectedAnswer && (
                      <p className="mt-0.5 text-violet-500 italic dark:text-violet-400">
                        Hint: {q.expectedAnswer}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Meta */}
          <div className="flex flex-wrap gap-3 pt-1">
            {analysis.difficultyLevel && (
              <span className="rounded bg-amber-100/60 px-2 py-0.5 font-medium text-amber-700 capitalize dark:bg-amber-900/40 dark:text-amber-300">
                {analysis.difficultyLevel} level
              </span>
            )}
            {analysis.estimatedInterviewDuration && (
              <span className="rounded bg-sky-100/60 px-2 py-0.5 font-medium text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">
                ~{analysis.estimatedInterviewDuration}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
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
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeStep, setAnalyzeStep] = useState('');
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<{
    owner: string;
    repo: string;
    languages: string[];
    description: string;
    analysis: ProjectAnalysis;
  } | null>(null);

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
    } catch {
      setAttachError('Network error. Please try again.');
    } finally {
      setAttaching(false);
    }
  };

  const handleAnalyze = async () => {
    if (!project) return;
    setAnalyzing(true);
    setAnalyzeError(null);
    setAnalysisResult(null);

    const steps = [
      'Fetching repository metadata…',
      'Reading README and code structure…',
      'Analysing tech stack with AI…',
      'Generating interview questions…',
      'Saving analysis…',
    ];
    let stepIdx = 0;
    setAnalyzeStep(steps[0]);

    const interval = setInterval(() => {
      stepIdx = Math.min(stepIdx + 1, steps.length - 1);
      setAnalyzeStep(steps[stepIdx]);
    }, 2500);

    try {
      const r = await fetch('/api/interview/analyze-project', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ githubUrl: project.githubUrl }),
      });
      const data = await r.json();
      if (!r.ok) {
        setAnalyzeError(data.error ?? 'Analysis failed');
      } else {
        setAnalysisResult({
          owner: data.owner,
          repo: data.repo,
          languages: data.languages ?? [],
          description: data.description ?? '',
          analysis: (data.analysis ?? {}) as ProjectAnalysis,
        });
      }
    } catch {
      setAnalyzeError('Network error. Please try again.');
    } finally {
      clearInterval(interval);
      setAnalyzing(false);
      setAnalyzeStep('');
    }
  };

  if (project) {
    return (
      <div className="mb-4 w-full text-left">
        <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-800 dark:bg-emerald-950">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
          <div className="flex-1 text-left">
            <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
              Project attached
            </p>
            <p className="text-xs text-emerald-600 dark:text-emerald-400">
              {project.owner}/{project.repo} — the interviewer will reference your project.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!analysisResult && !analyzing && (
              <button
                onClick={handleAnalyze}
                className="flex items-center gap-1.5 rounded-lg border border-emerald-400 bg-white px-3 py-1.5 text-xs font-medium text-emerald-700 shadow-sm transition-colors hover:bg-emerald-50 dark:bg-transparent dark:text-emerald-300"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Analyse with AI
              </button>
            )}
            <button
              onClick={() => {
                onRemove();
                setAnalysisResult(null);
                setAnalyzeError(null);
              }}
              className="rounded p-1 text-emerald-500 hover:bg-emerald-100 dark:hover:bg-emerald-900"
              title="Remove project"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* AI analysis loading state */}
        {analyzing && (
          <div className="mt-3 rounded-lg border border-violet-200 bg-violet-50 p-4 dark:border-violet-800 dark:bg-violet-950">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-violet-500" />
              <div>
                <p className="text-sm font-medium text-violet-800 dark:text-violet-200">
                  Analysing your project with AI…
                </p>
                <p className="text-xs text-violet-600 dark:text-violet-400">{analyzeStep}</p>
              </div>
            </div>
            <div className="mt-3 space-y-1.5">
              {[
                { label: 'Reading repository structure', delay: '' },
                { label: 'Detecting tech stack', delay: '[animation-delay:300ms]' },
                { label: 'Generating interview topics', delay: '[animation-delay:600ms]' },
                { label: 'Preparing sample questions', delay: '[animation-delay:900ms]' },
              ].map(({ label, delay }) => (
                <div
                  key={label}
                  className="flex items-center gap-2 text-xs text-violet-600 dark:text-violet-400"
                >
                  <div
                    className={`h-1.5 w-1.5 animate-pulse rounded-full bg-violet-400 dark:bg-violet-600 ${delay}`}
                  />
                  {label}
                </div>
              ))}
            </div>
          </div>
        )}

        {analyzeError && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
            {analyzeError}
          </div>
        )}

        {analysisResult && (
          <div className="mt-3">
            <AnalysisResults {...analysisResult} />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mb-4 w-full text-left">
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="border-border text-muted-foreground hover:border-primary/50 hover:text-foreground flex items-center gap-2 rounded-lg border border-dashed px-4 py-2.5 text-sm transition-colors"
        >
          <Github className="h-4 w-4" />
          Attach a GitHub project (optional)
        </button>
      ) : (
        <form
          onSubmit={handleAttach}
          className="border-border bg-card rounded-lg border p-4 text-left"
        >
          <p className="text-foreground mb-2 text-sm font-medium">Attach GitHub Project</p>
          <p className="text-muted-foreground mb-3 text-xs">
            Share a project repository so the AI interviewer can ask project-specific questions. You
            can also run an AI analysis for tailored interview prep.
          </p>
          <div className="flex gap-2">
            <input
              className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary flex-1 rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://github.com/owner/repo"
              required
            />
            <button
              type="submit"
              disabled={attaching}
              className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-60"
            >
              {attaching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Attach'}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setAttachError(null);
              }}
              className="border-border text-muted-foreground hover:bg-accent rounded-lg border px-3 py-2 text-sm"
            >
              Cancel
            </button>
          </div>
          {attachError && <p className="mt-2 text-xs text-red-500">{attachError}</p>}
        </form>
      )}
    </div>
  );
}

interface WelcomeViewProps {
  startButtonText: string;
  initialMode?: AppConfig['interviewMode'];
  initialAgentConfigId?: string;
  onStartCall: (mode: AppConfig['interviewMode'], agentConfigId?: string) => void;
}

export const WelcomeView = ({
  startButtonText,
  initialMode = 'general',
  initialAgentConfigId,
  onStartCall,
  ref,
}: React.ComponentProps<'div'> & WelcomeViewProps) => {
  const [selectedMode, setSelectedMode] = useState<AppConfig['interviewMode']>(initialMode);
  const [selectedAgentConfigId, setSelectedAgentConfigId] = useState<string | undefined>(initialAgentConfigId);
  const [connecting, setConnecting] = useState(false);
  const [attachedProject, setAttachedProject] = useState<AttachedProject | null>(null);

  const handleStart = () => {
    setConnecting(true);
    onStartCall(selectedMode, selectedAgentConfigId);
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
          <InterviewModeSelector
            mode={selectedMode}
            onModeChange={(mode, agentConfigId) => {
              setSelectedMode(mode);
              setSelectedAgentConfigId(agentConfigId);
            }}
          />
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
