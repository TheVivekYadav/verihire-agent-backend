'use client';

import { ArrowLeft, Loader2, Save } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

interface FormState {
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;
  tags: string;
  solution: string;
  solutionExplanation: string;
}

const DEFAULT_FORM: FormState = {
  title: '',
  description: '',
  difficulty: 'medium',
  category: '',
  tags: '',
  solution: '',
  solutionExplanation: '',
};

export default function DsaProblemFormPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('edit');
  const isEdit = Boolean(editId);

  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!editId) return;
    fetch(`/api/admin/dsa/problems`)
      .then((r) => r.json())
      .then((data) => {
        const problem = (data.problems ?? []).find(
          (p: { id: string }) => p.id === editId
        );
        if (problem) {
          setForm({
            title: problem.title ?? '',
            description: problem.description ?? '',
            difficulty: problem.difficulty ?? 'medium',
            category: problem.category ?? '',
            tags: Array.isArray(problem.tags) ? problem.tags.join(', ') : '',
            solution: problem.solution ?? '',
            solutionExplanation: problem.solutionExplanation ?? '',
          });
        }
      })
      .catch(() => setError('Failed to load problem'))
      .finally(() => setLoading(false));
  }, [editId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      difficulty: form.difficulty,
      category: form.category.trim(),
      tags: form.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      solution: form.solution.trim(),
      solutionExplanation: form.solutionExplanation.trim(),
    };

    try {
      const url = isEdit
        ? `/api/admin/dsa/problems/${editId}`
        : '/api/admin/dsa/problems';
      const method = isEdit ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? 'Save failed'); return; }
      router.push('/admin/dsa/problems');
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

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <div className="mb-8 flex items-center gap-4">
        <Link href="/admin/dsa/problems" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-foreground text-3xl font-bold">
            {isEdit ? 'Edit Problem' : 'New Problem'}
          </h1>
          <p className="text-muted-foreground mt-1">
            {isEdit ? 'Update the problem details.' : 'Create a new DSA practice problem.'}
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="border-border bg-card space-y-6 rounded-xl border p-6 shadow-sm">
        {/* Title */}
        <div>
          <label className="text-foreground mb-1.5 block text-sm font-medium">Title *</label>
          <input
            required
            type="text"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            className="border-border bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            placeholder="Two Sum"
          />
        </div>

        {/* Description */}
        <div>
          <label className="text-foreground mb-1.5 block text-sm font-medium">Description *</label>
          <textarea
            required
            rows={5}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            className="border-border bg-background text-foreground w-full resize-none rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            placeholder="Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target…"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Difficulty */}
          <div>
            <label className="text-foreground mb-1.5 block text-sm font-medium">
              Difficulty *
            </label>
            <select
              value={form.difficulty}
              onChange={(e) =>
                setForm((f) => ({ ...f, difficulty: e.target.value as FormState['difficulty'] }))
              }
              className="border-border bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>

          {/* Category */}
          <div>
            <label className="text-foreground mb-1.5 block text-sm font-medium">Category *</label>
            <input
              required
              type="text"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              className="border-border bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              placeholder="Arrays, DP, Trees…"
            />
          </div>
        </div>

        {/* Tags */}
        <div>
          <label className="text-foreground mb-1.5 block text-sm font-medium">Tags</label>
          <input
            type="text"
            value={form.tags}
            onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
            className="border-border bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            placeholder="hash-map, two-pointer (comma separated)"
          />
        </div>

        {/* Solution */}
        <div>
          <label className="text-foreground mb-1.5 block text-sm font-medium">
            Solution (code) *
          </label>
          <textarea
            required
            rows={8}
            value={form.solution}
            onChange={(e) => setForm((f) => ({ ...f, solution: e.target.value }))}
            className="border-border bg-background text-foreground w-full resize-none rounded-lg border px-3 py-2 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            placeholder="def twoSum(nums, target):&#10;    seen = {}&#10;    for i, n in enumerate(nums):&#10;        if target - n in seen:&#10;            return [seen[target-n], i]&#10;        seen[n] = i"
          />
          <p className="text-muted-foreground mt-1 text-xs">
            Hidden from users until their trial window expires.
          </p>
        </div>

        {/* Solution Explanation */}
        <div>
          <label className="text-foreground mb-1.5 block text-sm font-medium">
            Solution Explanation
          </label>
          <textarea
            rows={4}
            value={form.solutionExplanation}
            onChange={(e) => setForm((f) => ({ ...f, solutionExplanation: e.target.value }))}
            className="border-border bg-background text-foreground w-full resize-none rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            placeholder="Use a hash map to track indices of numbers seen so far…"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="bg-primary text-primary-foreground flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold hover:opacity-90 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {isEdit ? 'Save Changes' : 'Create Problem'}
        </button>
      </form>
    </div>
  );
}
