'use client';

import { ArrowLeft, Loader2, Save } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

interface DlAdminConfig {
  aiModel: string;
  systemPromptQuestion: string;
  systemPromptEvaluate: string;
  systemPromptFinal: string;
  maxQuestionsPerSession: number;
  updatedBy: string;
  updatedAt: string;
}

export default function AdminDlConfigPage() {
  const [config, setConfig] = useState<DlAdminConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [aiModel, setAiModel] = useState('');
  const [maxQuestions, setMaxQuestions] = useState(5);
  const [promptQuestion, setPromptQuestion] = useState('');
  const [promptEvaluate, setPromptEvaluate] = useState('');
  const [promptFinal, setPromptFinal] = useState('');

  useEffect(() => {
    fetch('/api/admin/dl/config')
      .then((r) => r.json())
      .then((data) => {
        if (data.error) { setError(data.error); return; }
        const c: DlAdminConfig = data.config;
        setConfig(c);
        setAiModel(c.aiModel);
        setMaxQuestions(c.maxQuestionsPerSession);
        setPromptQuestion(c.systemPromptQuestion);
        setPromptEvaluate(c.systemPromptEvaluate);
        setPromptFinal(c.systemPromptFinal);
      })
      .catch(() => setError('Failed to load config'))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave() {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const res = await fetch('/api/admin/dl/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aiModel: aiModel.trim(),
          maxQuestionsPerSession: Number(maxQuestions),
          systemPromptQuestion: promptQuestion.trim(),
          systemPromptEvaluate: promptEvaluate.trim(),
          systemPromptFinal: promptFinal.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      setConfig(data.config);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="text-muted-foreground h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <div className="mb-6 flex items-center gap-3">
        <Link href="/admin/dl/circuits" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-foreground text-2xl font-bold">DL Interview Config</h1>
          {config && (
            <p className="text-muted-foreground text-xs">
              Last updated by {config.updatedBy} on {new Date(config.updatedAt).toLocaleString()}
            </p>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}
      {saved && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-400">
          Configuration saved.
        </div>
      )}

      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-foreground mb-1 block text-sm font-medium">AI Model</label>
            <input
              value={aiModel}
              onChange={(e) => setAiModel(e.target.value)}
              className="border-border bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="gpt-4o-mini"
            />
          </div>
          <div>
            <label className="text-foreground mb-1 block text-sm font-medium">
              Max Questions per Session
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={maxQuestions}
              onChange={(e) => setMaxQuestions(Number(e.target.value))}
              className="border-border bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div>
          <label className="text-foreground mb-1 block text-sm font-medium">
            System Prompt – Question Generation
          </label>
          <textarea
            value={promptQuestion}
            onChange={(e) => setPromptQuestion(e.target.value)}
            rows={4}
            className="border-border bg-background text-foreground w-full resize-none rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="text-foreground mb-1 block text-sm font-medium">
            System Prompt – Answer Evaluation
          </label>
          <textarea
            value={promptEvaluate}
            onChange={(e) => setPromptEvaluate(e.target.value)}
            rows={4}
            className="border-border bg-background text-foreground w-full resize-none rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="text-foreground mb-1 block text-sm font-medium">
            System Prompt – Final Feedback
          </label>
          <textarea
            value={promptFinal}
            onChange={(e) => setPromptFinal(e.target.value)}
            rows={4}
            className="border-border bg-background text-foreground w-full resize-none rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <button
          onClick={() => void handleSave()}
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Configuration
        </button>
      </div>
    </div>
  );
}
