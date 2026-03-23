'use client';

import { useEffect, useState } from 'react';
import { Bot, Pencil, Plus, Trash2 } from 'lucide-react';

interface InterviewType {
  id: string;
  name: string;
  description: string;
  category: 'core' | 'dev' | 'custom';
  subtopics: string[];
  agentConfigId?: string;
  agentConfigName?: string;
  createdAt: string;
}

interface VoiceAgent {
  id: string;
  name: string;
  agentType: 'interview' | 'profile';
  isActive: boolean;
}

const EMPTY_FORM: {
  name: string;
  description: string;
  category: 'core' | 'dev' | 'custom';
  subtopics: string;
  agentConfigId: string;
} = {
  name: '',
  description: '',
  category: 'custom',
  subtopics: '',
  agentConfigId: '',
};

export default function InterviewTypesPage() {
  const [types, setTypes] = useState<InterviewType[]>([]);
  const [agents, setAgents] = useState<VoiceAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const fetchTypes = () => {
    setLoading(true);
    fetch('/api/admin/interview-types')
      .then((r) => r.json())
      .then((data) => setTypes(data.interviewTypes ?? []))
      .catch(() => setError('Failed to load interview types'))
      .finally(() => setLoading(false));
  };

  const fetchAgents = () => {
    fetch('/api/admin/agents')
      .then((r) => r.json())
      .then((data) => setAgents((data.agents ?? []).filter((a: VoiceAgent) => a.isActive)))
      .catch(() => {
        // Non-fatal – agent list is best-effort
      });
  };

  useEffect(() => {
    fetchTypes();
    fetchAgents();
  }, []);

  const openCreate = () => {
    setEditId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const openEdit = (t: InterviewType) => {
    setEditId(t.id);
    setForm({
      name: t.name,
      description: t.description,
      category: t.category,
      subtopics: t.subtopics.join(', '),
      agentConfigId: t.agentConfigId ?? '',
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const selectedAgent = agents.find((a) => a.id === form.agentConfigId);
      const body = {
        name: form.name,
        description: form.description,
        category: form.category,
        subtopics: form.subtopics
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        agentConfigId: form.agentConfigId || undefined,
        agentConfigName: selectedAgent?.name,
      };

      const url = editId ? `/api/admin/interview-types/${editId}` : '/api/admin/interview-types';
      const method = editId ? 'PUT' : 'POST';

      const r = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const d = await r.json();
        setError(d.error ?? 'Save failed');
      } else {
        setShowForm(false);
        fetchTypes();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this interview type? This cannot be undone.')) return;
    const r = await fetch(`/api/admin/interview-types/${id}`, { method: 'DELETE' });
    if (r.ok) fetchTypes();
    else setError('Delete failed');
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-foreground text-3xl font-bold">Interview Types</h1>
          <p className="text-muted-foreground mt-1">
            Create custom interview categories with dedicated knowledge bases and assign a voice
            agent.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium"
        >
          <Plus className="h-4 w-4" />
          New Type
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Create / Edit form */}
      {showForm && (
        <div className="border-border bg-card mb-6 rounded-xl border p-6">
          <h2 className="text-foreground mb-4 text-lg font-semibold">
            {editId ? 'Edit Interview Type' : 'Create Interview Type'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-foreground mb-1 block text-sm font-medium">Name *</label>
              <input
                className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Operating Systems"
                required
              />
            </div>
            <div>
              <label className="text-foreground mb-1 block text-sm font-medium">
                Description *
              </label>
              <textarea
                className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe what topics are covered in this interview type"
                required
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-foreground mb-1 block text-sm font-medium">Category</label>
                <select
                  className="border-border bg-background text-foreground focus:ring-primary w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value as 'core' | 'dev' | 'custom' })
                  }
                >
                  <option value="core">Core CS</option>
                  <option value="dev">Development</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
              <div>
                <label className="text-foreground mb-1 block text-sm font-medium">
                  Assign Voice Agent{' '}
                  <span className="text-muted-foreground font-normal">(optional)</span>
                </label>
                <select
                  className="border-border bg-background text-foreground focus:ring-primary w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
                  value={form.agentConfigId}
                  onChange={(e) => setForm({ ...form, agentConfigId: e.target.value })}
                >
                  <option value="">— No agent assigned —</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                {agents.length === 0 && (
                  <p className="text-muted-foreground mt-1 text-xs">
                    No active agents found.{' '}
                    <a href="/admin/agents" className="text-primary hover:underline">
                      Create one in Voice Agents.
                    </a>
                  </p>
                )}
              </div>
            </div>
            <div>
              <label className="text-foreground mb-1 block text-sm font-medium">
                Subtopics{' '}
                <span className="text-muted-foreground font-normal">(comma-separated)</span>
              </label>
              <input
                className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
                value={form.subtopics}
                onChange={(e) => setForm({ ...form, subtopics: e.target.value })}
                placeholder="e.g. Process Management, Memory Management, File Systems"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={saving}
                className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-60"
              >
                {saving ? 'Saving…' : editId ? 'Update' : 'Create'}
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

      {/* List */}
      {loading ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : types.length === 0 ? (
        <div className="border-border bg-card rounded-xl border border-dashed p-12 text-center">
          <p className="text-muted-foreground">
            No interview types yet. Create one to get started.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {types.map((t) => (
            <div
              key={t.id}
              className="border-border bg-card flex items-start justify-between rounded-xl border p-5"
            >
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-foreground font-semibold">{t.name}</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      t.category === 'core'
                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                        : t.category === 'dev'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300'
                    }`}
                  >
                    {t.category}
                  </span>
                  {t.agentConfigName && (
                    <span className="flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      <Bot className="h-3 w-3" />
                      {t.agentConfigName}
                    </span>
                  )}
                </div>
                <p className="text-muted-foreground mt-1 text-sm">{t.description}</p>
                {t.subtopics.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {t.subtopics.map((s) => (
                      <span
                        key={s}
                        className="bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-xs"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 pl-4">
                <button
                  onClick={() => openEdit(t)}
                  className="text-muted-foreground hover:bg-accent hover:text-foreground rounded-lg p-2"
                  title="Edit"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleDelete(t.id)}
                  className="text-muted-foreground rounded-lg p-2 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
