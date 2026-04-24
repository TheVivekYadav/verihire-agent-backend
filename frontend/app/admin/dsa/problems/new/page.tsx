'use client';

import { ArrowLeft, Eye, EyeOff, Loader2, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface TestCase {
  id: string;
  input: string;
  expectedOutput: string;
  isHidden: boolean;
}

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

function makeCase(): TestCase {
  return { id: crypto.randomUUID(), input: '', expectedOutput: '', isHidden: false };
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function DsaProblemFormPage() {
  const router       = useRouter();
  const searchParams = useSearchParams();
  const editId  = searchParams.get('edit');
  const isEdit  = Boolean(editId);

  const [form, setForm]             = useState<FormState>(DEFAULT_FORM);
  const [testCases, setTestCases]   = useState<TestCase[]>([makeCase()]);
  const [loading, setLoading]       = useState(isEdit);
  const [saving, setSaving]         = useState(false);
  const [genLoading, setGenLoading] = useState(false);
  const [error, setError]           = useState<string | null>(null);

  // ── Load existing problem for edit ──
  useEffect(() => {
    if (!editId) return;
    fetch('/api/admin/dsa/problems')
      .then(r => r.json())
      .then(data => {
        const problem = (data.problems ?? []).find((p: { id: string }) => p.id === editId);
        if (problem) {
          setForm({
            title:               problem.title ?? '',
            description:         problem.description ?? '',
            difficulty:          problem.difficulty ?? 'medium',
            category:            problem.category ?? '',
            tags:                Array.isArray(problem.tags) ? problem.tags.join(', ') : '',
            solution:            problem.solution ?? '',
            solutionExplanation: problem.solutionExplanation ?? '',
          });
          if (Array.isArray(problem.testCases) && problem.testCases.length > 0) {
            setTestCases(problem.testCases);
          }
        }
      })
      .catch(() => setError('Failed to load problem'))
      .finally(() => setLoading(false));
  }, [editId]);

  // ── Test case management ──
  const addCase = (hidden = false) =>
    setTestCases(prev => [...prev, { ...makeCase(), isHidden: hidden }]);

  const removeCase = (id: string) =>
    setTestCases(prev => prev.filter(tc => tc.id !== id));

  const updateCase = (id: string, field: keyof TestCase, value: string | boolean) =>
    setTestCases(prev => prev.map(tc => tc.id === id ? { ...tc, [field]: value } : tc));

  // ── AI generate test cases ──
  const generateTestCases = async () => {
    if (!form.description.trim() || !form.solution.trim()) {
      setError('Add description and solution before AI-generating test cases.');
      return;
    }
    setGenLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/dsa/generate-test-cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: form.description, solution: form.solution }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? 'Generation failed'); return; }
      if (Array.isArray(data.testCases)) {
        const newCases: TestCase[] = data.testCases.map((tc: { input: string; expectedOutput: string; isHidden?: boolean }) => ({
          id:             crypto.randomUUID(),
          input:          tc.input,
          expectedOutput: tc.expectedOutput,
          isHidden:       tc.isHidden ?? false,
        }));
        setTestCases(prev => [...prev.filter(tc => tc.input.trim() || tc.expectedOutput.trim()), ...newCases]);
      }
    } finally { setGenLoading(false); }
  };

  // ── Submit ──
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const validTestCases = testCases.filter(tc => tc.input.trim() || tc.expectedOutput.trim());

    const payload = {
      title:               form.title.trim(),
      description:         form.description.trim(),
      difficulty:          form.difficulty,
      category:            form.category.trim(),
      tags:                form.tags.split(',').map(t => t.trim()).filter(Boolean),
      solution:            form.solution.trim(),
      solutionExplanation: form.solutionExplanation.trim(),
      testCases:           validTestCases,
    };

    try {
      const url    = isEdit ? `/api/admin/dsa/problems/${editId}` : '/api/admin/dsa/problems';
      const method = isEdit ? 'PUT' : 'POST';
      const res    = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? 'Save failed'); return; }
      router.push('/admin/dsa/problems');
    } finally { setSaving(false); }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="text-muted-foreground h-8 w-8 animate-spin" />
      </div>
    );
  }

  const visibleCount = testCases.filter(tc => !tc.isHidden).length;
  const hiddenCount  = testCases.filter(tc => tc.isHidden).length;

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
            {isEdit ? 'Update the problem details and test cases.' : 'Create a new DSA coding challenge.'}
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      <form onSubmit={e => void handleSubmit(e)} className="space-y-6">

        {/* ── Core fields ── */}
        <div className="border-border bg-card space-y-5 rounded-xl border p-6 shadow-sm">
          <h2 className="text-foreground text-base font-semibold">Problem Details</h2>

          <div>
            <label className="text-foreground mb-1.5 block text-sm font-medium">Title *</label>
            <input
              required type="text"
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              className="border-border bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              placeholder="Two Sum"
            />
          </div>

          <div>
            <label className="text-foreground mb-1.5 block text-sm font-medium">Description *</label>
            <textarea
              required rows={5}
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              className="border-border bg-background text-foreground w-full resize-none rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              placeholder="Given an array of integers nums and an integer target, return indices…"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-foreground mb-1.5 block text-sm font-medium">Difficulty *</label>
              <select
                value={form.difficulty}
                onChange={e => setForm(f => ({ ...f, difficulty: e.target.value as FormState['difficulty'] }))}
                className="border-border bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div>
              <label className="text-foreground mb-1.5 block text-sm font-medium">Category *</label>
              <input
                required type="text"
                value={form.category}
                onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                className="border-border bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                placeholder="Arrays, DP, Trees…"
              />
            </div>
          </div>

          <div>
            <label className="text-foreground mb-1.5 block text-sm font-medium">Tags</label>
            <input
              type="text"
              value={form.tags}
              onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
              className="border-border bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              placeholder="hash-map, two-pointer (comma separated)"
            />
          </div>
        </div>

        {/* ── Solution ── */}
        <div className="border-border bg-card space-y-5 rounded-xl border p-6 shadow-sm">
          <h2 className="text-foreground text-base font-semibold">Reference Solution</h2>

          <div>
            <label className="text-foreground mb-1.5 block text-sm font-medium">Solution (code) *</label>
            <textarea
              required rows={8}
              value={form.solution}
              onChange={e => setForm(f => ({ ...f, solution: e.target.value }))}
              className="border-border bg-background text-foreground w-full resize-none rounded-lg border px-3 py-2 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              placeholder="def twoSum(nums, target): ..."
            />
            <p className="text-muted-foreground mt-1 text-xs">Hidden from users until their trial window expires.</p>
          </div>

          <div>
            <label className="text-foreground mb-1.5 block text-sm font-medium">Solution Explanation</label>
            <textarea
              rows={4}
              value={form.solutionExplanation}
              onChange={e => setForm(f => ({ ...f, solutionExplanation: e.target.value }))}
              className="border-border bg-background text-foreground w-full resize-none rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              placeholder="Use a hash map to track indices of numbers seen so far…"
            />
          </div>
        </div>

        {/* ── Test Cases ── */}
        <div className="border-border bg-card rounded-xl border p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-foreground text-base font-semibold">Test Cases</h2>
              <p className="text-muted-foreground mt-0.5 text-xs">
                {visibleCount} visible · {hiddenCount} hidden
                {' '}— Visible cases shown on <strong>Run</strong>, all cases run on <strong>Submit</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void generateTestCases()}
              disabled={genLoading}
              className="flex items-center gap-1.5 rounded-lg border border-violet-400 px-3 py-1.5 text-xs font-semibold text-violet-600 hover:bg-violet-50 disabled:opacity-50 dark:text-violet-400 dark:hover:bg-violet-950"
            >
              {genLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              AI Generate
            </button>
          </div>

          <div className="space-y-3">
            {testCases.map((tc, idx) => (
              <div key={tc.id} className={`rounded-xl border p-4 ${tc.isHidden ? 'border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/20' : 'border-border bg-muted/20'}`}>
                <div className="mb-3 flex items-center gap-2">
                  <span className="text-muted-foreground text-xs font-semibold">
                    Case {idx + 1}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${tc.isHidden ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'}`}>
                    {tc.isHidden ? 'Hidden' : 'Visible'}
                  </span>
                  <div className="ml-auto flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateCase(tc.id, 'isHidden', !tc.isHidden)}
                      title={tc.isHidden ? 'Make visible' : 'Make hidden'}
                      className="text-muted-foreground hover:text-foreground rounded p-1"
                    >
                      {tc.isHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCase(tc.id)}
                      className="text-muted-foreground hover:text-red-500 rounded p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-muted-foreground mb-1 block text-[10px] font-semibold uppercase">Input</label>
                    <textarea
                      rows={3}
                      value={tc.input}
                      onChange={e => updateCase(tc.id, 'input', e.target.value)}
                      className="border-border bg-background text-foreground w-full resize-none rounded-lg border px-2.5 py-2 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
                      placeholder="nums = [2,7,11,15]&#10;target = 9"
                    />
                  </div>
                  <div>
                    <label className="text-muted-foreground mb-1 block text-[10px] font-semibold uppercase">Expected Output</label>
                    <textarea
                      rows={3}
                      value={tc.expectedOutput}
                      onChange={e => updateCase(tc.id, 'expectedOutput', e.target.value)}
                      className="border-border bg-background text-foreground w-full resize-none rounded-lg border px-2.5 py-2 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
                      placeholder="[0,1]"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => addCase(false)}
              className="flex items-center gap-1.5 rounded-lg border border-dashed border-blue-300 px-3 py-2 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950"
            >
              <Plus className="h-3.5 w-3.5" /> Visible Case
            </button>
            <button
              type="button"
              onClick={() => addCase(true)}
              className="flex items-center gap-1.5 rounded-lg border border-dashed border-amber-300 px-3 py-2 text-xs font-medium text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950"
            >
              <Plus className="h-3.5 w-3.5" /> Hidden Case
            </button>
          </div>
        </div>

        {/* ── Submit ── */}
        <button
          type="submit"
          disabled={saving}
          className="bg-primary text-primary-foreground flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold hover:opacity-90 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {isEdit ? 'Save Changes' : 'Create Problem'}
        </button>
      </form>
    </div>
  );
}
