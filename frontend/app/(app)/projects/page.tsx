'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle, BookOpen, Brain, ChevronRight, Code2, FileCode2,
  Github, Loader2, Plus, RefreshCw, Trash2, Zap, CheckCircle2,
  BarChart3, MessageSquare,
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

interface ParsedFunction {
  name: string;
  signature: string;
  startLine: number;
  docstring?: string;
  complexity: number;
  isAsync: boolean;
  isExported: boolean;
}

interface ParsedFile {
  path: string;
  language: string;
  functions: ParsedFunction[];
  classes: { name: string; methods: string[] }[];
  linesOfCode: number;
  totalComplexity: number;
}

interface SampleQuestion {
  file: string;
  functionName: string;
  question: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

interface Project {
  _id: string;
  owner: string;
  repo: string;
  repoUrl: string;
  analyzedAt: string;
  languages: string[];
  description: string;
  totalFunctions: number;
  totalFiles: number;
  architectureSummary: string;
  interviewTopics: string[];
  sampleQuestions: SampleQuestion[];
  status: 'analyzing' | 'done' | 'error';
  errorMessage?: string;
  files?: ParsedFile[];
}

const DIFFICULTY_STYLES: Record<string, string> = {
  easy: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400',
  medium: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
  hard: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400',
};

const LANG_STYLES: Record<string, string> = {
  typescript: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  javascript: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-950 dark:text-yellow-300',
  python: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300',
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: Project['status'] }) {
  if (status === 'analyzing') {
    return (
      <span className="flex items-center gap-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 px-2.5 py-0.5 text-xs font-medium text-blue-400">
        <Loader2 className="h-3 w-3 animate-spin" /> Analyzing…
      </span>
    );
  }
  if (status === 'error') {
    return (
      <span className="flex items-center gap-1.5 rounded-full bg-red-500/10 border border-red-500/20 px-2.5 py-0.5 text-xs font-medium text-red-400">
        <AlertCircle className="h-3 w-3" /> Error
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 text-xs font-medium text-emerald-400">
      <CheckCircle2 className="h-3 w-3" /> Ready
    </span>
  );
}

function FileTree({ files }: { files: ParsedFile[] }) {
  const [expandedFile, setExpandedFile] = useState<string | null>(null);
  if (!files?.length) return null;

  return (
    <div className="mt-4 space-y-1">
      <p className="text-muted-foreground mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
        <FileCode2 className="h-3 w-3" /> Analyzed Files ({files.length})
      </p>
      <div className="max-h-72 overflow-y-auto space-y-1 pr-1">
        {files.map((f) => (
          <div key={f.path} className="rounded-lg border border-border overflow-hidden">
            <button
              onClick={() => setExpandedFile(expandedFile === f.path ? null : f.path)}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-muted/40 transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <ChevronRight
                  className="h-3 w-3 shrink-0 text-muted-foreground transition-transform"
                  style={{ transform: expandedFile === f.path ? 'rotate(90deg)' : 'rotate(0deg)' }}
                />
                <span className="font-mono text-foreground truncate">{f.path}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0 pl-2">
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${LANG_STYLES[f.language] ?? 'bg-muted text-muted-foreground'}`}>
                  {f.language}
                </span>
                <span className="text-muted-foreground">{f.functions.length} fn</span>
                <span className="text-muted-foreground">{f.linesOfCode} LOC</span>
              </div>
            </button>

            <AnimatePresence initial={false}>
              {expandedFile === f.path && f.functions.length > 0 && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden border-t border-border bg-muted/20"
                >
                  <div className="p-2 space-y-1">
                    {f.functions.slice(0, 12).map((fn, i) => (
                      <div key={i} className="rounded-md bg-muted/50 px-2.5 py-1.5">
                        <div className="flex items-center gap-2">
                          <Code2 className="h-3 w-3 text-muted-foreground shrink-0" />
                          <span className="font-mono text-xs text-foreground font-semibold">{fn.name}()</span>
                          {fn.isAsync && <span className="text-[10px] text-blue-400 font-medium">async</span>}
                          {fn.isExported && <span className="text-[10px] text-violet-400 font-medium">export</span>}
                          <span className="ml-auto text-[10px] text-muted-foreground">
                            complexity: {fn.complexity}
                          </span>
                        </div>
                        {fn.docstring && (
                          <p className="mt-0.5 text-[11px] text-muted-foreground ml-5 line-clamp-1">{fn.docstring}</p>
                        )}
                        <p className="mt-0.5 font-mono text-[10px] text-muted-foreground/60 ml-5 line-clamp-1">{fn.signature}</p>
                      </div>
                    ))}
                    {f.functions.length > 12 && (
                      <p className="text-center text-xs text-muted-foreground py-1">+{f.functions.length - 12} more</p>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detailCache, setDetailCache] = useState<Record<string, Project>>({});
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ owner: '', repo: '' });
  const [submitting, setSubmitting] = useState(false);

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/github/projects');
      const data = await res.json();
      setProjects(data.projects ?? []);
    } catch {
      setError('Failed to load projects');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProjects(); }, []);

  // Poll for analyzing projects every 5s
  useEffect(() => {
    const analyzing = projects.filter((p) => p.status === 'analyzing');
    if (!analyzing.length) return;
    const timer = setTimeout(fetchProjects, 5000);
    return () => clearTimeout(timer);
  }, [projects]);

  const loadDetail = async (projectId: string) => {
    if (detailCache[projectId]) return;
    try {
      const res = await fetch(`/api/github/projects/${projectId}`);
      const data = await res.json();
      if (data.project) setDetailCache((prev) => ({ ...prev, [projectId]: data.project }));
    } catch { /* non-fatal */ }
  };

  const handleExpand = (projectId: string) => {
    if (expandedId === projectId) { setExpandedId(null); return; }
    setExpandedId(projectId);
    loadDetail(projectId);
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.owner || !form.repo) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/github/projects/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ owner: form.owner.trim(), repo: form.repo.trim() }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? 'Analysis failed'); return; }
      setShowForm(false);
      setForm({ owner: '', repo: '' });
      fetchProjects();
    } catch {
      setError('Failed to start analysis');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (projectId: string) => {
    if (!confirm('Delete this project analysis?')) return;
    await fetch(`/api/github/projects/${projectId}`, { method: 'DELETE' });
    fetchProjects();
  };

  const inputCls = 'border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none';

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-foreground text-3xl font-bold">Project Interviews</h1>
          <p className="text-muted-foreground mt-1">
            Analyze a GitHub repo. The AI will interview you specifically about your own code.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={fetchProjects} className="text-muted-foreground hover:bg-accent rounded-lg p-2" title="Refresh">
            <RefreshCw className="h-4 w-4" />
          </button>
          <button
            onClick={() => setShowForm(!showForm)}
            className="bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium"
          >
            <Plus className="h-4 w-4" /> Analyze Repo
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">{error}</div>
      )}

      {/* Add repo form */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="border-border bg-card mb-6 rounded-xl border p-6 shadow-sm"
          >
            <div className="flex items-center gap-2 mb-4">
              <Github className="h-5 w-5 text-foreground" />
              <h2 className="text-foreground text-lg font-semibold">Analyze a GitHub Repository</h2>
            </div>
            <p className="text-muted-foreground text-sm mb-4">
              VeriHire will fetch and parse your source files (JS, TS, Python), extract all functions and classes, 
              then generate interview questions specific to your codebase. Analysis runs in the background (~30-60s).
            </p>
            <form onSubmit={handleAnalyze} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-foreground mb-1 block text-sm font-medium">GitHub Owner / Username *</label>
                  <input className={inputCls} value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} placeholder="e.g. vivek-yadav" required />
                </div>
                <div>
                  <label className="text-foreground mb-1 block text-sm font-medium">Repository Name *</label>
                  <input className={inputCls} value={form.repo} onChange={(e) => setForm({ ...form, repo: e.target.value })} placeholder="e.g. my-project" required />
                </div>
              </div>
              <div className="flex gap-3">
                <button type="submit" disabled={submitting} className="bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-60">
                  {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Starting…</> : <><Zap className="h-4 w-4" /> Start Analysis</>}
                </button>
                <button type="button" onClick={() => setShowForm(false)} className="border-border text-foreground hover:bg-accent rounded-lg border px-4 py-2 text-sm font-medium">Cancel</button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Projects list */}
      {loading ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <div key={i} className="border-border bg-card rounded-xl border p-5 animate-pulse">
              <div className="h-5 w-48 rounded bg-muted mb-2" />
              <div className="h-3 w-full rounded bg-muted/60" />
            </div>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="border-border bg-card rounded-xl border border-dashed p-16 text-center">
          <Github className="text-muted-foreground/30 mx-auto mb-4 h-14 w-14" />
          <p className="text-foreground font-semibold mb-1">No projects analyzed yet</p>
          <p className="text-muted-foreground text-sm mb-4">Submit a public GitHub repo and the AI will interview you on your own code.</p>
          <button onClick={() => setShowForm(true)} className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium">
            <Plus className="h-4 w-4" /> Analyze your first repo
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map((p) => {
            const detail = detailCache[p._id];
            const isOpen = expandedId === p._id;

            return (
              <div key={p._id} className="border-border bg-card rounded-xl border shadow-sm overflow-hidden">
                {/* Card header */}
                <div className="flex items-start justify-between p-5">
                  <button
                    className="flex flex-1 items-start gap-3 text-left"
                    onClick={() => handleExpand(p._id)}
                    disabled={p.status !== 'done'}
                  >
                    <span className="mt-0.5 text-muted-foreground transition-transform duration-200 shrink-0" style={{ transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)' }}>
                      <ChevronRight className="h-4 w-4" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={p.repoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-1.5 font-semibold text-foreground hover:underline"
                        >
                          <Github className="h-4 w-4 shrink-0" />
                          {p.owner}/{p.repo}
                        </a>
                        <StatusBadge status={p.status} />
                        {p.languages.map((l) => (
                          <span key={l} className={`rounded-full px-2 py-0.5 text-xs font-medium ${LANG_STYLES[l] ?? 'bg-muted text-muted-foreground'}`}>{l}</span>
                        ))}
                      </div>
                      {p.description && <p className="text-muted-foreground mt-1 text-sm">{p.description}</p>}
                      {p.status === 'done' && (
                        <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1"><FileCode2 className="h-3 w-3" />{p.totalFiles} files</span>
                          <span className="flex items-center gap-1"><Code2 className="h-3 w-3" />{p.totalFunctions} functions</span>
                          <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3" />{p.sampleQuestions?.length ?? 0} sample questions</span>
                        </div>
                      )}
                      {p.status === 'error' && (
                        <p className="mt-1 text-xs text-red-500">{p.errorMessage}</p>
                      )}
                      {p.status === 'analyzing' && (
                        <p className="mt-1 text-xs text-blue-400">Fetching and parsing source files… refresh in a moment.</p>
                      )}
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-2 pl-4">
                    {p.status === 'done' && (
                      <a
                        href={`/interviews?projectId=${p._id}&repo=${encodeURIComponent(p.repo)}`}
                        className="flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20 transition-colors"
                      >
                        <Brain className="h-3.5 w-3.5" /> Interview me
                      </a>
                    )}
                    {p.status === 'analyzing' && (
                      <button onClick={() => fetchProjects()} className="text-muted-foreground hover:bg-accent rounded-lg p-2" title="Refresh status">
                        <RefreshCw className="h-4 w-4" />
                      </button>
                    )}
                    <button onClick={() => handleDelete(p._id)} className="text-muted-foreground rounded-lg p-2 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Expanded detail */}
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      key="detail"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="border-t border-border px-5 pb-5 pt-4">
                        {/* Architecture summary */}
                        {p.architectureSummary && (
                          <div className="mb-4 rounded-lg bg-muted/40 p-3">
                            <p className="text-xs font-semibold text-foreground mb-1 flex items-center gap-1.5">
                              <BarChart3 className="h-3.5 w-3.5 text-primary" /> Architecture Summary
                            </p>
                            <p className="text-sm text-muted-foreground">{p.architectureSummary}</p>
                          </div>
                        )}

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          {/* Interview topics */}
                          {p.interviewTopics?.length > 0 && (
                            <div>
                              <p className="text-xs font-semibold text-foreground mb-2 flex items-center gap-1.5">
                                <BookOpen className="h-3.5 w-3.5 text-primary" /> Interview Topics
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {p.interviewTopics.map((t) => (
                                  <span key={t} className="bg-primary/10 text-primary rounded-md px-2 py-0.5 text-xs">{t}</span>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Sample questions */}
                          {p.sampleQuestions?.length > 0 && (
                            <div>
                              <p className="text-xs font-semibold text-foreground mb-2 flex items-center gap-1.5">
                                <MessageSquare className="h-3.5 w-3.5 text-primary" /> Sample Questions
                              </p>
                              <div className="space-y-1.5">
                                {p.sampleQuestions.slice(0, 3).map((q, i) => (
                                  <div key={i} className="rounded-lg bg-muted/40 px-3 py-2 text-xs">
                                    <div className="flex items-center gap-1.5 mb-0.5">
                                      <span className="font-mono text-muted-foreground">{q.functionName}()</span>
                                      <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${DIFFICULTY_STYLES[q.difficulty]}`}>{q.difficulty}</span>
                                    </div>
                                    <p className="text-foreground">{q.question}</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* File tree */}
                        {detail?.files ? (
                          <FileTree files={detail.files} />
                        ) : (
                          <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
                            <Loader2 className="h-3 w-3 animate-spin" /> Loading file details…
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
