'use client';

import { ArrowLeft, Loader2, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

interface DlGate {
  id: string;
  type: string;
  inputs: string[];
  label?: string;
}

const GATE_TYPES = ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR', 'BUFFER'];

export default function AdminDlCircuitFormPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('edit');
  const isEdit = !!editId;

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [category, setCategory] = useState('');
  const [tags, setTags] = useState('');
  const [inputs, setInputs] = useState('A, B');
  const [outputs, setOutputs] = useState('');
  const [conceptualNotes, setConceptualNotes] = useState('');
  const [gates, setGates] = useState<DlGate[]>([{ id: '', type: 'AND', inputs: [], label: '' }]);

  useEffect(() => {
    if (!editId) return;
    fetch(`/api/admin/dl/circuits/${editId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) { setError(data.error); return; }
        const c = data.circuit;
        setTitle(c.title ?? '');
        setDescription(c.description ?? '');
        setDifficulty(c.difficulty ?? 'medium');
        setCategory(c.category ?? '');
        setTags((c.tags ?? []).join(', '));
        setInputs((c.inputs ?? []).join(', '));
        setOutputs((c.outputs ?? []).join(', '));
        setConceptualNotes(c.conceptualNotes ?? '');
        setGates(c.gates ?? []);
      })
      .catch(() => setError('Failed to load circuit'))
      .finally(() => setLoading(false));
  }, [editId]);

  const addGate = () => {
    setGates((prev) => [...prev, { id: '', type: 'AND', inputs: [], label: '' }]);
  };

  const removeGate = (idx: number) => {
    setGates((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateGate = (idx: number, field: keyof DlGate, value: string | string[]) => {
    setGates((prev) => prev.map((g, i) => (i === idx ? { ...g, [field]: value } : g)));
  };

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const body = {
        title: title.trim(),
        description: description.trim(),
        difficulty,
        category: category.trim(),
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        inputs: inputs.split(',').map((t) => t.trim()).filter(Boolean),
        outputs: outputs.split(',').map((t) => t.trim()).filter(Boolean),
        gates,
        conceptualNotes: conceptualNotes.trim(),
      };

      const url = isEdit ? `/api/admin/dl/circuits/${editId}` : '/api/admin/dl/circuits';
      const method = isEdit ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      router.push('/admin/dl/circuits');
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
        <h1 className="text-foreground text-2xl font-bold">
          {isEdit ? 'Edit Circuit' : 'New Circuit'}
        </h1>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="space-y-5">
        {/* Title */}
        <div>
          <label className="text-foreground mb-1 block text-sm font-medium">Title *</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="border-border bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="e.g. Full Adder"
          />
        </div>

        {/* Description */}
        <div>
          <label className="text-foreground mb-1 block text-sm font-medium">Description *</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className="border-border bg-background text-foreground w-full resize-none rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="What does this circuit do?"
          />
        </div>

        {/* Difficulty + Category */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-foreground mb-1 block text-sm font-medium">Difficulty *</label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
              className="border-border bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
          <div>
            <label className="text-foreground mb-1 block text-sm font-medium">Category *</label>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="border-border bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g. Arithmetic"
            />
          </div>
        </div>

        {/* Tags */}
        <div>
          <label className="text-foreground mb-1 block text-sm font-medium">Tags (comma-separated)</label>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            className="border-border bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="XOR, AND, adder"
          />
        </div>

        {/* Inputs + Outputs */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-foreground mb-1 block text-sm font-medium">
              Input ports * (comma-separated)
            </label>
            <input
              value={inputs}
              onChange={(e) => setInputs(e.target.value)}
              className="border-border bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="A, B, Cin"
            />
          </div>
          <div>
            <label className="text-foreground mb-1 block text-sm font-medium">
              Output gate IDs * (comma-separated)
            </label>
            <input
              value={outputs}
              onChange={(e) => setOutputs(e.target.value)}
              className="border-border bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="SUM, CARRY"
            />
          </div>
        </div>

        {/* Gates */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="text-foreground text-sm font-medium">Gates *</label>
            <button
              type="button"
              onClick={addGate}
              className="flex items-center gap-1 text-xs text-blue-500 hover:underline"
            >
              <Plus className="h-3 w-3" />
              Add gate
            </button>
          </div>
          <div className="space-y-3">
            {gates.map((gate, idx) => (
              <div key={idx} className="border-border rounded-lg border p-3">
                <div className="grid gap-3 sm:grid-cols-4">
                  <div>
                    <label className="text-muted-foreground mb-1 block text-xs">Gate ID</label>
                    <input
                      value={gate.id}
                      onChange={(e) => updateGate(idx, 'id', e.target.value)}
                      className="border-border bg-background text-foreground w-full rounded border px-2 py-1.5 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder="G1"
                    />
                  </div>
                  <div>
                    <label className="text-muted-foreground mb-1 block text-xs">Type</label>
                    <select
                      value={gate.type}
                      onChange={(e) => updateGate(idx, 'type', e.target.value)}
                      className="border-border bg-background text-foreground w-full rounded border px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      {GATE_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-muted-foreground mb-1 block text-xs">
                      Inputs (comma-separated)
                    </label>
                    <input
                      value={gate.inputs.join(', ')}
                      onChange={(e) =>
                        updateGate(
                          idx,
                          'inputs',
                          e.target.value.split(',').map((v) => v.trim()).filter(Boolean)
                        )
                      }
                      className="border-border bg-background text-foreground w-full rounded border px-2 py-1.5 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder="A, B"
                    />
                  </div>
                  <div>
                    <label className="text-muted-foreground mb-1 block text-xs">Label (optional)</label>
                    <div className="flex gap-2">
                      <input
                        value={gate.label ?? ''}
                        onChange={(e) => updateGate(idx, 'label', e.target.value)}
                        className="border-border bg-background text-foreground w-full rounded border px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                        placeholder="Sum"
                      />
                      <button
                        type="button"
                        onClick={() => removeGate(idx)}
                        className="text-muted-foreground hover:text-red-500 rounded p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Conceptual Notes */}
        <div>
          <label className="text-foreground mb-1 block text-sm font-medium">
            Conceptual Notes * (used for AI knowledge base)
          </label>
          <textarea
            value={conceptualNotes}
            onChange={(e) => setConceptualNotes(e.target.value)}
            rows={5}
            className="border-border bg-background text-foreground w-full resize-none rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Describe the circuit's Boolean expressions, truth table, applications, and key concepts…"
          />
        </div>

        {/* Submit */}
        <div className="flex gap-3">
          <button
            onClick={() => void handleSave()}
            disabled={saving}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEdit ? 'Save Changes' : 'Create Circuit'}
          </button>
          <Link
            href="/admin/dl/circuits"
            className="border-border flex items-center rounded-lg border px-4 py-2.5 text-sm font-semibold hover:bg-muted"
          >
            Cancel
          </Link>
        </div>
      </div>
    </div>
  );
}
