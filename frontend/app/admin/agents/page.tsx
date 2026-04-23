'use client';

import {
  AlertCircle,
  Bot,
  Check,
  ChevronDown,
  Hash,
  Info,
  Loader2,
  Pencil,
  Plus,
  Settings,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Trash2,
  X,
} from 'lucide-react';
import { INTERVIEW_TEMPLATES, TEMPLATE_COLOR_MAP } from '@/lib/interview-templates';
import { useCallback, useEffect, useState } from 'react';

interface VoiceAgent {
  id: string;
  name: string;
  description?: string;
  agentType: 'interview' | 'profile';
  llmModel: string;
  sttModel: string;
  ttsVoice: string;
  customInstructions?: string;
  onEnterWebhook?: string;
  tools?: VoiceAgentTool[];
  isActive: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface VoiceAgentTool {
  name: string;
  description: string;
  webhookUrl: string;
  parameters?: Record<string, unknown>;
}

interface AgentTool extends VoiceAgentTool {
  id: string;
  isBuiltIn?: boolean;
}

type AgentFormData = {
  name: string;
  description: string;
  agentType: 'interview' | 'profile';
  llmModel: string;
  sttModel: string;
  ttsVoice: string;
  customInstructions: string;
  onEnterWebhook: string;
  selectedToolNames: string[];
};

const BLANK_FORM: AgentFormData = {
  name: '',
  description: '',
  agentType: 'interview',
  llmModel: 'gpt-4o-mini',
  sttModel: 'nova-3',
  ttsVoice: 'alloy',
  customInstructions: '',
  onEnterWebhook: '',
  selectedToolNames: [],
};

// ── Field components ────────────────────────────────────────────────────────

function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className="text-muted-foreground mb-1 block text-xs font-semibold uppercase tracking-wide">
      {children}
      {required && <span className="ml-0.5 text-red-400">*</span>}
    </label>
  );
}

function TextInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary/50 w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
    />
  );
}

function SelectInput({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="border-border bg-background text-foreground focus:ring-primary/50 w-full appearance-none rounded-lg border px-3 py-2 pr-8 text-sm focus:ring-2 focus:outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="text-muted-foreground pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2" />
    </div>
  );
}

// ── Main page ───────────────────────────────────────────────────────────────

export default function AgentsPage() {
  const [agents, setAgents] = useState<VoiceAgent[]>([]);
  const [availableTools, setAvailableTools] = useState<AgentTool[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [selectedAgent, setSelectedAgent] = useState<VoiceAgent | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingAgent, setEditingAgent] = useState<VoiceAgent | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState<AgentFormData>(BLANK_FORM);
  const [categoryOpen, setCategoryOpen] = useState(true);

  const loadAgents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/admin/agents');
      const data = await response.json();
      if (!response.ok || data.error) {
        setError(data.error || 'Failed to load agents. Is the backend server running?');
      } else {
        const list: VoiceAgent[] = data.agents || [];
        setAgents(list);
        // Keep selected agent in sync after reload
        setSelectedAgent((prev) => (prev ? (list.find((a) => a.id === prev.id) ?? null) : null));
      }
    } catch {
      setError('Unable to reach the backend. Please check that the server is running.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTools = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/tools');
      const data = await response.json();
      if (!response.ok || data.error) {
        setError(data.error || 'Failed to load tools library');
        return;
      }
      setAvailableTools(data.tools || []);
    } catch {
      setError('Unable to load tools library. Please check backend connectivity.');
    }
  }, []);

  useEffect(() => {
    loadAgents();
    loadTools();
  }, [loadAgents, loadTools]);

  // ── Form helpers ──────────────────────────────────────────────────────────

  const openCreateForm = () => {
    setEditingAgent(null);
    setFormData(BLANK_FORM);
    setShowCreateForm(true);
    setSelectedAgent(null);
  };

  const openEditForm = (agent: VoiceAgent) => {
    setEditingAgent(agent);
    setFormData({
      name: agent.name,
      description: agent.description ?? '',
      agentType: agent.agentType,
      llmModel: agent.llmModel,
      sttModel: agent.sttModel,
      ttsVoice: agent.ttsVoice,
      customInstructions: agent.customInstructions ?? '',
      onEnterWebhook: agent.onEnterWebhook ?? '',
      selectedToolNames: (agent.tools ?? []).map((t) => t.name),
    });
    setShowCreateForm(true);
  };

  const closeForm = () => {
    setShowCreateForm(false);
    setEditingAgent(null);
    setFormData(BLANK_FORM);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setError('Agent name is required');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const isEdit = Boolean(editingAgent);
      const url = isEdit ? `/api/admin/agents/${editingAgent!.id}` : '/api/admin/agents';
      const method = isEdit ? 'PUT' : 'POST';
      const selectedTools: VoiceAgentTool[] = availableTools
        .filter((t) => formData.selectedToolNames.includes(t.name))
        .map((t) => ({
          name: t.name,
          description: t.description,
          webhookUrl: t.webhookUrl,
          parameters: t.parameters,
        }));

      const payload = {
        name: formData.name,
        description: formData.description,
        agentType: formData.agentType,
        llmModel: formData.llmModel,
        sttModel: formData.sttModel,
        ttsVoice: formData.ttsVoice,
        customInstructions: formData.customInstructions,
        onEnterWebhook: formData.onEnterWebhook,
        tools: selectedTools,
      };

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || `Failed to ${isEdit ? 'update' : 'create'} agent`);
      } else {
        setSuccess(`Agent ${isEdit ? 'updated' : 'created'} successfully!`);
        closeForm();
        await loadAgents();
        setTimeout(() => setSuccess(null), 3000);
      }
    } catch {
      setError(`Failed to ${editingAgent ? 'update' : 'create'} agent`);
    } finally {
      setSubmitting(false);
    }
  };

  const toggleActive = async (agentId: string, currentState: boolean) => {
    try {
      const response = await fetch(`/api/admin/agents/${agentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !currentState }),
      });
      if (!response.ok) {
        const data = await response.json();
        setError(data.error || 'Failed to toggle agent');
        return;
      }
      setSuccess(`Agent ${!currentState ? 'enabled' : 'disabled'} successfully!`);
      await loadAgents();
      setTimeout(() => setSuccess(null), 3000);
    } catch {
      setError('Failed to toggle agent status');
    }
  };

  const deleteAgent = async (agentId: string, agentName: string) => {
    if (!confirm(`Are you sure you want to delete "${agentName}"?`)) return;
    try {
      const response = await fetch(`/api/admin/agents/${agentId}`, { method: 'DELETE' });
      if (!response.ok) {
        const data = await response.json();
        setError(data.error || 'Failed to delete agent');
        return;
      }
      setSuccess('Agent deleted successfully!');
      if (selectedAgent?.id === agentId) setSelectedAgent(null);
      await loadAgents();
      setTimeout(() => setSuccess(null), 3000);
    } catch {
      setError('Failed to delete agent');
    }
  };

  // ── Sidebar agent list ────────────────────────────────────────────────────

  const interviewAgents = agents.filter((a) => a.agentType === 'interview');
  const profileAgents = agents.filter((a) => a.agentType === 'profile');

  function renderAgentChannel(agent: VoiceAgent) {
    const isSelected = selectedAgent?.id === agent.id;
    return (
      <button
        onClick={() => {
          setSelectedAgent(agent);
          setShowCreateForm(false);
        }}
        className={`group flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-left transition-colors ${isSelected
            ? 'bg-accent text-accent-foreground'
            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
          }`}
      >
        <Hash className="h-4 w-4 shrink-0 opacity-70" />
        <span className="flex-1 truncate text-sm">{agent.name}</span>
        {!agent.isActive && (
          <span className="bg-muted text-muted-foreground rounded px-1 py-0.5 text-[10px] font-semibold">
            OFF
          </span>
        )}
      </button>
    );
  }

  function renderSidebarSection(
    label: string,
    items: VoiceAgent[]
  ) {
    if (items.length === 0) return null;
    return (
      <div className="mb-2">
        <div className="mb-1 flex items-center gap-1 px-2">
          <span className="text-muted-foreground text-[10px] font-bold uppercase tracking-wider">
            {label}
          </span>
        </div>
        {items.map((a) => (
          <div key={a.id}>{renderAgentChannel(a)}</div>
        ))}
      </div>
    );
  }

  // ── Detail / Edit panel ───────────────────────────────────────────────────

  function renderAgentDetail(agent: VoiceAgent) {
    return (
      <div className="flex h-full flex-col">
        {/* Channel header */}
        <div className="border-border flex items-center gap-2 border-b px-4 py-3 shadow-sm">
          <Hash className="text-muted-foreground h-5 w-5" />
          <span className="text-foreground font-semibold">{agent.name}</span>
          {agent.description && (
            <>
              <span className="text-border">|</span>
              <span className="text-muted-foreground text-sm">{agent.description}</span>
            </>
          )}
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Status badges */}
          <div className="mb-6 flex flex-wrap gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${agent.agentType === 'interview'
                  ? 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-300'
                  : 'bg-purple-500/20 text-purple-600 dark:text-purple-300'
                }`}
            >
              {agent.agentType === 'interview' ? '🎤 Interview' : '👤 Profile'}
            </span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${agent.isActive
                  ? 'bg-green-500/20 text-green-600 dark:text-green-400'
                  : 'bg-muted text-muted-foreground'
                }`}
            >
              {agent.isActive ? '● Active' : '○ Inactive'}
            </span>
          </div>

          {/* Config grid */}
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              { label: 'LLM Model', value: agent.llmModel },
              { label: 'STT Model', value: agent.sttModel },
              { label: 'TTS Voice', value: agent.ttsVoice },
            ].map(({ label, value }) => (
              <div key={label} className="border-border bg-card rounded-lg border p-4">
                <p className="text-muted-foreground mb-1 text-xs font-semibold uppercase tracking-wide">
                  {label}
                </p>
                <p className="text-foreground font-mono text-sm">{value}</p>
              </div>
            ))}
          </div>

          {/* Custom instructions */}
          {agent.customInstructions && (
            <div className="border-border bg-card mb-6 rounded-lg border p-4">
              <p className="text-muted-foreground mb-2 text-xs font-semibold uppercase tracking-wide">
                Custom Instructions
              </p>
              <p className="text-foreground whitespace-pre-wrap text-sm">
                {agent.customInstructions}
              </p>
            </div>
          )}

          {/* On-enter webhook */}
          {(agent as VoiceAgent & { onEnterWebhook?: string }).onEnterWebhook && (
            <div className="border-border bg-card mb-6 rounded-lg border p-4">
              <p className="text-muted-foreground mb-1 text-xs font-semibold uppercase tracking-wide">
                On-Enter Webhook
              </p>
              <p className="text-foreground break-all font-mono text-sm">
                {(agent as VoiceAgent & { onEnterWebhook?: string }).onEnterWebhook}
              </p>
            </div>
          )}

          {agent.tools && agent.tools.length > 0 && (
            <div className="border-border bg-card mb-6 rounded-lg border p-4">
              <p className="text-muted-foreground mb-2 text-xs font-semibold uppercase tracking-wide">
                Attached Tools
              </p>
              <div className="space-y-2">
                {agent.tools.map((tool) => (
                  <div key={`${tool.name}-${tool.webhookUrl}`} className="bg-muted/40 rounded-md p-2">
                    <p className="text-foreground text-sm font-semibold">{tool.name}</p>
                    <p className="text-muted-foreground text-xs">{tool.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Metadata */}
          <div className="text-muted-foreground mb-6 text-xs">
            <p>ID: <span className="font-mono">{agent.id}</span></p>
            {agent.updatedAt && (
              <p>Last updated: {new Date(agent.updatedAt).toLocaleString()}</p>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => openEditForm(agent)}
              className="bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors"
            >
              <Pencil className="h-4 w-4" />
              Edit Agent
            </button>
            <button
              onClick={() => toggleActive(agent.id, agent.isActive)}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${agent.isActive
                  ? 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-accent-foreground border'
                  : 'bg-green-500/20 text-green-600 hover:bg-green-500/30 dark:text-green-400'
                }`}
            >
              {agent.isActive ? (
                <ToggleRight className="h-5 w-5" />
              ) : (
                <ToggleLeft className="h-5 w-5" />
              )}
              {agent.isActive ? 'Disable' : 'Enable'}
            </button>
            <button
              onClick={() => deleteAgent(agent.id, agent.name)}
              className="flex items-center gap-2 rounded-lg bg-red-500/10 px-4 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-500/20 dark:text-red-400"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Create / Edit form panel ──────────────────────────────────────────────

  function renderAgentForm() {
    const isEdit = Boolean(editingAgent);

    // Webhook picker: friendly label → actual URL
    const WEBHOOK_OPTIONS = [
      { label: 'Interview Context  (loads candidate profile + KB)', value: `${process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://core:8000'}/api/webhooks/context/interview` },
      { label: 'Profile Context  (loads profile-building data)', value: `${process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://core:8000'}/api/webhooks/context/profile` },
      { label: 'None  (no pre-session context)', value: '' },
    ];
    const webhookOption = WEBHOOK_OPTIONS.find(o => o.value === formData.onEnterWebhook) ?? WEBHOOK_OPTIONS[2];

    return (
      <div className="flex h-full flex-col">
        {/* Form header */}
        <div className="border-border flex items-center gap-2 border-b px-4 py-3 shadow-sm">
          <Settings className="text-muted-foreground h-5 w-5" />
          <span className="text-foreground font-semibold">
            {isEdit ? `Edit: ${editingAgent!.name}` : 'New Voice Agent'}
          </span>
          <button
            onClick={closeForm}
            className="text-muted-foreground hover:bg-accent hover:text-accent-foreground ml-auto rounded p-1 transition-colors"
            aria-label="Close form"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable form */}
        <div className="flex-1 overflow-y-auto p-6">
          <form onSubmit={handleSubmit} className="space-y-6">

            {/* ── Domain Template Quick-fill ───────────────────────────────── */}
            {!isEdit && (
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                  <Sparkles className="h-3.5 w-3.5" /> Quick-fill from a domain template
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {INTERVIEW_TEMPLATES.map((t) => {
                    const c = TEMPLATE_COLOR_MAP[t.color];
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setFormData({
                          ...formData,
                          name: formData.name || `${t.label} Interviewer`,
                          description: formData.description || t.description,
                          customInstructions: t.agentInstructions,
                          agentType: 'interview',
                          onEnterWebhook: `${process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://core:8000'}/api/webhooks/context/interview`,
                        })}
                        title={t.description}
                        className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition-all hover:scale-[1.02] ${c.border} ${c.bg} ${c.text}`}
                      >
                        <span className="text-base leading-none">{t.emoji}</span>
                        <span className="truncate">{t.label}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Info className="h-3 w-3" />
                  Clicking a template pre-fills the instructions. You can edit them freely.
                </p>
              </div>
            )}

            {/* ── Identity ─────────────────────────────────────────────────── */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel required>Agent Name</FieldLabel>
                <TextInput
                  value={formData.name}
                  onChange={(v) => setFormData({ ...formData, name: v })}
                  placeholder="e.g., Cybersecurity Interviewer"
                />
              </div>
              <div>
                <FieldLabel required>Agent Type</FieldLabel>
                <SelectInput
                  value={formData.agentType}
                  onChange={(v) => setFormData({ ...formData, agentType: v as 'interview' | 'profile' })}
                  options={[
                    { value: 'interview', label: '🎤 Interview' },
                    { value: 'profile', label: '👤 Profile Building' },
                  ]}
                />
              </div>
              <div className="sm:col-span-2">
                <FieldLabel>Description</FieldLabel>
                <TextInput
                  value={formData.description}
                  onChange={(v) => setFormData({ ...formData, description: v })}
                  placeholder="e.g. Conducts cybersecurity interviews, OWASP focused"
                />
              </div>
            </div>

            {/* ── Interview Context (replaces raw webhook URL) ──────────────── */}
            <div>
              <FieldLabel>Session Context</FieldLabel>
              <p className="text-muted-foreground mb-2 text-xs">
                What information should the AI load before speaking to the candidate?
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                {WEBHOOK_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFormData({ ...formData, onEnterWebhook: opt.value })}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-all ${
                      webhookOption.value === opt.value
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* ── Agent Instructions ────────────────────────────────────────── */}
            <div>
              <FieldLabel>AI Instructions</FieldLabel>
              <p className="text-muted-foreground mb-1.5 text-xs">
                Tell the AI how to conduct the interview. Use a template above or write your own.
              </p>
              <textarea
                value={formData.customInstructions}
                onChange={(e) => setFormData({ ...formData, customInstructions: e.target.value })}
                placeholder="e.g. You are a senior cybersecurity interviewer. Start by asking about the OWASP Top 10…"
                rows={7}
                className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary/50 w-full resize-y rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
              />
            </div>

            {/* ── Tools ────────────────────────────────────────────────────── */}
            <div>
              <FieldLabel>Attached Tools</FieldLabel>
              <p className="text-muted-foreground mb-2 text-xs">
                Select tools this agent can call (e.g. scoring, KB search).
              </p>
              {availableTools.length === 0 ? (
                <p className="text-muted-foreground rounded-lg border border-dashed border-border bg-card px-3 py-4 text-center text-xs">
                  No tools yet — create them in Admin → Tools.
                </p>
              ) : (
                <div className="border-border bg-card max-h-48 space-y-1.5 overflow-y-auto rounded-xl border p-3">
                  {availableTools.map((tool) => {
                    const checked = formData.selectedToolNames.includes(tool.name);
                    return (
                      <label key={tool.id} className="hover:bg-accent/60 flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...formData.selectedToolNames, tool.name]
                              : formData.selectedToolNames.filter((n) => n !== tool.name);
                            setFormData({ ...formData, selectedToolNames: next });
                          }}
                          className="mt-0.5"
                        />
                        <span className="min-w-0">
                          <span className="text-foreground flex items-center gap-1.5 text-sm font-medium">
                            {tool.name}
                            {tool.isBuiltIn && (
                              <span className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] text-blue-300">built-in</span>
                            )}
                          </span>
                          <span className="text-muted-foreground block text-xs">{tool.description}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ── Advanced: model settings ──────────────────────────────────── */}
            <details className="group rounded-xl border border-border">
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors">
                <span className="flex items-center gap-2"><Settings className="h-3.5 w-3.5" /> Advanced — Model Settings</span>
                <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
              </summary>
              <div className="grid grid-cols-1 gap-4 border-t border-border px-4 py-4 sm:grid-cols-3">
                <div>
                  <FieldLabel>LLM Model</FieldLabel>
                  <SelectInput
                    value={formData.llmModel}
                    onChange={(v) => setFormData({ ...formData, llmModel: v })}
                    options={[
                      { value: 'gpt-4o-mini', label: 'GPT-4o mini  (fast, cheap)' },
                      { value: 'gpt-4o', label: 'GPT-4o  (smartest)' },
                      { value: 'gpt-4.1', label: 'GPT-4.1' },
                      { value: 'gpt-4.1-mini', label: 'GPT-4.1 mini' },
                      { value: 'gpt-4.1-nano', label: 'GPT-4.1 nano  (fastest)' },
                    ]}
                  />
                </div>
                <div>
                  <FieldLabel>STT Model</FieldLabel>
                  <SelectInput
                    value={formData.sttModel}
                    onChange={(v) => setFormData({ ...formData, sttModel: v })}
                    options={[
                      { value: 'nova-3', label: 'Nova 3  (best accuracy)' },
                      { value: 'nova-2', label: 'Nova 2' },
                      { value: 'enhanced', label: 'Enhanced' },
                      { value: 'base', label: 'Base  (fastest)' },
                    ]}
                  />
                </div>
                <div>
                  <FieldLabel>TTS Voice</FieldLabel>
                  <SelectInput
                    value={formData.ttsVoice}
                    onChange={(v) => setFormData({ ...formData, ttsVoice: v })}
                    options={['alloy','ash','ballad','coral','echo','fable','nova','onyx','sage','shimmer','verse'].map((v) => ({ value: v, label: v }))}
                  />
                </div>
              </div>
            </details>

            {/* ── Actions ──────────────────────────────────────────────────── */}
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {submitting ? (isEdit ? 'Saving…' : 'Creating…') : (isEdit ? 'Save Changes' : 'Create Agent')}
              </button>
              <button
                type="button"
                onClick={closeForm}
                className="border-border bg-card text-foreground hover:bg-accent rounded-lg border px-5 py-2 text-sm font-semibold transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // ── Empty / loading states ────────────────────────────────────────────────

  function renderEmptyMain() {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
        <Bot className="text-muted-foreground/40 h-16 w-16" />
        <div>
          <p className="text-foreground text-lg font-semibold">No agent selected</p>
          <p className="text-muted-foreground mt-1 text-sm">
            Select an agent from the sidebar, or create a new one.
          </p>
        </div>
        <button
          onClick={openCreateForm}
          className="bg-primary text-primary-foreground hover:bg-primary/90 mt-2 flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors"
        >
          <Plus className="h-4 w-4" />
          New Agent
        </button>
      </div>
    );
  }

  // ── Layout ────────────────────────────────────────────────────────────────

  return (
    <div className="bg-background flex h-[calc(100vh-56px)] overflow-hidden">
      {/* ── Sidebar ── */}
      <aside className="bg-card border-border flex w-60 shrink-0 flex-col border-r">
        {/* Section header */}
        <div className="border-border flex items-center justify-between border-b px-3 py-3 shadow-sm">
          <span className="text-foreground truncate text-sm font-bold">Voice Agents</span>
          <button
            onClick={openCreateForm}
            className="text-muted-foreground hover:bg-accent hover:text-accent-foreground rounded p-1 transition-colors"
            title="New Agent"
            aria-label="New Agent"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {/* Channel list */}
        <div className="flex-1 overflow-y-auto px-2 py-3">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="text-muted-foreground h-5 w-5 animate-spin" />
            </div>
          ) : agents.length === 0 ? (
            <p className="text-muted-foreground px-2 text-xs">
              No agents yet. Click <strong>+</strong> to create one.
            </p>
          ) : (
            <>
              {/* Collapsible category */}
              <button
                onClick={() => setCategoryOpen((o) => !o)}
                className="mb-1 flex w-full items-center gap-1 px-1 py-0.5 text-left"
                aria-expanded={categoryOpen}
              >
                <ChevronDown
                  className={`text-muted-foreground h-3 w-3 transition-transform ${categoryOpen ? '' : '-rotate-90'
                    }`}
                />
                <span className="text-muted-foreground text-[10px] font-bold uppercase tracking-wider">
                  Agents — {agents.length}
                </span>
              </button>

              {categoryOpen && (
                <>
                  {renderSidebarSection('Interview', interviewAgents)}
                  {renderSidebarSection('Profile', profileAgents)}
                </>
              )}
            </>
          )}
        </div>

        {/* Bottom hint */}
        <div className="border-border border-t px-3 py-2">
          <p className="text-muted-foreground text-[10px]">
            {agents.length} agent{agents.length !== 1 ? 's' : ''} configured
          </p>
        </div>
      </aside>

      {/* ── Main content ── */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Toast notifications */}
        {(error || success) && (
          <div className="shrink-0 px-4 pt-3">
            {error && (
              <div className="mb-2 flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <p className="flex-1">{error}</p>
                <button
                  onClick={() => setError(null)}
                  aria-label="Dismiss error"
                  className="text-red-500 hover:text-red-400"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            {success && (
              <div className="mb-2 flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 dark:border-green-800 dark:bg-green-950 dark:text-green-400">
                <Check className="h-4 w-4 shrink-0" />
                <p className="flex-1">{success}</p>
                <button
                  onClick={() => setSuccess(null)}
                  aria-label="Dismiss success"
                  className="text-green-500 hover:text-green-400"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Panel content */}
        <div className="min-h-0 flex-1">
          {showCreateForm ? (
            renderAgentForm()
          ) : selectedAgent ? (
            renderAgentDetail(selectedAgent)
          ) : (
            renderEmptyMain()
          )}
        </div>
      </div>
    </div>
  );
}
