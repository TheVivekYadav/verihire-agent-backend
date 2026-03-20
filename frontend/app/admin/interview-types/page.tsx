'use client';

import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';

interface AgentConfig {
  id: string;
  name: string;
}

interface InterviewType {
  id: string;
  name: string;
  description: string;
  category: 'core' | 'dev' | 'custom';
  subtopics: string[];
  agentConfigId?: string;
  createdAt: string;
}

const EMPTY_FORM: { name: string; description: string; category: 'core' | 'dev' | 'custom'; subtopics: string } = {
  name: '',
  description: '',
  category: 'custom',
  subtopics: '',
};

export default function InterviewTypesPage() {
  const [types, setTypes] = useState<InterviewType[]>([]);
  const [agents, setAgents] = useState<AgentConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [assigningId, setAssigningId] = useState<string | null>(null);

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
      .then((data) => setAgents(data.agents ?? []))
      .catch(() => {});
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
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        name: form.name,
        description: form.description,
        category: form.category,
        subtopics: form.subtopics
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };

      const url = editId
        ? `/api/admin/interview-types/${editId}`
        : '/api/admin/interview-types';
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

  const handleAssignAgent = async (interviewTypeId: string, agentConfigId: string | null) => {
    setAssigningId(interviewTypeId);
    try {
      const r = await fetch(`/api/admin/interview-types/${interviewTypeId}/agent`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentConfigId }),
      });
      if (r.ok) {
        setTypes((prev) =>
          prev.map((t) =>
            t.id === interviewTypeId
              ? { ...t, agentConfigId: agentConfigId ?? undefined }
              : t
          )
        );
      } else {
        setError('Failed to assign agent');
      }
    } finally {
      setAssigningId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Interview Types</h1>
          <p className="mt-1 text-muted-foreground">
            Create custom interview categories with dedicated knowledge bases and assign voice agents.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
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
        <div className="mb-6 rounded-xl border border-border bg-card p-6">
          <h2 className="mb-4 text-lg font-semibold text-foreground">
            {editId ? 'Edit Interview Type' : 'Create Interview Type'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">Name *</label>
              <input
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Operating Systems"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">
                Description *
              </label>
              <textarea
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe what topics are covered in this interview type"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">Category</label>
              <select
                className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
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
              <label className="mb-1 block text-sm font-medium text-foreground">
                Subtopics{' '}
                <span className="font-normal text-muted-foreground">(comma-separated)</span>
              </label>
              <input
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                value={form.subtopics}
                onChange={(e) => setForm({ ...form, subtopics: e.target.value })}
                placeholder="e.g. Process Management, Memory Management, File Systems"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                {saving ? 'Saving…' : editId ? 'Update' : 'Create'}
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

      {/* List */}
      {loading ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : types.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
          <p className="text-muted-foreground">No interview types yet. Create one to get started.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {types.map((t) => (
            <div
              key={t.id}
              className="flex items-start justify-between rounded-xl border border-border bg-card p-5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-foreground">{t.name}</p>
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
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{t.description}</p>
                {t.subtopics.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {t.subtopics.map((s) => (
                      <span
                        key={s}
                        className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                )}
                {/* Agent assignment */}
                <div className="mt-3 flex items-center gap-2">
                  <label className="text-xs font-medium text-muted-foreground">Voice Agent:</label>
                  <select
                    className="rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60"
                    value={t.agentConfigId ?? ''}
                    disabled={assigningId === t.id}
                    onChange={(e) => handleAssignAgent(t.id, e.target.value || null)}
                  >
                    <option value="">— Use default agent —</option>
                    {agents.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                  {assigningId === t.id && (
                    <span className="text-xs text-muted-foreground">Saving…</span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 pl-4">
                <button
                  onClick={() => openEdit(t)}
                  className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
                  title="Edit"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleDelete(t.id)}
                  className="rounded-lg p-2 text-muted-foreground hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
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


import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';

interface InterviewType {
  id: string;
  name: string;
  description: string;
  category: 'core' | 'dev' | 'custom';
  subtopics: string[];
  createdAt: string;
}

const EMPTY_FORM: { name: string; description: string; category: 'core' | 'dev' | 'custom'; subtopics: string } = {
  name: '',
  description: '',
  category: 'custom',
  subtopics: '',
};

export default function InterviewTypesPage() {
  const [types, setTypes] = useState<InterviewType[]>([]);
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

  useEffect(fetchTypes, []);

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
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        name: form.name,
        description: form.description,
        category: form.category,
        subtopics: form.subtopics
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };

      const url = editId
        ? `/api/admin/interview-types/${editId}`
        : '/api/admin/interview-types';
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
          <h1 className="text-3xl font-bold text-foreground">Interview Types</h1>
          <p className="mt-1 text-muted-foreground">
            Create custom interview categories with dedicated knowledge bases.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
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
        <div className="mb-6 rounded-xl border border-border bg-card p-6">
          <h2 className="mb-4 text-lg font-semibold text-foreground">
            {editId ? 'Edit Interview Type' : 'Create Interview Type'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">Name *</label>
              <input
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Operating Systems"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">
                Description *
              </label>
              <textarea
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe what topics are covered in this interview type"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">Category</label>
              <select
                className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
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
              <label className="mb-1 block text-sm font-medium text-foreground">
                Subtopics{' '}
                <span className="font-normal text-muted-foreground">(comma-separated)</span>
              </label>
              <input
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                value={form.subtopics}
                onChange={(e) => setForm({ ...form, subtopics: e.target.value })}
                placeholder="e.g. Process Management, Memory Management, File Systems"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                {saving ? 'Saving…' : editId ? 'Update' : 'Create'}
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

      {/* List */}
      {loading ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : types.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
          <p className="text-muted-foreground">No interview types yet. Create one to get started.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {types.map((t) => (
            <div
              key={t.id}
              className="flex items-start justify-between rounded-xl border border-border bg-card p-5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-foreground">{t.name}</p>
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
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{t.description}</p>
                {t.subtopics.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {t.subtopics.map((s) => (
                      <span
                        key={s}
                        className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground"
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
                  className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
                  title="Edit"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleDelete(t.id)}
                  className="rounded-lg p-2 text-muted-foreground hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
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
