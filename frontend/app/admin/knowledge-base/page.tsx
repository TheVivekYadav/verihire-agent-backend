'use client';

import { useEffect, useState } from 'react';
import { BookOpen, Github, Plus, Trash2, Youtube } from 'lucide-react';

interface InterviewType {
  id: string;
  name: string;
}

interface KnowledgeBaseEntry {
  id: string;
  interviewTypeId: string;
  title: string;
  contentType: 'youtube_transcript' | 'text' | 'github_repo' | 'book';
  content: string;
  sourceUrl?: string;
  createdAt: string;
}

const CONTENT_TYPE_LABELS: Record<KnowledgeBaseEntry['contentType'], string> = {
  youtube_transcript: 'YouTube Transcript',
  text: 'Text / Article',
  github_repo: 'GitHub Repo',
  book: 'Book Excerpt',
};

const EMPTY_FORM = {
  interviewTypeId: '',
  title: '',
  contentType: 'text' as KnowledgeBaseEntry['contentType'],
  content: '',
  sourceUrl: '',
};

export default function KnowledgeBasePage() {
  const [entries, setEntries] = useState<KnowledgeBaseEntry[]>([]);
  const [types, setTypes] = useState<InterviewType[]>([]);
  const [filterTypeId, setFilterTypeId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const fetchData = () => {
    setLoading(true);
    const entryUrl = filterTypeId
      ? `/api/admin/knowledge-base?interviewTypeId=${filterTypeId}`
      : '/api/admin/knowledge-base';
    Promise.all([
      fetch(entryUrl).then((r) => r.json()),
      fetch('/api/admin/interview-types').then((r) => r.json()),
    ])
      .then(([entriesData, typesData]) => {
        setEntries(entriesData.entries ?? []);
        setTypes(typesData.interviewTypes ?? []);
      })
      .catch(() => setError('Failed to load data'))
      .finally(() => setLoading(false));
  };

  useEffect(fetchData, [filterTypeId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const r = await fetch('/api/admin/knowledge-base', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          interviewTypeId: form.interviewTypeId,
          title: form.title,
          contentType: form.contentType,
          content: form.content,
          sourceUrl: form.sourceUrl || undefined,
        }),
      });
      if (!r.ok) {
        const d = await r.json();
        setError(d.error ?? 'Save failed');
      } else {
        setShowForm(false);
        setForm(EMPTY_FORM);
        fetchData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this knowledge base entry?')) return;
    const r = await fetch(`/api/admin/knowledge-base/${id}`, { method: 'DELETE' });
    if (r.ok) fetchData();
    else setError('Delete failed');
  };

  const contentTypeIcon = (ct: KnowledgeBaseEntry['contentType']) => {
    if (ct === 'youtube_transcript') return <Youtube className="h-4 w-4 text-red-500" />;
    if (ct === 'github_repo') return <Github className="h-4 w-4 text-foreground" />;
    if (ct === 'book') return <BookOpen className="h-4 w-4 text-amber-500" />;
    return <BookOpen className="h-4 w-4 text-blue-500" />;
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Knowledge Base</h1>
          <p className="mt-1 text-muted-foreground">
            Add YouTube transcripts, book excerpts, text articles, and GitHub repo content.
            Entries are indexed into the vector store so the AI interviewer can retrieve
            relevant context during sessions.
          </p>
        </div>
        <button
          onClick={() => {
            setForm(EMPTY_FORM);
            setShowForm(true);
          }}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          Add Entry
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Add entry form */}
      {showForm && (
        <div className="mb-6 rounded-xl border border-border bg-card p-6">
          <h2 className="mb-4 text-lg font-semibold text-foreground">Add Knowledge Base Entry</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">
                Interview Type *
              </label>
              <select
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                value={form.interviewTypeId}
                onChange={(e) => setForm({ ...form, interviewTypeId: e.target.value })}
                required
              >
                <option value="">Select an interview type…</option>
                {types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              {types.length === 0 && (
                <p className="mt-1 text-xs text-muted-foreground">
                  No interview types found.{' '}
                  <a href="/admin/interview-types" className="underline">
                    Create one first.
                  </a>
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">
                Content Type *
              </label>
              <select
                className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                value={form.contentType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    contentType: e.target.value as KnowledgeBaseEntry['contentType'],
                  })
                }
              >
                {Object.entries(CONTENT_TYPE_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">Title *</label>
              <input
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder={
                  form.contentType === 'youtube_transcript'
                    ? 'e.g. "OS Concepts - Process Scheduling (MIT OCW)"'
                    : form.contentType === 'github_repo'
                      ? 'e.g. "torvalds/linux – Scheduler implementation"'
                      : 'Title of this material'
                }
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">
                Source URL{' '}
                <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <input
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                value={form.sourceUrl}
                onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
                placeholder={
                  form.contentType === 'youtube_transcript'
                    ? 'https://www.youtube.com/watch?v=…'
                    : form.contentType === 'github_repo'
                      ? 'https://github.com/owner/repo'
                      : 'https://…'
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">Content *</label>
              <p className="mb-1 text-xs text-muted-foreground">
                {form.contentType === 'youtube_transcript'
                  ? 'Paste the full transcript text here.'
                  : form.contentType === 'github_repo'
                    ? 'Paste relevant README sections, code snippets, or architecture notes here.'
                    : form.contentType === 'book'
                      ? 'Paste the book excerpt or chapter summary here.'
                      : 'Paste the article or reference text here.'}
              </p>
              <textarea
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                rows={8}
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                placeholder="Paste content here…"
                required
              />
            </div>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                {saving ? 'Indexing…' : 'Add to Knowledge Base'}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-accent"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filter */}
      <div className="mb-4 flex items-center gap-3">
        <label className="text-sm font-medium text-foreground">Filter by type:</label>
        <select
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          value={filterTypeId}
          onChange={(e) => setFilterTypeId(e.target.value)}
        >
          <option value="">All types</option>
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>

      {/* Entries list */}
      {loading ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
          <p className="text-muted-foreground">
            No knowledge base entries yet. Add one to get started.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {entries.map((e) => (
            <div
              key={e.id}
              className="flex items-start justify-between rounded-xl border border-border bg-card p-5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {contentTypeIcon(e.contentType)}
                  <p className="truncate font-semibold text-foreground">{e.title}</p>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                    {CONTENT_TYPE_LABELS[e.contentType]}
                  </span>
                </div>
                {e.sourceUrl && (
                  <a
                    href={e.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 block truncate text-xs text-blue-500 hover:underline"
                  >
                    {e.sourceUrl}
                  </a>
                )}
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                  {e.content.slice(0, 200)}
                  {e.content.length > 200 ? '…' : ''}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {types.find((t) => t.id === e.interviewTypeId)?.name ?? e.interviewTypeId} · Added{' '}
                  {new Date(e.createdAt).toLocaleDateString()}
                </p>
              </div>
              <button
                onClick={() => handleDelete(e.id)}
                className="ml-4 shrink-0 rounded-lg p-2 text-muted-foreground hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                title="Delete"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
