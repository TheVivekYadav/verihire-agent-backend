'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, ChevronDown, ChevronRight, Github, Plus, Trash2, Youtube } from 'lucide-react';
import { useSearchParams } from 'next/navigation';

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

function contentTypeIcon(ct: KnowledgeBaseEntry['contentType']) {
  if (ct === 'youtube_transcript') return <Youtube className="h-4 w-4 text-red-500 shrink-0" />;
  if (ct === 'github_repo') return <Github className="h-4 w-4 text-foreground shrink-0" />;
  if (ct === 'book') return <BookOpen className="h-4 w-4 text-amber-500 shrink-0" />;
  return <BookOpen className="h-4 w-4 text-blue-500 shrink-0" />;
}

export default function KnowledgeBasePage() {
  const searchParams = useSearchParams();
  const preselectedTypeId = searchParams.get('type') ?? '';
  const shouldOpenForm = searchParams.get('add') === '1';

  const [entries, setEntries] = useState<KnowledgeBaseEntry[]>([]);
  const [types, setTypes] = useState<InterviewType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM, interviewTypeId: preselectedTypeId });
  const [saving, setSaving] = useState(false);
  // Expanded group state — keyed by interview type id
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const formRef = useRef<HTMLDivElement>(null);

  const fetchData = () => {
    setLoading(true);
    Promise.all([
      fetch('/api/admin/knowledge-base').then((r) => r.json()),
      fetch('/api/admin/interview-types').then((r) => r.json()),
    ])
      .then(([entriesData, typesData]) => {
        const allEntries: KnowledgeBaseEntry[] = entriesData.entries ?? [];
        const allTypes: InterviewType[] = typesData.interviewTypes ?? [];
        setEntries(allEntries);
        setTypes(allTypes);
        // Auto-expand the preselected type group
        if (preselectedTypeId) {
          setExpandedGroups(new Set([preselectedTypeId]));
        } else {
          // Expand all groups by default
          setExpandedGroups(new Set(allTypes.map((t) => t.id)));
        }
      })
      .catch(() => setError('Failed to load data'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Auto-open form if ?add=1 is in URL
  useEffect(() => {
    if (shouldOpenForm && types.length > 0) {
      setForm({ ...EMPTY_FORM, interviewTypeId: preselectedTypeId });
      setShowForm(true);
      setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    }
  }, [shouldOpenForm, types.length]);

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
        // Auto-expand the group we just added to
        if (form.interviewTypeId) {
          setExpandedGroups((prev) => new Set([...prev, form.interviewTypeId]));
        }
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

  const toggleGroup = (typeId: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(typeId)) next.delete(typeId);
      else next.add(typeId);
      return next;
    });
  };

  const inputCls = 'border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none';

  // Group entries by interview type, including types with zero entries
  const grouped = types.map((t) => ({
    type: t,
    entries: entries.filter((e) => e.interviewTypeId === t.id),
  }));
  // Also catch entries with no matching type
  const orphanedEntries = entries.filter((e) => !types.find((t) => t.id === e.interviewTypeId));

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-foreground text-3xl font-bold">Knowledge Base</h1>
          <p className="text-muted-foreground mt-1">
            Entries are indexed into the vector store so the AI can retrieve relevant context during sessions.
            Organised by interview type.
          </p>
        </div>
        <button
          onClick={() => { setForm(EMPTY_FORM); setShowForm(true); setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth' }), 100); }}
          className="bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium"
        >
          <Plus className="h-4 w-4" /> Add Entry
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">{error}</div>
      )}

      {/* Add entry form */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            ref={formRef}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="border-border bg-card mb-6 rounded-xl border p-6 shadow-sm"
          >
            <h2 className="text-foreground mb-4 text-lg font-semibold">Add Knowledge Base Entry</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-foreground mb-1 block text-sm font-medium">Interview Type *</label>
                  <select className={inputCls} value={form.interviewTypeId} onChange={(e) => setForm({ ...form, interviewTypeId: e.target.value })} required>
                    <option value="">Select an interview type…</option>
                    {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                  {types.length === 0 && (
                    <p className="text-muted-foreground mt-1 text-xs">No interview types. <a href="/admin/interview-types" className="underline">Create one first.</a></p>
                  )}
                </div>
                <div>
                  <label className="text-foreground mb-1 block text-sm font-medium">Content Type *</label>
                  <select className={inputCls} value={form.contentType} onChange={(e) => setForm({ ...form, contentType: e.target.value as KnowledgeBaseEntry['contentType'] })}>
                    {Object.entries(CONTENT_TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-foreground mb-1 block text-sm font-medium">Title *</label>
                <input className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. OS Concepts - Process Scheduling" required />
              </div>
              <div>
                <label className="text-foreground mb-1 block text-sm font-medium">Source URL <span className="text-muted-foreground font-normal">(optional)</span></label>
                <input className={inputCls} value={form.sourceUrl} onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })} placeholder="https://…" />
              </div>
              <div>
                <label className="text-foreground mb-1 block text-sm font-medium">Content *</label>
                <p className="text-muted-foreground mb-1 text-xs">
                  {form.contentType === 'youtube_transcript' ? 'Paste the full transcript.' :
                    form.contentType === 'github_repo' ? 'Paste README sections, code, or architecture notes.' :
                      form.contentType === 'book' ? 'Paste the book excerpt or chapter summary.' :
                        'Paste the article or reference text.'}
                </p>
                <textarea className={inputCls} rows={8} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder="Paste content here…" required />
              </div>
              <div className="flex gap-3">
                <button type="submit" disabled={saving} className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-60">
                  {saving ? 'Indexing…' : 'Add to Knowledge Base'}
                </button>
                <button type="button" onClick={() => setShowForm(false)} className="border-border text-foreground hover:bg-accent rounded-lg border px-4 py-2 text-sm font-medium">Cancel</button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Grouped list */}
      {loading ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="border-border bg-card rounded-xl border p-4 animate-pulse">
              <div className="h-5 w-40 rounded bg-muted mb-3" />
              {[0, 1].map((j) => <div key={j} className="h-3 w-full rounded bg-muted/60 mb-2" />)}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(({ type, entries: groupEntries }) => (
            <div key={type.id} className="border-border bg-card rounded-xl border shadow-sm overflow-hidden">
              {/* Group header */}
              <button
                className="flex w-full items-center justify-between px-5 py-4 text-left hover:bg-muted/30 transition-colors"
                onClick={() => toggleGroup(type.id)}
              >
                <div className="flex items-center gap-3">
                  <span className="text-muted-foreground transition-transform duration-200" style={{ transform: expandedGroups.has(type.id) ? 'rotate(90deg)' : 'rotate(0)' }}>
                    <ChevronRight className="h-4 w-4" />
                  </span>
                  <span className="text-foreground font-semibold">{type.name}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    groupEntries.length === 0
                      ? 'bg-muted text-muted-foreground'
                      : 'bg-primary/10 text-primary'
                  }`}>
                    {groupEntries.length} {groupEntries.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setForm({ ...EMPTY_FORM, interviewTypeId: type.id });
                    setShowForm(true);
                    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
                  }}
                  className="flex items-center gap-1 rounded-lg border border-dashed border-border px-2.5 py-1 text-xs text-muted-foreground hover:border-primary hover:text-primary transition-colors"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              </button>

              {/* Group entries */}
              <AnimatePresence initial={false}>
                {expandedGroups.has(type.id) && (
                  <motion.div
                    key="entries"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    {groupEntries.length === 0 ? (
                      <div className="border-t border-border px-5 py-6 text-center">
                        <p className="text-muted-foreground text-sm">No entries for this interview type yet.</p>
                        <button
                          onClick={() => { setForm({ ...EMPTY_FORM, interviewTypeId: type.id }); setShowForm(true); setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth' }), 100); }}
                          className="mt-2 text-primary text-sm hover:underline"
                        >
                          + Add the first entry →
                        </button>
                      </div>
                    ) : (
                      <div className="border-t border-border divide-y divide-border">
                        {groupEntries.map((e) => (
                          <div key={e.id} className="flex items-start justify-between px-5 py-4 hover:bg-muted/20 transition-colors">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                {contentTypeIcon(e.contentType)}
                                <p className="text-foreground truncate font-semibold text-sm">{e.title}</p>
                                <span className="bg-muted text-muted-foreground shrink-0 rounded-full px-2 py-0.5 text-xs">
                                  {CONTENT_TYPE_LABELS[e.contentType]}
                                </span>
                              </div>
                              {e.sourceUrl && (
                                <a href={e.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-1 block truncate text-xs text-blue-500 hover:underline ml-6">
                                  {e.sourceUrl}
                                </a>
                              )}
                              <p className="text-muted-foreground mt-1 line-clamp-2 text-xs ml-6">
                                {e.content.slice(0, 200)}{e.content.length > 200 ? '…' : ''}
                              </p>
                              <p className="text-muted-foreground/60 mt-1 text-xs ml-6">
                                Added {new Date(e.createdAt).toLocaleDateString()}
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
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}

          {/* Orphaned entries */}
          {orphanedEntries.length > 0 && (
            <div className="border-border bg-card rounded-xl border border-dashed shadow-sm overflow-hidden">
              <div className="px-5 py-4">
                <p className="text-muted-foreground text-sm font-semibold">Uncategorised ({orphanedEntries.length})</p>
              </div>
              <div className="border-t border-border divide-y divide-border">
                {orphanedEntries.map((e) => (
                  <div key={e.id} className="flex items-start justify-between px-5 py-4">
                    <div className="flex items-center gap-2">
                      {contentTypeIcon(e.contentType)}
                      <p className="text-foreground text-sm font-semibold">{e.title}</p>
                    </div>
                    <button onClick={() => handleDelete(e.id)} className="text-muted-foreground rounded-lg p-2 hover:bg-red-50 hover:text-red-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {types.length === 0 && entries.length === 0 && (
            <div className="border-border bg-card rounded-xl border border-dashed p-12 text-center">
              <p className="text-muted-foreground">No knowledge base entries yet. Add one to get started.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
