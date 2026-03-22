'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  ChevronDown,
  Hash,
  Loader2,
  Pencil,
  Plus,
  Settings,
  ToggleLeft,
  ToggleRight,
  Trash2,
  X,
} from 'lucide-react';

interface VoiceAgent {
  id: string;
  name: string;
  description?: string;
  agentType: 'interview' | 'profile';
  llmModel: string;
  sttModel: string;
  ttsVoice: string;
  customInstructions?: string;
  isActive: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

type AgentFormData = {
  name: string;
  description: string;
  agentType: 'interview' | 'profile';
  llmModel: string;
  sttModel: string;
  ttsVoice: string;
  customInstructions: string;
};

const BLANK_FORM: AgentFormData = {
  name: '',
  description: '',
  agentType: 'interview',
  llmModel: 'gpt-4o-mini',
  sttModel: 'nova-3',
  ttsVoice: 'alloy',
  customInstructions: '',
};

// ── Field components ────────────────────────────────────────────────────────

function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#b5bac1]">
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
      className="w-full rounded bg-[#1e1f22] px-3 py-2 text-sm text-[#dbdee1] placeholder-[#4e5058] outline-none focus:ring-2 focus:ring-[#5865f2]"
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
        className="w-full appearance-none rounded bg-[#1e1f22] px-3 py-2 pr-8 text-sm text-[#dbdee1] outline-none focus:ring-2 focus:ring-[#5865f2]"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-[#b5bac1]" />
    </div>
  );
}

// ── Main page ───────────────────────────────────────────────────────────────

export default function AgentsPage() {
  const [agents, setAgents] = useState<VoiceAgent[]>([]);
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

  useEffect(() => {
    loadAgents();
  }, [loadAgents]);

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

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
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

  function AgentChannel({ agent }: { agent: VoiceAgent }) {
    const isSelected = selectedAgent?.id === agent.id;
    return (
      <button
        onClick={() => {
          setSelectedAgent(agent);
          setShowCreateForm(false);
        }}
        className={`group flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-left transition-colors ${
          isSelected
            ? 'bg-[#404249] text-[#f2f3f5]'
            : 'text-[#949ba4] hover:bg-[#35373c] hover:text-[#dbdee1]'
        }`}
      >
        <Hash className="h-4 w-4 shrink-0 opacity-70" />
        <span className="flex-1 truncate text-sm">{agent.name}</span>
        {!agent.isActive && (
          <span className="rounded bg-[#4e5058] px-1 py-0.5 text-[10px] font-semibold text-[#b5bac1]">
            OFF
          </span>
        )}
      </button>
    );
  }

  function SidebarSection({
    label,
    items,
  }: {
    label: string;
    items: VoiceAgent[];
  }) {
    if (items.length === 0) return null;
    return (
      <div className="mb-2">
        <div className="mb-1 flex items-center gap-1 px-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#949ba4]">
            {label}
          </span>
        </div>
        {items.map((a) => (
          <AgentChannel key={a.id} agent={a} />
        ))}
      </div>
    );
  }

  // ── Detail / Edit panel ───────────────────────────────────────────────────

  function AgentDetail({ agent }: { agent: VoiceAgent }) {
    return (
      <div className="flex h-full flex-col">
        {/* Channel header */}
        <div className="flex items-center gap-2 border-b border-[#1e1f22] px-4 py-3 shadow-sm">
          <Hash className="h-5 w-5 text-[#949ba4]" />
          <span className="font-semibold text-[#f2f3f5]">{agent.name}</span>
          {agent.description && (
            <>
              <span className="text-[#4e5058]">|</span>
              <span className="text-sm text-[#949ba4]">{agent.description}</span>
            </>
          )}
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Status badges */}
          <div className="mb-6 flex flex-wrap gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                agent.agentType === 'interview'
                  ? 'bg-indigo-500/20 text-indigo-300'
                  : 'bg-purple-500/20 text-purple-300'
              }`}
            >
              {agent.agentType === 'interview' ? '🎤 Interview' : '👤 Profile'}
            </span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                agent.isActive
                  ? 'bg-green-500/20 text-green-300'
                  : 'bg-[#4e5058]/50 text-[#949ba4]'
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
              <div key={label} className="rounded-lg bg-[#2b2d31] p-4">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#949ba4]">
                  {label}
                </p>
                <p className="font-mono text-sm text-[#dbdee1]">{value}</p>
              </div>
            ))}
          </div>

          {/* Custom instructions */}
          {agent.customInstructions && (
            <div className="mb-6 rounded-lg bg-[#2b2d31] p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#949ba4]">
                Custom Instructions
              </p>
              <p className="whitespace-pre-wrap text-sm text-[#dbdee1]">
                {agent.customInstructions}
              </p>
            </div>
          )}

          {/* Metadata */}
          <div className="mb-6 text-xs text-[#6d6f78]">
            <p>ID: <span className="font-mono">{agent.id}</span></p>
            {agent.updatedAt && (
              <p>Last updated: {new Date(agent.updatedAt).toLocaleString()}</p>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => openEditForm(agent)}
              className="flex items-center gap-2 rounded bg-[#5865f2] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#4752c4]"
            >
              <Pencil className="h-4 w-4" />
              Edit Agent
            </button>
            <button
              onClick={() => toggleActive(agent.id, agent.isActive)}
              className={`flex items-center gap-2 rounded px-4 py-2 text-sm font-medium transition-colors ${
                agent.isActive
                  ? 'bg-[#2b2d31] text-[#949ba4] hover:bg-[#35373c] hover:text-[#dbdee1]'
                  : 'bg-green-600/20 text-green-400 hover:bg-green-600/30'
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
              className="flex items-center gap-2 rounded bg-red-500/10 px-4 py-2 text-sm font-medium text-red-400 transition-colors hover:bg-red-500/20"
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

  function AgentForm() {
    const isEdit = Boolean(editingAgent);
    return (
      <div className="flex h-full flex-col">
        {/* Form header */}
        <div className="flex items-center gap-2 border-b border-[#1e1f22] px-4 py-3 shadow-sm">
          <Settings className="h-5 w-5 text-[#949ba4]" />
          <span className="font-semibold text-[#f2f3f5]">
            {isEdit ? `Edit: ${editingAgent!.name}` : 'New Voice Agent'}
          </span>
          <button
            onClick={closeForm}
            className="ml-auto rounded p-1 text-[#949ba4] transition-colors hover:bg-[#35373c] hover:text-[#dbdee1]"
            aria-label="Close form"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable form */}
        <div className="flex-1 overflow-y-auto p-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <FieldLabel required>Agent Name</FieldLabel>
                <TextInput
                  value={formData.name}
                  onChange={(v) => setFormData({ ...formData, name: v })}
                  placeholder="e.g., Senior Java Interviewer"
                />
              </div>

              <div>
                <FieldLabel required>Agent Type</FieldLabel>
                <SelectInput
                  value={formData.agentType}
                  onChange={(v) =>
                    setFormData({ ...formData, agentType: v as 'interview' | 'profile' })
                  }
                  options={[
                    { value: 'interview', label: 'Interview' },
                    { value: 'profile', label: 'Profile Building' },
                  ]}
                />
              </div>

              <div className="sm:col-span-2">
                <FieldLabel>Description</FieldLabel>
                <TextInput
                  value={formData.description}
                  onChange={(v) => setFormData({ ...formData, description: v })}
                  placeholder="Brief description of this agent's purpose"
                />
              </div>

              <div>
                <FieldLabel>LLM Model</FieldLabel>
                <SelectInput
                  value={formData.llmModel}
                  onChange={(v) => setFormData({ ...formData, llmModel: v })}
                  options={[
                    { value: 'gpt-4o-mini', label: 'gpt-4o-mini' },
                    { value: 'gpt-4o', label: 'gpt-4o' },
                    { value: 'gpt-4.1', label: 'gpt-4.1' },
                    { value: 'gpt-4.1-mini', label: 'gpt-4.1-mini' },
                    { value: 'gpt-4.1-nano', label: 'gpt-4.1-nano' },
                  ]}
                />
              </div>

              <div>
                <FieldLabel>STT Model</FieldLabel>
                <SelectInput
                  value={formData.sttModel}
                  onChange={(v) => setFormData({ ...formData, sttModel: v })}
                  options={[
                    { value: 'nova-3', label: 'nova-3' },
                    { value: 'nova-2', label: 'nova-2' },
                    { value: 'enhanced', label: 'enhanced' },
                    { value: 'base', label: 'base' },
                  ]}
                />
              </div>

              <div>
                <FieldLabel>TTS Voice</FieldLabel>
                <SelectInput
                  value={formData.ttsVoice}
                  onChange={(v) => setFormData({ ...formData, ttsVoice: v })}
                  options={[
                    'alloy',
                    'ash',
                    'ballad',
                    'coral',
                    'echo',
                    'fable',
                    'nova',
                    'onyx',
                    'sage',
                    'shimmer',
                    'verse',
                  ].map((v) => ({ value: v, label: v }))}
                />
              </div>
            </div>

            <div>
              <FieldLabel>Custom Instructions</FieldLabel>
              <p className="mb-1 text-xs text-[#6d6f78]">
                Override the default topic-based instructions. Leave empty to use built-in
                behaviour.
              </p>
              <textarea
                value={formData.customInstructions}
                onChange={(e) =>
                  setFormData({ ...formData, customInstructions: e.target.value })
                }
                placeholder="e.g. You are a senior system design interviewer at Google…"
                rows={6}
                className="w-full resize-y rounded bg-[#1e1f22] px-3 py-2 text-sm text-[#dbdee1] placeholder-[#4e5058] outline-none focus:ring-2 focus:ring-[#5865f2]"
              />
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="flex items-center gap-2 rounded bg-[#5865f2] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#4752c4] disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {submitting
                  ? isEdit
                    ? 'Saving…'
                    : 'Creating…'
                  : isEdit
                    ? 'Save Changes'
                    : 'Create Agent'}
              </button>
              <button
                type="button"
                onClick={closeForm}
                className="rounded bg-[#2b2d31] px-5 py-2 text-sm font-semibold text-[#dbdee1] transition-colors hover:bg-[#35373c]"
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

  function EmptyMain() {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
        <Bot className="h-16 w-16 text-[#4e5058]" />
        <div>
          <p className="text-lg font-semibold text-[#f2f3f5]">No agent selected</p>
          <p className="mt-1 text-sm text-[#949ba4]">
            Select an agent from the sidebar, or create a new one.
          </p>
        </div>
        <button
          onClick={openCreateForm}
          className="mt-2 flex items-center gap-2 rounded bg-[#5865f2] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#4752c4]"
        >
          <Plus className="h-4 w-4" />
          New Agent
        </button>
      </div>
    );
  }

  // ── Layout ────────────────────────────────────────────────────────────────

  return (
    <div className="flex h-[calc(100vh-56px)] overflow-hidden bg-[#313338]">
      {/* ── Discord-style Sidebar ── */}
      <aside className="flex w-60 shrink-0 flex-col border-r border-[#1e1f22] bg-[#2b2d31]">
        {/* Server / section header */}
        <div className="flex items-center justify-between border-b border-[#1e1f22] px-3 py-3 shadow-sm">
          <span className="truncate text-sm font-bold text-[#f2f3f5]">Voice Agents</span>
          <button
            onClick={openCreateForm}
            className="rounded p-1 text-[#949ba4] transition-colors hover:bg-[#35373c] hover:text-[#dbdee1]"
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
              <Loader2 className="h-5 w-5 animate-spin text-[#949ba4]" />
            </div>
          ) : agents.length === 0 ? (
            <p className="px-2 text-xs text-[#6d6f78]">
              No agents yet. Click <strong className="text-[#949ba4]">+</strong> to create one.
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
                  className={`h-3 w-3 text-[#949ba4] transition-transform ${
                    categoryOpen ? '' : '-rotate-90'
                  }`}
                />
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#949ba4]">
                  Agents — {agents.length}
                </span>
              </button>

              {categoryOpen && (
                <>
                  <SidebarSection label="Interview" items={interviewAgents} />
                  <SidebarSection label="Profile" items={profileAgents} />
                </>
              )}
            </>
          )}
        </div>

        {/* Bottom hint */}
        <div className="border-t border-[#1e1f22] px-3 py-2">
          <p className="text-[10px] text-[#6d6f78]">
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
              <div className="flex items-center gap-3 rounded bg-red-500/10 px-4 py-3 text-red-400 ring-1 ring-red-500/30">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <p className="flex-1 text-sm">{error}</p>
                <button
                  onClick={() => setError(null)}
                  aria-label="Dismiss error"
                  className="text-red-400 hover:text-red-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            {success && (
              <div className="flex items-center gap-3 rounded bg-green-500/10 px-4 py-3 text-green-400 ring-1 ring-green-500/30">
                <Check className="h-4 w-4 shrink-0" />
                <p className="flex-1 text-sm">{success}</p>
                <button
                  onClick={() => setSuccess(null)}
                  aria-label="Dismiss success"
                  className="text-green-400 hover:text-green-300"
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
            <AgentForm />
          ) : selectedAgent ? (
            <AgentDetail agent={selectedAgent} />
          ) : (
            <EmptyMain />
          )}
        </div>
      </div>
    </div>
  );
}
