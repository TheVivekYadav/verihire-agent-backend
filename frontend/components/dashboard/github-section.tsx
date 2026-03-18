'use client';

import { useState } from 'react';
import {
  AlertCircle,
  ChevronRight,
  Code2,
  ExternalLink,
  Github,
  Loader2,
  Mic,
  Search,
  Star,
  Tag,
} from 'lucide-react';

interface GitHubRepo {
  name: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  html_url: string;
  topics: string[];
}

interface GitHubProfile {
  login: string;
  name: string | null;
  avatar_url: string;
  public_repos: number;
  bio: string | null;
}

interface RepoContext {
  repoName: string;
  repoUrl: string;
  description: string;
  primaryLanguage: string;
  stars: number;
  topics: string[];
  interviewFocus: string[];
}

type Step = 'input' | 'repos' | 'analyze' | 'ready';

export function GitHubSection() {
  const [username, setUsername] = useState('');
  const [step, setStep] = useState<Step>('input');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<GitHubProfile | null>(null);
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [selectedRepo, setSelectedRepo] = useState<GitHubRepo | null>(null);
  const [repoContext, setRepoContext] = useState<RepoContext | null>(null);

  const fetchRepos = async () => {
    if (!username.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/github/repos/${encodeURIComponent(username.trim())}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? 'Failed to fetch GitHub repositories');
      }
      setProfile(data.profile as GitHubProfile);
      setRepos(data.repos as GitHubRepo[]);
      setStep('repos');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const analyzeRepo = async (repo: GitHubRepo) => {
    setSelectedRepo(repo);
    setLoading(true);
    setError(null);
    setStep('analyze');
    try {
      const res = await fetch(
        `/api/github/analyze/${encodeURIComponent(username.trim())}/${encodeURIComponent(repo.name)}`
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? 'Failed to analyse repository');
      }
      setRepoContext(data.context as RepoContext);
      setStep('ready');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setStep('repos');
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setStep('input');
    setUsername('');
    setProfile(null);
    setRepos([]);
    setSelectedRepo(null);
    setRepoContext(null);
    setError(null);
  };

  return (
    <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
      <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold text-foreground">
        <Github className="h-5 w-5" />
        GitHub Project Interview
      </h2>
      <p className="mb-6 text-sm text-muted-foreground">
        Enter your GitHub username to load your repositories. Pick a project and the AI will
        conduct a tailored technical interview based on that codebase.
      </p>

      {/* ── Step 1: username input ─────────────────────────────── */}
      {step === 'input' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Github className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchRepos()}
                placeholder="GitHub username (e.g. torvalds)"
                className="w-full rounded-lg border border-input bg-background py-2.5 pr-4 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
            <button
              onClick={fetchRepos}
              disabled={loading || !username.trim()}
              className="flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Load Repos
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-600">
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              {error}
            </div>
          )}
        </div>
      )}

      {/* ── Step 2: repo list ──────────────────────────────────── */}
      {step === 'repos' && profile && (
        <div className="space-y-4">
          {/* Profile summary */}
          <div className="flex items-center gap-3 rounded-xl bg-muted/50 px-4 py-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={profile.avatar_url}
              alt={profile.login}
              className="h-10 w-10 rounded-full"
            />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-foreground">{profile.name ?? profile.login}</p>
              <p className="truncate text-sm text-muted-foreground">
                @{profile.login} · {profile.public_repos} public repos
              </p>
            </div>
            <button
              onClick={reset}
              className="text-xs text-muted-foreground underline hover:text-foreground"
            >
              Change
            </button>
          </div>

          <p className="text-sm font-medium text-foreground">Select a repository to interview on:</p>

          <ul className="space-y-2">
            {repos.map((repo) => (
              <li key={repo.name}>
                <button
                  onClick={() => analyzeRepo(repo)}
                  className="group w-full rounded-xl border border-border bg-background px-4 py-3 text-left transition-all hover:border-primary/50 hover:bg-muted/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground group-hover:text-primary">
                          {repo.name}
                        </span>
                        <a
                          href={repo.html_url}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                      {repo.description && (
                        <p className="mt-0.5 truncate text-sm text-muted-foreground">
                          {repo.description}
                        </p>
                      )}
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        {repo.language && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Code2 className="h-3 w-3" />
                            {repo.language}
                          </span>
                        )}
                        {repo.stargazers_count > 0 && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Star className="h-3 w-3" />
                            {repo.stargazers_count}
                          </span>
                        )}
                        {repo.topics?.slice(0, 3).map((t) => (
                          <span
                            key={t}
                            className="flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground"
                          >
                            <Tag className="h-2.5 w-2.5" />
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                    <ChevronRight className="mt-1 h-4 w-4 flex-shrink-0 text-muted-foreground group-hover:text-primary" />
                  </div>
                </button>
              </li>
            ))}
          </ul>

          {error && (
            <div className="flex items-start gap-2 rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-600">
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              {error}
            </div>
          )}
        </div>
      )}

      {/* ── Step 3: analysing ──────────────────────────────────── */}
      {step === 'analyze' && (
        <div className="flex h-40 flex-col items-center justify-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">
            Analysing <strong>{selectedRepo?.name}</strong>…
          </p>
        </div>
      )}

      {/* ── Step 4: ready ─────────────────────────────────────── */}
      {step === 'ready' && repoContext && selectedRepo && (
        <div className="space-y-5">
          {/* Repo summary */}
          <div className="rounded-xl border border-border bg-muted/40 p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-foreground">{repoContext.repoName}</h3>
                {repoContext.description && (
                  <p className="mt-0.5 text-sm text-muted-foreground">{repoContext.description}</p>
                )}
              </div>
              <a
                href={repoContext.repoUrl}
                target="_blank"
                rel="noreferrer"
                className="flex-shrink-0 text-muted-foreground hover:text-foreground"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {repoContext.primaryLanguage !== 'Unknown' && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Code2 className="h-3.5 w-3.5" />
                  {repoContext.primaryLanguage}
                </span>
              )}
              {repoContext.stars > 0 && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Star className="h-3.5 w-3.5" />
                  {repoContext.stars}
                </span>
              )}
            </div>

            {repoContext.interviewFocus.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Interview will cover
                </p>
                <ul className="space-y-1">
                  {repoContext.interviewFocus.map((focus, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm text-foreground">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                      {focus}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <a
              href={`/interview?github=${encodeURIComponent(username)}/${encodeURIComponent(repoContext.repoName)}`}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
            >
              <Mic className="h-4 w-4" />
              Start Project Interview
            </a>
            <button
              onClick={() => setStep('repos')}
              className="flex items-center justify-center gap-2 rounded-lg border border-border bg-background px-5 py-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              Choose a Different Repo
            </button>
          </div>

          <button
            onClick={reset}
            className="text-xs text-muted-foreground underline hover:text-foreground"
          >
            Start over
          </button>
        </div>
      )}
    </div>
  );
}
