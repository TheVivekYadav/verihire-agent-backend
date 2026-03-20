'use client';

import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';

interface AgentConfig {
  id: string;
  name: string;
  description: string;
  llmModel: string;
  sttModel: string;
  ttsVoice: string;
  temperature?: number;
  systemPromptTemplate?: string;
  greeting?: string;
  createdAt: string;
}

const LLM_OPTIONS = ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo', 'gpt-3.5-turbo'];
const STT_OPTIONS = ['nova-3', 'nova-2', 'nova', 'whisper-large'];
const TTS_OPTIONS = ['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer'];

const EMPTY_FORM = {
  name: '',
  description: '',
  llmModel: 'gpt-4o-mini',
  sttModel: 'nova-3',
  ttsVoice: 'alloy',
  temperature: '',
  systemPromptTemplate: '',
  greeting: '',
};

export default function AgentsPage() {
  const [agents, setAgents] = useState<AgentConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const fetchAgents = () => {
    setLoading(true);
    fetch('/api/admin/agents')
      .then((r) => r.json())
      .then((data) => setAgents(data.agents ?? []))
      .catch(() => setError('Failed to load agent configurations'))
      .finally(() => setLoading(false));
  };

  useEffect(fetchAgents, []);

  const openCreate = () => {
    setEditId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const openEdit = (a: AgentConfig) => {
    setEditId(a.id);
    setForm({
      name: a.name,
      description: a.description,
      llmModel: a.llmModel,
      sttModel: a.sttModel,
      ttsVoice: a.ttsVoice,
      temperature: a.temperature !== undefined ? String(a.temperature) : '',
      systemPromptTemplate: a.systemPromptTemplate ?? '',
      greeting: a.greeting ?? '',
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const tempVal = parseFloat(form.temperature);
      const body = {
        name: form.name,
        description: form.description,
        llmModel: form.llmModel,
        sttModel: form.sttModel,
        ttsVoice: form.ttsVoice,
        ...(form.temperature !== '' && !isNaN(tempVal) && { temperature: tempVal }),
        ...(form.systemPromptTemplate && { systemPromptTemplate: form.systemPromptTemplate }),
        ...(form.greeting && { greeting: form.greeting }),
      };

      const url = editId ? `/api/admin/agents/${editId}` : '/api/admin/agents';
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
        fetchAgents();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this agent configuration? This cannot be undone.')) return;
    const r = await fetch(`/api/admin/agents/${id}`, { method: 'DELETE' });
    if (r.ok) fetchAgents();
    else setError('Delete failed');
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Voice Agent Configurations</h1>
          <p className="mt-1 text-muted-foreground">
            Create reusable agent configurations (LLM model, STT, TTS voice, system prompt) and
            assign them to interview types.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          New Agent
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
            {editId ? 'Edit Agent Configuration' : 'Create Agent Configuration'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-foreground">Name *</label>
                <input
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Senior Engineer Interviewer"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-foreground">
                  Temperature{' '}
                  <span className="font-normal text-muted-foreground">(0.0–2.0, optional)</span>
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="2"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  value={form.temperature}
                  onChange={(e) => setForm({ ...form, temperature: e.target.value })}
                  placeholder="0.7"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">
                Description *
              </label>
              <input
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Brief description of this agent's style or focus"
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-foreground">LLM Model *</label>
                <select
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  value={form.llmModel}
                  onChange={(e) => setForm({ ...form, llmModel: e.target.value })}
                >
                  {LLM_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-foreground">STT Model *</label>
                <select
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  value={form.sttModel}
                  onChange={(e) => setForm({ ...form, sttModel: e.target.value })}
                >
                  {STT_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-foreground">TTS Voice *</label>
                <select
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  value={form.ttsVoice}
                  onChange={(e) => setForm({ ...form, ttsVoice: e.target.value })}
                >
                  {TTS_OPTIONS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">
                Custom Greeting{' '}
                <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <input
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                value={form.greeting}
                onChange={(e) => setForm({ ...form, greeting: e.target.value })}
                placeholder="Hi! I'll be conducting your interview today…"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">
                System Prompt Override{' '}
                <span className="font-normal text-muted-foreground">
                  (optional – replaces built-in prompt)
                </span>
              </label>
              <textarea
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                rows={6}
                value={form.systemPromptTemplate}
                onChange={(e) => setForm({ ...form, systemPromptTemplate: e.target.value })}
                placeholder="You are an expert technical interviewer specialising in…"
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
      ) : agents.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
          <p className="text-muted-foreground">
            No agent configurations yet. Create one and assign it to an interview type.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {agents.map((a) => (
            <div
              key={a.id}
              className="flex items-start justify-between rounded-xl border border-border bg-card p-5"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-foreground">{a.name}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{a.description}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <span className="rounded-md bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    LLM: {a.llmModel}
                  </span>
                  <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    STT: {a.sttModel}
                  </span>
                  <span className="rounded-md bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                    TTS: {a.ttsVoice}
                  </span>
                  {a.temperature !== undefined && (
                    <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                      temp: {a.temperature}
                    </span>
                  )}
                  {a.greeting && (
                    <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      custom greeting
                    </span>
                  )}
                  {a.systemPromptTemplate && (
                    <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      custom prompt
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 pl-4">
                <button
                  onClick={() => openEdit(a)}
                  className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
                  title="Edit"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleDelete(a.id)}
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
