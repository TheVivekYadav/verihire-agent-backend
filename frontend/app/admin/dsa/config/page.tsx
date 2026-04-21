'use client';

import { Loader2, Save } from 'lucide-react';
import { useEffect, useState } from 'react';

interface DsaAdminConfig {
  trialDays: number;
  maxHintsPerDay: number;
  aiModel: string;
  systemPromptFeedback: string;
  systemPromptHint: string;
  updatedBy: string;
  updatedAt: string;
}

export default function DsaConfigPage() {
  const [config, setConfig] = useState<DsaAdminConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    fetch('/api/admin/dsa/config')
      .then((r) => r.json())
      .then((data) => setConfig(data.config ?? null))
      .catch(() => setError('Failed to load config'))
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    if (!config) return;
    setSaving(true);
    setError(null);
    setSuccess(false);
    try {
      const res = await fetch('/api/admin/dsa/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trialDays: config.trialDays,
          maxHintsPerDay: config.maxHintsPerDay,
          aiModel: config.aiModel,
          systemPromptFeedback: config.systemPromptFeedback,
          systemPromptHint: config.systemPromptHint,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      setConfig(data.config);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="text-muted-foreground h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!config) return null;

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <div className="mb-8">
        <h1 className="text-foreground text-3xl font-bold">DSA Practice Config</h1>
        <p className="text-muted-foreground mt-1">
          Control trial window length, daily hints, AI model, and prompt templates.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          Configuration saved successfully.
        </div>
      )}

      <div className="border-border bg-card space-y-6 rounded-xl border p-6 shadow-sm">
        <div className="grid gap-6 sm:grid-cols-2">
          {/* Trial Days */}
          <div>
            <label className="text-foreground mb-2 block text-sm font-medium">
              Trial Window (days)
            </label>
            <div className="flex items-center gap-4">
              <input
                type="range"
                min={1}
                max={14}
                value={config.trialDays}
                onChange={(e) =>
                  setConfig((c) => c && { ...c, trialDays: Number(e.target.value) })
                }
                className="flex-1"
              />
              <span className="text-foreground w-8 text-center text-sm font-semibold">
                {config.trialDays}
              </span>
            </div>
            <p className="text-muted-foreground mt-1 text-xs">
              Users must wait this many days before they can view the solution.
            </p>
          </div>

          {/* Max Hints Per Day */}
          <div>
            <label className="text-foreground mb-2 block text-sm font-medium">
              Max Hints Per Day
            </label>
            <div className="flex items-center gap-4">
              <input
                type="range"
                min={0}
                max={10}
                value={config.maxHintsPerDay}
                onChange={(e) =>
                  setConfig((c) => c && { ...c, maxHintsPerDay: Number(e.target.value) })
                }
                className="flex-1"
              />
              <span className="text-foreground w-8 text-center text-sm font-semibold">
                {config.maxHintsPerDay}
              </span>
            </div>
            <p className="text-muted-foreground mt-1 text-xs">
              Set to 0 to disable hints entirely.
            </p>
          </div>
        </div>

        {/* AI Model */}
        <div>
          <label className="text-foreground mb-2 block text-sm font-medium">AI Model</label>
          <input
            type="text"
            value={config.aiModel}
            onChange={(e) => setConfig((c) => c && { ...c, aiModel: e.target.value })}
            className="border-border bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
          <p className="text-muted-foreground mt-1 text-xs">e.g. gpt-4o-mini, gpt-4o</p>
        </div>

        {/* Feedback System Prompt */}
        <div>
          <label className="text-foreground mb-2 block text-sm font-medium">
            Feedback System Prompt
          </label>
          <textarea
            rows={5}
            value={config.systemPromptFeedback}
            onChange={(e) => setConfig((c) => c && { ...c, systemPromptFeedback: e.target.value })}
            className="border-border bg-background text-foreground w-full resize-none rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
          <p className="text-muted-foreground mt-1 text-xs">
            Instructions given to the AI when evaluating pseudo-code submissions.
          </p>
        </div>

        {/* Hint System Prompt */}
        <div>
          <label className="text-foreground mb-2 block text-sm font-medium">
            Hint System Prompt
          </label>
          <textarea
            rows={4}
            value={config.systemPromptHint}
            onChange={(e) => setConfig((c) => c && { ...c, systemPromptHint: e.target.value })}
            className="border-border bg-background text-foreground w-full resize-none rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
          <p className="text-muted-foreground mt-1 text-xs">
            Instructions given to the AI when generating a hint.
          </p>
        </div>

        {config.updatedAt && (
          <p className="text-muted-foreground text-xs">
            Last updated: {new Date(config.updatedAt).toLocaleString()} by {config.updatedBy}
          </p>
        )}

        <button
          onClick={() => void save()}
          disabled={saving}
          className="bg-primary text-primary-foreground flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold hover:opacity-90 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Configuration
        </button>
      </div>
    </div>
  );
}
