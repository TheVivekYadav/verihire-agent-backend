'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, Check, Plus, ToggleLeft, ToggleRight, Trash2 } from 'lucide-react';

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

export default function AgentsPage() {
  const [agents, setAgents] = useState<VoiceAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    agentType: 'interview' as 'interview' | 'profile',
    llmModel: 'gpt-4o-mini',
    sttModel: 'nova-3',
    ttsVoice: 'alloy',
    customInstructions: '',
  });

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setError('Agent name is required');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch('/api/admin/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Failed to create agent');
      } else {
        setSuccess('Agent created successfully!');
        setFormData({
          name: '',
          description: '',
          agentType: 'interview',
          llmModel: 'gpt-4o-mini',
          sttModel: 'nova-3',
          ttsVoice: 'alloy',
          customInstructions: '',
        });
        setShowForm(false);
        await loadAgents();
        setTimeout(() => setSuccess(null), 3000);
      }
    } catch (err) {
      setError('Failed to create agent');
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
            Create and manage voice agent configurations for interviews and profile building.
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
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
          >
            ×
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
          >
            ×
          </button>
        </div>
      )}

      {showForm && (
        <div className="border-border bg-card mb-8 rounded-lg border p-6">
          <h2 className="text-foreground mb-4 text-lg font-semibold">Create New Voice Agent</h2>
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
                <input
                  type="text"
                  value={formData.llmModel}
                  onChange={(e) => setFormData({ ...formData, llmModel: e.target.value })}
                  placeholder="e.g., gpt-4o-mini"
                  className="border-border bg-background text-foreground placeholder-muted-foreground mt-1 w-full rounded-lg border px-3 py-2 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-foreground block text-sm font-medium">STT Model</label>
                <input
                  type="text"
                  value={formData.sttModel}
                  onChange={(e) => setFormData({ ...formData, sttModel: e.target.value })}
                  placeholder="e.g., nova-3"
                  className="border-border bg-background text-foreground placeholder-muted-foreground mt-1 w-full rounded-lg border px-3 py-2 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-foreground block text-sm font-medium">TTS Voice</label>
                <input
                  type="text"
                  value={formData.ttsVoice}
                  onChange={(e) => setFormData({ ...formData, ttsVoice: e.target.value })}
                  placeholder="e.g., alloy"
                  className="border-border bg-background text-foreground placeholder-muted-foreground mt-1 w-full rounded-lg border px-3 py-2 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-foreground block text-sm font-medium">
                Custom Instructions
              </label>
              <textarea
                value={formData.customInstructions}
                onChange={(e) => setFormData({ ...formData, customInstructions: e.target.value })}
                placeholder="Optional: Custom system prompt for this agent. If not provided, default instructions will be used."
                rows={4}
                className="border-border bg-background text-foreground placeholder-muted-foreground mt-1 w-full rounded-lg border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting ? 'Creating...' : 'Create Agent'}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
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
          <p className="text-muted-foreground">Loading agents...</p>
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
                <div className="flex items-center gap-3">
                  <h3 className="text-foreground text-lg font-semibold">{agent.name}</h3>
                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                    {agent.agentType}
                  </span>
                  {agent.isActive && (
                    <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">
                      Active
                    </span>
                  )}
                </div>
                {agent.description && (
                  <p className="text-muted-foreground mt-1 text-sm">{agent.description}</p>
                )}
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <span className="text-muted-foreground">LLM: </span>
                    <span className="text-foreground">{agent.llmModel}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">STT: </span>
                    <span className="text-foreground">{agent.sttModel}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">TTS: </span>
                    <span className="text-foreground">{agent.ttsVoice}</span>
                  </div>
                  {agent.customInstructions && (
                    <div>
                      <span className="text-muted-foreground">Custom Instructions: </span>
                      <span className="text-foreground">Yes</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="ml-4 flex gap-2">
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
