'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bot, BookOpen, ChevronDown, ChevronRight, ExternalLink,
  Pencil, Plus, Tag, Trash2, Wrench, Zap,
} from 'lucide-react';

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
  tools?: AgentTool[];
}

interface AgentTool {
  id: string;
  name: string;
  description: string;
  webhookUrl: string;
  isBuiltIn: boolean;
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

const CATEGORY_STYLES: Record<string, string> = {
  core: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  dev: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  custom: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
};

export default function InterviewTypesPage() {
  const [types, setTypes] = useState<InterviewType[]>([]);
  const [agents, setAgents] = useState<VoiceAgent[]>([]);
  const [kbCounts, setKbCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [toolsMap, setToolsMap] = useState<Record<string, AgentTool[]>>({});

  const fetchTypes = () => {
    setLoading(true);
    fetch('/api/admin/interview-types')
      .then((r) => r.json())
      .then((data) => setTypes(data.interviewTypes ?? []))
      .catch(() => setError('Failed to load interview types'))
      .finally(() => setLoading(false));
  };

  const fetchAgents = async () => {
    try {
      const res = await fetch('/api/admin/agents');
      const data = await res.json();
      const active: VoiceAgent[] = (data.agents ?? []).filter((a: VoiceAgent) => a.isActive);
      setAgents(active);
    } catch { /* non-fatal */ }
  };

  const fetchTools = async () => {
    try {
      const res = await fetch('/api/admin/tools');
      const data = await res.json();
      const all: AgentTool[] = data.tools ?? [];
      // Group tools — we'll resolve per-agent later from agent config details
      // For now, store all tools keyed by agent config id once we know which agent uses them
      setToolsMap({ __all__: all });
    } catch { /* non-fatal */ }
  };

  const fetchKbCounts = async (typeIds: string[]) => {
    if (!typeIds.length) return;
    const counts: Record<string, number> = {};
    await Promise.all(
      typeIds.map(async (id) => {
        try {
          const res = await fetch(`/api/admin/knowledge-base?interviewTypeId=${id}`);
          const data = await res.json();
          counts[id] = (data.entries ?? []).length;
        } catch { counts[id] = 0; }
      })
    );
    setKbCounts(counts);
  };

  useEffect(() => {
    fetchTypes();
    fetchAgents();
    fetchTools();
  }, []);

  useEffect(() => {
    if (types.length) fetchKbCounts(types.map((t) => t.id));
  }, [types]);

  const openCreate = () => { setEditId(null); setForm(EMPTY_FORM); setShowForm(true); };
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
        subtopics: form.subtopics.split(',').map((s) => s.trim()).filter(Boolean),
        agentConfigId: form.agentConfigId || undefined,
        agentConfigName: selectedAgent?.name,
      };
      const url = editId ? `/api/admin/interview-types/${editId}` : '/api/admin/interview-types';
      const r = await fetch(url, { method: editId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) { const d = await r.json(); setError(d.error ?? 'Save failed'); }
      else { setShowForm(false); fetchTypes(); }
    } finally { setSaving(false); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this interview type? This cannot be undone.')) return;
    const r = await fetch(`/api/admin/interview-types/${id}`, { method: 'DELETE' });
    if (r.ok) fetchTypes();
    else setError('Delete failed');
  };

  const allTools: AgentTool[] = toolsMap.__all__ ?? [];

  const inputCls = 'border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none';

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-foreground text-3xl font-bold">Interview Types</h1>
          <p className="text-muted-foreground mt-1">
            Each type bundles an AI agent, a set of tools, and a knowledge base used during live sessions.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium"
        >
          <Plus className="h-4 w-4" /> New Type
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Create / Edit form */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="border-border bg-card mb-6 rounded-xl border p-6 shadow-sm"
          >
            <h2 className="text-foreground mb-4 text-lg font-semibold">
              {editId ? 'Edit Interview Type' : 'Create Interview Type'}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-foreground mb-1 block text-sm font-medium">Name *</label>
                <input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Operating Systems" required />
              </div>
              <div>
                <label className="text-foreground mb-1 block text-sm font-medium">Description *</label>
                <textarea className={inputCls} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Topics covered in this interview" required />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-foreground mb-1 block text-sm font-medium">Category</label>
                  <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as 'core' | 'dev' | 'custom' })}>
                    <option value="core">Core CS</option>
                    <option value="dev">Development</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>
                <div>
                  <label className="text-foreground mb-1 block text-sm font-medium">Assign Voice Agent <span className="text-muted-foreground font-normal">(optional)</span></label>
                  <select className={inputCls} value={form.agentConfigId} onChange={(e) => setForm({ ...form, agentConfigId: e.target.value })}>
                    <option value="">— No agent —</option>
                    {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-foreground mb-1 block text-sm font-medium">Subtopics <span className="text-muted-foreground font-normal">(comma-separated)</span></label>
                <input className={inputCls} value={form.subtopics} onChange={(e) => setForm({ ...form, subtopics: e.target.value })} placeholder="e.g. Process Management, Memory, File Systems" />
              </div>
              <div className="flex gap-3">
                <button type="submit" disabled={saving} className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-60">
                  {saving ? 'Saving…' : editId ? 'Update' : 'Create'}
                </button>
                <button type="button" onClick={() => setShowForm(false)} className="border-border text-foreground hover:bg-accent rounded-lg border px-4 py-2 text-sm font-medium">
                  Cancel
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* List */}
      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="border-border bg-card rounded-xl border p-5 shadow-sm animate-pulse">
              <div className="mb-2 h-5 w-48 rounded bg-muted" />
              <div className="h-3 w-full rounded bg-muted/60" />
            </div>
          ))}
        </div>
      ) : types.length === 0 ? (
        <div className="border-border bg-card rounded-xl border border-dashed p-12 text-center">
          <p className="text-muted-foreground">No interview types yet. Create one to get started.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {types.map((t) => {
            const isOpen = expandedId === t.id;
            const agent = agents.find((a) => a.id === t.agentConfigId);
            const kbCount = kbCounts[t.id] ?? '…';

            return (
              <div key={t.id} className="border-border bg-card rounded-xl border shadow-sm overflow-hidden">
                {/* Card header */}
                <div className="flex items-start justify-between p-5">
                  <button
                    className="flex flex-1 items-start gap-3 text-left"
                    onClick={() => setExpandedId(isOpen ? null : t.id)}
                  >
                    <span className="mt-0.5 shrink-0 text-muted-foreground transition-transform duration-200" style={{ transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)' }}>
                      <ChevronRight className="h-4 w-4" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-foreground font-semibold">{t.name}</p>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${CATEGORY_STYLES[t.category]}`}>
                          {t.category}
                        </span>
                        {t.agentConfigName && (
                          <span className="flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                            <Bot className="h-3 w-3" />{t.agentConfigName}
                          </span>
                        )}
                        {/* KB count badge */}
                        <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                          <BookOpen className="h-3 w-3" />{kbCount} KB {typeof kbCount === 'number' && kbCount !== 1 ? 'entries' : 'entry'}
                        </span>
                        {/* Tool count badge */}
                        {allTools.length > 0 && (
                          <span className="flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                            <Wrench className="h-3 w-3" />{allTools.length} tools
                          </span>
                        )}
                      </div>
                      <p className="text-muted-foreground mt-1 text-sm">{t.description}</p>
                      {t.subtopics.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {t.subtopics.map((s) => (
                            <span key={s} className="bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-xs">{s}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-2 pl-4 shrink-0">
                    <button onClick={() => openEdit(t)} className="text-muted-foreground hover:bg-accent hover:text-foreground rounded-lg p-2" title="Edit">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button onClick={() => handleDelete(t.id)} className="text-muted-foreground rounded-lg p-2 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950" title="Delete">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Expanded detail panel */}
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
                      <div className="border-t border-border px-5 pb-5 pt-4 grid grid-cols-1 gap-6 md:grid-cols-2">

                        {/* Tools panel */}
                        <div>
                          <div className="flex items-center gap-2 mb-3">
                            <Zap className="h-4 w-4 text-primary" />
                            <p className="text-sm font-semibold text-foreground">Tools Available During Session</p>
                          </div>
                          {allTools.length === 0 ? (
                            <p className="text-muted-foreground text-xs">No tools configured. <a href="/admin/tools" className="text-primary hover:underline">Add tools →</a></p>
                          ) : (
                            <div className="space-y-2">
                              {allTools.map((tool) => (
                                <div key={tool.id} className="bg-muted/50 rounded-lg px-3 py-2">
                                  <div className="flex items-center gap-2">
                                    <Wrench className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                    <span className="text-foreground font-mono text-xs font-semibold">{tool.name}</span>
                                    {tool.isBuiltIn && (
                                      <span className="rounded-full bg-sky-100 px-1.5 py-0.5 text-[10px] font-medium text-sky-700 dark:bg-sky-950 dark:text-sky-300">built-in</span>
                                    )}
                                  </div>
                                  <p className="text-muted-foreground text-xs mt-0.5 ml-5 line-clamp-1">{tool.description}</p>
                                  <p className="text-muted-foreground/60 font-mono text-[10px] mt-0.5 ml-5">{tool.webhookUrl}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* KB + Agent panel */}
                        <div className="space-y-4">
                          {/* Agent info */}
                          <div>
                            <div className="flex items-center gap-2 mb-2">
                              <Bot className="h-4 w-4 text-primary" />
                              <p className="text-sm font-semibold text-foreground">AI Agent</p>
                            </div>
                            {agent ? (
                              <div className="bg-muted/50 rounded-lg px-3 py-2 text-xs">
                                <p className="font-semibold text-foreground">{agent.name}</p>
                                <p className="text-muted-foreground capitalize">{agent.agentType} agent</p>
                              </div>
                            ) : (
                              <p className="text-muted-foreground text-xs">No agent assigned. <a href="/admin/agents" className="text-primary hover:underline">Assign one →</a></p>
                            )}
                          </div>

                          {/* KB quick actions */}
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <BookOpen className="h-4 w-4 text-primary" />
                                <p className="text-sm font-semibold text-foreground">Knowledge Base</p>
                                <span className="text-muted-foreground text-xs">({kbCount} entries)</span>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <a
                                href={`/admin/knowledge-base?type=${encodeURIComponent(t.id)}`}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent transition-colors"
                              >
                                <ExternalLink className="h-3 w-3" />
                                View Entries
                              </a>
                              <a
                                href={`/admin/knowledge-base?type=${encodeURIComponent(t.id)}&add=1`}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20 transition-colors"
                              >
                                <Plus className="h-3 w-3" />
                                Add Entry
                              </a>
                            </div>
                          </div>

                          {/* Tag info */}
                          <div className="flex items-center gap-2">
                            <Tag className="h-3.5 w-3.5 text-muted-foreground" />
                            <p className="text-xs text-muted-foreground">ID: <span className="font-mono">{t.id}</span></p>
                          </div>
                        </div>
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
