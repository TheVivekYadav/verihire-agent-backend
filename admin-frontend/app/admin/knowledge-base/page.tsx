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
    if (ct === 'github_repo') return <Github className="text-foreground h-4 w-4" />;
    if (ct === 'book') return <BookOpen className="h-4 w-4 text-amber-500" />;
    return <BookOpen className="h-4 w-4 text-blue-500" />;
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-foreground text-3xl font-bold">Knowledge Base</h1>
          <p className="text-muted-foreground mt-1">
            Add YouTube transcripts, book excerpts, text articles, and GitHub repo content. Entries
            are indexed into the vector store so the AI interviewer can retrieve relevant context
            during sessions.
          </p>
        </div>
        <button
          onClick={() => {
            setForm(EMPTY_FORM);
            setShowForm(true);
          }}
          className="bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium"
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
        <div className="border-border bg-card mb-6 rounded-xl border p-6">
          <h2 className="text-foreground mb-4 text-lg font-semibold">Add Knowledge Base Entry</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-foreground mb-1 block text-sm font-medium">
                Interview Type *
              </label>
              <select
                className="border-border bg-background text-foreground focus:ring-primary w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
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
                <p className="text-muted-foreground mt-1 text-xs">
                  No interview types found.{' '}
                  <a href="/admin/interview-types" className="underline">
                    Create one first.
                  </a>
                </p>
              )}
            </div>
            <div>
              <label className="text-foreground mb-1 block text-sm font-medium">
                Content Type *
              </label>
              <select
                className="border-border bg-background text-foreground focus:ring-primary rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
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
              <label className="text-foreground mb-1 block text-sm font-medium">Title *</label>
              <input
                className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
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
              <label className="text-foreground mb-1 block text-sm font-medium">
                Source URL <span className="text-muted-foreground font-normal">(optional)</span>
              </label>
              <input
                className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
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
              <label className="text-foreground mb-1 block text-sm font-medium">Content *</label>
              <p className="text-muted-foreground mb-1 text-xs">
                {form.contentType === 'youtube_transcript'
                  ? 'Paste the full transcript text here.'
                  : form.contentType === 'github_repo'
                    ? 'Paste relevant README sections, code snippets, or architecture notes here.'
                    : form.contentType === 'book'
                      ? 'Paste the book excerpt or chapter summary here.'
                      : 'Paste the article or reference text here.'}
              </p>
              <textarea
                className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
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
                className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-60"
              >
                {saving ? 'Indexing…' : 'Add to Knowledge Base'}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="border-border text-foreground hover:bg-accent rounded-lg border px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filter */}
      <div className="mb-4 flex items-center gap-3">
        <label className="text-foreground text-sm font-medium">Filter by type:</label>
        <select
          className="border-border bg-background text-foreground focus:ring-primary rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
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
        <div className="border-border bg-card rounded-xl border border-dashed p-12 text-center">
          <p className="text-muted-foreground">
            No knowledge base entries yet. Add one to get started.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {entries.map((e) => (
            <div
              key={e.id}
              className="border-border bg-card flex items-start justify-between rounded-xl border p-5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {contentTypeIcon(e.contentType)}
                  <p className="text-foreground truncate font-semibold">{e.title}</p>
                  <span className="bg-muted text-muted-foreground shrink-0 rounded-full px-2 py-0.5 text-xs">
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
                <p className="text-muted-foreground mt-1 line-clamp-2 text-sm">
                  {e.content.slice(0, 200)}
                  {e.content.length > 200 ? '…' : ''}
                </p>
                <p className="text-muted-foreground mt-1 text-xs">
                  {types.find((t) => t.id === e.interviewTypeId)?.name ?? e.interviewTypeId} · Added{' '}
                  {new Date(e.createdAt).toLocaleDateString()}
                </p>
              </div>
              <button
                onClick={() => handleDelete(e.id)}
                className="text-muted-foreground ml-4 shrink-0 rounded-lg p-2 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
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
