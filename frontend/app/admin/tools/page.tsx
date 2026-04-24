'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Pencil, Plus, Trash2, Wrench, Zap } from 'lucide-react';

interface AgentTool {
  id: string;
  name: string;
  description: string;
  webhookUrl: string;
  parameters: Record<string, unknown>;
  isBuiltIn: boolean;
  createdAt: string;
}

interface InterviewType {
  id: string;
  name: string;
  agentConfigId?: string;
}

interface VoiceAgent {
  id: string;
  name: string;
  tools?: { name: string }[];
}

const EMPTY_FORM = {
  name: '',
  description: '',
  webhookUrl: '',
  parameters: '{\n  "type": "object",\n  "properties": {}\n}',
};

export default function ToolsPage() {
  const [tools, setTools] = useState<AgentTool[]>([]);
  const [interviewTypes, setInterviewTypes] = useState<InterviewType[]>([]);
  const [agents, setAgents] = useState<VoiceAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [paramsError, setParamsError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchTools = () => {
    setLoading(true);
    fetch('/api/admin/tools')
      .then((r) => r.json())
      .then((data) => setTools(data.tools ?? []))
      .catch(() => setError('Failed to load tools'))
      .finally(() => setLoading(false));
  };

  const fetchRelated = async () => {
    try {
      const [typesRes, agentsRes] = await Promise.all([
        fetch('/api/admin/interview-types'),
        fetch('/api/admin/agents'),
      ]);
      const typesData = await typesRes.json();
      const agentsData = await agentsRes.json();
      setInterviewTypes(typesData.interviewTypes ?? []);
      setAgents(agentsData.agents ?? []);
    } catch { /* non-fatal */ }
  };

  useEffect(() => {
    fetchTools();
    fetchRelated();
  }, []);

  const openCreate = () => { setEditId(null); setForm(EMPTY_FORM); setParamsError(null); setShowForm(true); };
  const openEdit = (t: AgentTool) => {
    setEditId(t.id);
    setForm({ name: t.name, description: t.description, webhookUrl: t.webhookUrl, parameters: JSON.stringify(t.parameters, null, 2) });
    setParamsError(null);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setParamsError(null);
    let parsedParams: unknown;
    try { parsedParams = JSON.parse(form.parameters); }
    catch { setParamsError('Parameters must be valid JSON.'); return; }

    setSaving(true);
    try {
      const body = { name: form.name, description: form.description, webhookUrl: form.webhookUrl, parameters: parsedParams };
      const url = editId ? `/api/admin/tools/${editId}` : '/api/admin/tools';
      const r = await fetch(url, { method: editId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) { const d = await r.json(); setError(d.error ?? 'Save failed'); }
      else { setShowForm(false); fetchTools(); }
    } finally { setSaving(false); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this tool? This cannot be undone.')) return;
    const r = await fetch(`/api/admin/tools/${id}`, { method: 'DELETE' });
    if (r.ok) fetchTools();
    else setError('Delete failed');
  };

  const inputCls = 'border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none';

  // Compute which interview types use each tool (via shared agent pool — approximate)
  // Since tool association is through agents, we show all interview types that have an agent configured
  const typesWithAgent = interviewTypes.filter((t) => t.agentConfigId);

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-foreground text-3xl font-bold">Agent Tools Library</h1>
          <p className="text-muted-foreground mt-1">
            Tools are called by the AI during live sessions. They post to a webhook with session context.
          </p>
        </div>
        <button onClick={openCreate} className="bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium">
          <Plus className="h-4 w-4" /> New Tool
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">{error}</div>
      )}

      {/* How tools work info banner */}
      <div className="mb-6 rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3 dark:border-blue-900 dark:bg-blue-950/30">
        <div className="flex items-start gap-2">
          <Zap className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
          <div className="text-sm text-blue-800 dark:text-blue-300">
            <span className="font-semibold">How tools work: </span>
            Tools are assigned to a Voice Agent, which is then assigned to an Interview Type.
            During a live session, the AI calls a tool → the tool POSTs to its webhook URL → the response is injected back into the AI's context.
            {typesWithAgent.length > 0 && (
              <span> Currently active in: {typesWithAgent.map((t) => t.name).join(', ')}.</span>
            )}
          </div>
        </div>
      </div>

      {/* Create / Edit form */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="border-border bg-card mb-6 rounded-xl border p-6 shadow-sm"
          >
            <h2 className="text-foreground mb-4 text-lg font-semibold">{editId ? 'Edit Tool' : 'Create Tool'}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-foreground mb-1 block text-sm font-medium">Function Name * <span className="text-muted-foreground font-normal">(no spaces)</span></label>
                  <input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value.replace(/\s+/g, '_') })} placeholder="e.g. evaluate_answer" pattern="[a-zA-Z_][a-zA-Z0-9_]*" required />
                </div>
                <div>
                  <label className="text-foreground mb-1 block text-sm font-medium">Webhook URL *</label>
                  <input className={inputCls} value={form.webhookUrl} onChange={(e) => setForm({ ...form, webhookUrl: e.target.value })} placeholder="e.g. /api/interview/evaluate" required />
                </div>
              </div>
              <div>
                <label className="text-foreground mb-1 block text-sm font-medium">Description * <span className="text-muted-foreground font-normal text-xs">(tells the LLM when to call this tool)</span></label>
                <textarea className={inputCls} rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Describe what this tool does so the LLM knows when to call it" required />
              </div>
              <div>
                <label className="text-foreground mb-1 block text-sm font-medium">Parameters <span className="text-muted-foreground font-normal">(JSON Schema)</span></label>
                <p className="text-muted-foreground mb-1 text-xs">Fields <code className="bg-muted rounded px-1">userId</code>, <code className="bg-muted rounded px-1">sessionId</code>, <code className="bg-muted rounded px-1">topic</code> are injected automatically — do not include them here.</p>
                <textarea className={`${inputCls} font-mono`} rows={8} value={form.parameters} onChange={(e) => setForm({ ...form, parameters: e.target.value })} spellCheck={false} />
                {paramsError && <p className="mt-1 text-xs text-red-500">{paramsError}</p>}
              </div>
              <div className="flex gap-3">
                <button type="submit" disabled={saving} className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-60">
                  {saving ? 'Saving…' : editId ? 'Update' : 'Create'}
                </button>
                <button type="button" onClick={() => setShowForm(false)} className="border-border text-foreground hover:bg-accent rounded-lg border px-4 py-2 text-sm font-medium">Cancel</button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tool list */}
      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => <div key={i} className="border-border bg-card rounded-xl border p-5 animate-pulse"><div className="h-4 w-40 rounded bg-muted mb-2" /><div className="h-3 w-full rounded bg-muted/60" /></div>)}
        </div>
      ) : tools.length === 0 ? (
        <div className="border-border bg-card rounded-xl border border-dashed p-12 text-center">
          <Wrench className="text-muted-foreground/40 mx-auto mb-4 h-12 w-12" />
          <p className="text-muted-foreground">No tools yet. Create one to allow agents to call backend endpoints during interviews.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {tools.map((t) => (
            <div key={t.id} className="border-border bg-card rounded-xl border p-5 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-foreground font-mono font-semibold">{t.name}</p>
                    {t.isBuiltIn && (
                      <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-700 dark:bg-sky-950 dark:text-sky-300">built-in</span>
                    )}
                    {/* "Used by" badge — show interview types that have any agent assigned */}
                    {typesWithAgent.length > 0 && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                        Used in {typesWithAgent.length} interview type{typesWithAgent.length !== 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                  <p className="text-muted-foreground mt-1 text-sm">{t.description}</p>
                  <p className="text-muted-foreground mt-1 font-mono text-xs">{t.webhookUrl}</p>

                  {/* Show which interview types use this tool */}
                  {typesWithAgent.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {typesWithAgent.map((it) => (
                        <span key={it.id} className="bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-xs">{it.name}</span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {!t.isBuiltIn && (
                    <>
                      <button onClick={() => openEdit(t)} className="text-muted-foreground hover:bg-accent hover:text-foreground rounded-lg p-2" title="Edit">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => handleDelete(t.id)} className="text-muted-foreground rounded-lg p-2 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950" title="Delete">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
