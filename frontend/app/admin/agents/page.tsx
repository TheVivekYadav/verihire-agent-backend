'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, Check, Pencil, Plus, ToggleLeft, ToggleRight, Trash2, X } from 'lucide-react';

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

export default function AgentsPage() {
  const [agents, setAgents] = useState<VoiceAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingAgent, setEditingAgent] = useState<VoiceAgent | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);

  const [formData, setFormData] = useState<AgentFormData>(BLANK_FORM);

  const loadAgents = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/admin/agents');
      const data = await response.json();
      if (data.error) {
        setError(data.error);
      } else {
        setAgents(data.agents || []);
      }
    } catch (err) {
      setError('Failed to load agents');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAgents();
  }, []);

  const openCreateForm = () => {
    setEditingAgent(null);
    setFormData(BLANK_FORM);
    setShowForm(true);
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
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeForm = () => {
    setShowForm(false);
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
      let response: Response;

      if (editingAgent) {
        response = await fetch(`/api/admin/agents/${editingAgent.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        });
      } else {
        response = await fetch('/api/admin/agents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        });
      }

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || `Failed to ${editingAgent ? 'update' : 'create'} agent`);
      } else {
        setSuccess(`Agent ${editingAgent ? 'updated' : 'created'} successfully!`);
        closeForm();
        await loadAgents();
        setTimeout(() => setSuccess(null), 3000);
      }
    } catch (err) {
      setError(`Failed to ${editingAgent ? 'update' : 'create'} agent`);
      console.error(err);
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
    } catch (err) {
      setError('Failed to toggle agent');
      console.error(err);
    }
  };

  const deleteAgent = async (agentId: string, agentName: string) => {
    if (!confirm(`Are you sure you want to delete "${agentName}"?`)) return;

    try {
      const response = await fetch(`/api/admin/agents/${agentId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const data = await response.json();
        setError(data.error || 'Failed to delete agent');
        return;
      }

      setSuccess('Agent deleted successfully!');
      await loadAgents();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError('Failed to delete agent');
      console.error(err);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-foreground text-3xl font-bold">Voice Agents</h1>
          <p className="text-muted-foreground mt-1">
            Create and manage voice agent configurations. Admins define every aspect of agent
            behaviour — model, voice, instructions — and the worker picks up the config at runtime.
          </p>
        </div>
        <button
          onClick={openCreateForm}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          New Agent
        </button>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p className="text-sm">{error}</p>
          <button
            onClick={() => setError(null)}
            className="ml-auto text-red-500 hover:text-red-700"
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {success && (
        <div className="mb-4 flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-green-700">
          <Check className="h-5 w-5 shrink-0" />
          <p className="text-sm">{success}</p>
          <button
            onClick={() => setSuccess(null)}
            className="ml-auto text-green-500 hover:text-green-700"
            aria-label="Dismiss success"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {showForm && (
        <div className="border-border bg-card mb-8 rounded-lg border p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-foreground text-lg font-semibold">
              {editingAgent ? `Edit Agent: ${editingAgent.name}` : 'Create New Voice Agent'}
            </h2>
            <button onClick={closeForm} className="text-muted-foreground hover:text-foreground" aria-label="Close form">
              <X className="h-5 w-5" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="text-foreground block text-sm font-medium">Agent Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Senior Java Interviewer"
                  className="border-border bg-background text-foreground placeholder-muted-foreground mt-1 w-full rounded-lg border px-3 py-2 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-foreground block text-sm font-medium">Agent Type *</label>
                <select
                  value={formData.agentType}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      agentType: e.target.value as 'interview' | 'profile',
                    })
                  }
                  className="border-border bg-background text-foreground mt-1 w-full rounded-lg border px-3 py-2 focus:border-blue-500 focus:outline-none"
                >
                  <option value="interview">Interview</option>
                  <option value="profile">Profile Building</option>
                </select>
              </div>

              <div>
                <label className="text-foreground block text-sm font-medium">Description</label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Brief description of this agent's purpose"
                  className="border-border bg-background text-foreground placeholder-muted-foreground mt-1 w-full rounded-lg border px-3 py-2 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-foreground block text-sm font-medium">LLM Model</label>
                <select
                  value={formData.llmModel}
                  onChange={(e) => setFormData({ ...formData, llmModel: e.target.value })}
                  className="border-border bg-background text-foreground mt-1 w-full rounded-lg border px-3 py-2 focus:border-blue-500 focus:outline-none"
                >
                  <option value="gpt-4o-mini">gpt-4o-mini</option>
                  <option value="gpt-4o">gpt-4o</option>
                  <option value="gpt-4.1">gpt-4.1</option>
                  <option value="gpt-4.1-mini">gpt-4.1-mini</option>
                  <option value="gpt-4.1-nano">gpt-4.1-nano</option>
                </select>
              </div>

              <div>
                <label className="text-foreground block text-sm font-medium">STT Model</label>
                <select
                  value={formData.sttModel}
                  onChange={(e) => setFormData({ ...formData, sttModel: e.target.value })}
                  className="border-border bg-background text-foreground mt-1 w-full rounded-lg border px-3 py-2 focus:border-blue-500 focus:outline-none"
                >
                  <option value="nova-3">nova-3</option>
                  <option value="nova-2">nova-2</option>
                  <option value="enhanced">enhanced</option>
                  <option value="base">base</option>
                </select>
              </div>

              <div>
                <label className="text-foreground block text-sm font-medium">TTS Voice</label>
                <select
                  value={formData.ttsVoice}
                  onChange={(e) => setFormData({ ...formData, ttsVoice: e.target.value })}
                  className="border-border bg-background text-foreground mt-1 w-full rounded-lg border px-3 py-2 focus:border-blue-500 focus:outline-none"
                >
                  <option value="alloy">alloy</option>
                  <option value="ash">ash</option>
                  <option value="ballad">ballad</option>
                  <option value="coral">coral</option>
                  <option value="echo">echo</option>
                  <option value="fable">fable</option>
                  <option value="nova">nova</option>
                  <option value="onyx">onyx</option>
                  <option value="sage">sage</option>
                  <option value="shimmer">shimmer</option>
                  <option value="verse">verse</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-foreground block text-sm font-medium">
                Custom Instructions
              </label>
              <p className="text-muted-foreground mt-0.5 text-xs">
                Override the default topic-based instructions. Leave empty to use the built-in
                behaviour for the selected agent type.
              </p>
              <textarea
                value={formData.customInstructions}
                onChange={(e) => setFormData({ ...formData, customInstructions: e.target.value })}
                placeholder="e.g. You are a senior system design interviewer at Google. Your goal is to assess the candidate's ability to design large-scale distributed systems…"
                rows={5}
                className="border-border bg-background text-foreground placeholder-muted-foreground mt-1 w-full rounded-lg border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting
                  ? editingAgent
                    ? 'Saving…'
                    : 'Creating…'
                  : editingAgent
                    ? 'Save Changes'
                    : 'Create Agent'}
              </button>
              <button
                type="button"
                onClick={closeForm}
                className="border-border bg-card text-foreground hover:bg-accent rounded-lg border px-4 py-2 text-sm font-medium transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="border-border bg-card rounded-lg border p-8 text-center">
          <p className="text-muted-foreground">Loading agents…</p>
        </div>
      ) : agents.length === 0 ? (
        <div className="border-border bg-card rounded-lg border border-dashed p-8 text-center">
          <p className="text-muted-foreground">No agents created yet. Create one to get started.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {agents.map((agent) => (
            <div
              key={agent.id}
              className="border-border bg-card hover:bg-accent/50 flex items-start justify-between rounded-lg border p-6 transition-colors"
            >
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-foreground text-lg font-semibold">{agent.name}</h3>
                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-900 dark:text-blue-300">
                    {agent.agentType}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      agent.isActive
                        ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
                        : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
                    }`}
                  >
                    {agent.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                {agent.description && (
                  <p className="text-muted-foreground mt-1 text-sm">{agent.description}</p>
                )}
                <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
                  <div>
                    <span className="text-muted-foreground">LLM: </span>
                    <span className="text-foreground font-mono text-xs">{agent.llmModel}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">STT: </span>
                    <span className="text-foreground font-mono text-xs">{agent.sttModel}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">TTS: </span>
                    <span className="text-foreground font-mono text-xs">{agent.ttsVoice}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">ID: </span>
                    <span className="text-foreground font-mono text-xs">{agent.id}</span>
                  </div>
                  {agent.customInstructions && (
                    <div>
                      <span className="text-muted-foreground">Instructions: </span>
                      <span className="text-foreground text-xs">Custom ✓</span>
                    </div>
                  )}
                  {agent.updatedAt && (
                    <div>
                      <span className="text-muted-foreground">Updated: </span>
                      <span className="text-foreground text-xs">
                        {new Date(agent.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="ml-4 flex shrink-0 gap-2">
                <button
                  onClick={() => openEditForm(agent)}
                  className="border-border bg-card text-foreground hover:bg-accent rounded-lg border p-2 transition-colors"
                  title="Edit agent"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => toggleActive(agent.id, agent.isActive)}
                  className="border-border bg-card text-foreground hover:bg-accent rounded-lg border p-2 transition-colors"
                  title={agent.isActive ? 'Disable agent' : 'Enable agent'}
                >
                  {agent.isActive ? (
                    <ToggleRight className="h-5 w-5 text-green-600" />
                  ) : (
                    <ToggleLeft className="text-muted-foreground h-5 w-5" />
                  )}
                </button>
                <button
                  onClick={() => deleteAgent(agent.id, agent.name)}
                  className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-600 transition-colors hover:bg-red-100"
                  title="Delete agent"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
