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
    <div className="border-border bg-card rounded-xl border p-6 shadow-sm">
      <h2 className="text-foreground mb-1 flex items-center gap-2 text-lg font-semibold">
        <Github className="h-5 w-5" />
        GitHub Project Interview
      </h2>
      <p className="text-muted-foreground mb-6 text-sm">
        Enter your GitHub username to load your repositories. Pick a project and the AI will conduct
        a tailored technical interview based on that codebase.
      </p>

      {/* ── Step 1: username input ─────────────────────────────── */}
      {step === 'input' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Github className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchRepos()}
                placeholder="GitHub username (e.g. torvalds)"
                className="border-input bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary/40 w-full rounded-lg border py-2.5 pr-4 pl-9 text-sm focus:ring-2 focus:outline-none"
              />
            </div>
            <button
              onClick={fetchRepos}
              disabled={loading || !username.trim()}
              className="bg-primary text-primary-foreground flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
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
          <div className="bg-muted/50 flex items-center gap-3 rounded-xl px-4 py-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={profile.avatar_url} alt={profile.login} className="h-10 w-10 rounded-full" />
            <div className="min-w-0 flex-1">
              <p className="text-foreground font-semibold">{profile.name ?? profile.login}</p>
              <p className="text-muted-foreground truncate text-sm">
                @{profile.login} · {profile.public_repos} public repos
              </p>
            </div>
            <button
              onClick={reset}
              className="text-muted-foreground hover:text-foreground text-xs underline"
            >
              Change
            </button>
          </div>

          <p className="text-foreground text-sm font-medium">
            Select a repository to interview on:
          </p>

          <ul className="space-y-2">
            {repos.map((repo) => (
              <li key={repo.name}>
                <button
                  onClick={() => analyzeRepo(repo)}
                  className="group border-border bg-background hover:border-primary/50 hover:bg-muted/40 w-full rounded-xl border px-4 py-3 text-left transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-foreground group-hover:text-primary font-semibold">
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
                        <p className="text-muted-foreground mt-0.5 truncate text-sm">
                          {repo.description}
                        </p>
                      )}
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        {repo.language && (
                          <span className="text-muted-foreground flex items-center gap-1 text-xs">
                            <Code2 className="h-3 w-3" />
                            {repo.language}
                          </span>
                        )}
                        {repo.stargazers_count > 0 && (
                          <span className="text-muted-foreground flex items-center gap-1 text-xs">
                            <Star className="h-3 w-3" />
                            {repo.stargazers_count}
                          </span>
                        )}
                        {repo.topics?.slice(0, 3).map((t) => (
                          <span
                            key={t}
                            className="bg-secondary text-secondary-foreground flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
                          >
                            <Tag className="h-2.5 w-2.5" />
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                    <ChevronRight className="text-muted-foreground group-hover:text-primary mt-1 h-4 w-4 flex-shrink-0" />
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
          <Loader2 className="text-primary h-8 w-8 animate-spin" />
          <p className="text-muted-foreground text-sm">
            Analysing <strong>{selectedRepo?.name}</strong>…
          </p>
        </div>
      )}

      {/* ── Step 4: ready ─────────────────────────────────────── */}
      {step === 'ready' && repoContext && selectedRepo && (
        <div className="space-y-5">
          {/* Repo summary */}
          <div className="border-border bg-muted/40 rounded-xl border p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-foreground text-base font-bold">{repoContext.repoName}</h3>
                {repoContext.description && (
                  <p className="text-muted-foreground mt-0.5 text-sm">{repoContext.description}</p>
                )}
              </div>
              <a
                href={repoContext.repoUrl}
                target="_blank"
                rel="noreferrer"
                className="text-muted-foreground hover:text-foreground flex-shrink-0"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {repoContext.primaryLanguage !== 'Unknown' && (
                <span className="text-muted-foreground flex items-center gap-1 text-xs">
                  <Code2 className="h-3.5 w-3.5" />
                  {repoContext.primaryLanguage}
                </span>
              )}
              {repoContext.stars > 0 && (
                <span className="text-muted-foreground flex items-center gap-1 text-xs">
                  <Star className="h-3.5 w-3.5" />
                  {repoContext.stars}
                </span>
              )}
            </div>

            {repoContext.interviewFocus.length > 0 && (
              <div className="mt-4">
                <p className="text-muted-foreground mb-2 text-xs font-semibold tracking-wider uppercase">
                  Interview will cover
                </p>
                <ul className="space-y-1">
                  {repoContext.interviewFocus.map((focus, i) => (
                    <li key={i} className="text-foreground flex items-center gap-2 text-sm">
                      <span className="bg-primary h-1.5 w-1.5 rounded-full" />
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
              className="bg-primary text-primary-foreground flex flex-1 items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold shadow-sm transition-opacity hover:opacity-90"
            >
              <Mic className="h-4 w-4" />
              Start Project Interview
            </a>
            <button
              onClick={() => setStep('repos')}
              className="border-border bg-background text-foreground hover:bg-muted flex items-center justify-center gap-2 rounded-lg border px-5 py-3 text-sm font-medium transition-colors"
            >
              Choose a Different Repo
            </button>
          </div>

          <button
            onClick={reset}
            className="text-muted-foreground hover:text-foreground text-xs underline"
          >
            Start over
          </button>
        </div>
      )}
    </div>
  );
}
