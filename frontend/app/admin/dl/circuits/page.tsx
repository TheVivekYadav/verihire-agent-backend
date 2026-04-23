'use client';

import {
  ChevronLeft,
  ChevronRight,
  Cpu,
  Download,
  Loader2,
  Pencil,
  Plus,
  Settings,
  Sprout,
  Trash2,
  Upload,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

interface DlCircuit {
  id: string;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;
  tags: string[];
  inputs: string[];
  outputs: string[];
  createdAt: string;
}

const DIFFICULTY_STYLES: Record<string, string> = {
  easy: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  medium: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  hard: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
};

const PAGE_SIZE = 20;

export default function AdminDlCircuitsPage() {
  const [circuits, setCircuits] = useState<DlCircuit[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedResult, setSeedResult] = useState<{ created: number; skipped: number } | null>(null);
  const [importing, setImporting] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const importRef = useRef<HTMLTextAreaElement>(null);

  const fetchCircuits = () => {
    setLoading(true);
    fetch('/api/admin/dl/circuits')
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else setCircuits(data.circuits ?? []);
      })
      .catch(() => setError('Failed to load circuits'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchCircuits();
  }, []);

  const deleteCircuit = async (id: string) => {
    if (!confirm('Delete this circuit? This cannot be undone.')) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/admin/dl/circuits/${id}`, { method: 'DELETE' });
      if (res.ok) setCircuits((prev) => prev.filter((c) => c.id !== id));
      else setError('Failed to delete circuit');
    } finally {
      setDeletingId(null);
    }
  };

  const seedDefaults = async () => {
    if (!confirm('Seed 14 default circuits? Existing titles will be skipped.')) return;
    setSeeding(true);
    setSeedResult(null);
    setError(null);
    try {
      const res = await fetch('/api/admin/dl/seed', { method: 'POST' });
      const d = await res.json();
      if (!res.ok) { setError(d.error); return; }
      setSeedResult({ created: d.created, skipped: d.skipped });
      if (d.created > 0) fetchCircuits();
    } finally { setSeeding(false); }
  };

  const importCircuits = async () => {
    setImportError(null);
    let parsed: unknown[];
    try { parsed = JSON.parse(importJson); }
    catch { setImportError('Invalid JSON — paste an array of circuit objects.'); return; }
    if (!Array.isArray(parsed)) { setImportError('Must be a JSON array.'); return; }
    setImporting(true);
    let ok = 0;
    for (const c of parsed as Record<string, unknown>[]) {
      const res = await fetch('/api/admin/dl/circuits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(c),
      });
      if (res.ok) ok++;
    }
    setImporting(false);
    setImportJson('');
    setShowImport(false);
    setSeedResult({ created: ok, skipped: parsed.length - ok });
    fetchCircuits();
  };

  const totalPages = Math.max(1, Math.ceil(circuits.length / PAGE_SIZE));
  const pageCircuits = circuits.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="h-6 w-6 text-blue-500" />
            <h1 className="text-foreground text-3xl font-bold">DL Circuits</h1>
          </div>
          <p className="text-muted-foreground mt-1">Manage digital logic circuits for interview sessions.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => void seedDefaults()}
            disabled={seeding}
            className="flex items-center gap-2 rounded-lg border border-emerald-600/40 bg-emerald-600/10 px-4 py-2 text-sm font-semibold text-emerald-400 hover:bg-emerald-600/20 disabled:opacity-60"
          >
            {seeding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sprout className="h-4 w-4" />}
            Seed Defaults
          </button>
          <button
            onClick={() => setShowImport(v => !v)}
            className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
          >
            <Upload className="h-4 w-4" /> Import JSON
          </button>
          <Link
            href="/admin/dl/config"
            className="border-border flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-muted"
          >
            <Settings className="h-4 w-4" />
            Config
          </Link>
          <Link
            href="/admin/dl/circuits/new"
            className="bg-primary text-primary-foreground flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            New Circuit
          </Link>
        </div>
      </div>

      {/* Seed result banner */}
      {seedResult && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-400">
          <span>✓ Created <strong>{seedResult.created}</strong> circuits · Skipped <strong>{seedResult.skipped}</strong> (already exist)</span>
          <button onClick={() => setSeedResult(null)} className="text-emerald-400/50 hover:text-emerald-400">✕</button>
        </div>
      )}

      {/* Import JSON panel */}
      {showImport && (
        <div className="mb-6 rounded-xl border border-border bg-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Download className="h-4 w-4 text-blue-500" />
              <h2 className="font-semibold">Import Circuits from JSON</h2>
            </div>
            <button onClick={() => setShowImport(false)} className="text-muted-foreground hover:text-foreground text-sm">Cancel</button>
          </div>
          <p className="text-muted-foreground mb-3 text-xs">Paste an array of circuit objects. Each must have: title, description, difficulty, category, inputs[], outputs[], gates[], conceptualNotes.</p>
          {importError && <p className="mb-2 text-sm text-red-500">{importError}</p>}
          <textarea
            ref={importRef}
            value={importJson}
            onChange={e => setImportJson(e.target.value)}
            rows={10}
            placeholder='[{"title": "AND Gate", "difficulty": "easy", ...}]'
            className="border-border bg-background text-foreground mb-3 w-full resize-y rounded-lg border px-3 py-2 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            onClick={() => void importCircuits()}
            disabled={importing || !importJson.trim()}
            className="flex items-center gap-2 rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
          >
            {importing && <Loader2 className="h-4 w-4 animate-spin" />}
            Import {importing ? '…' : 'Circuits'}
          </button>
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Pagination controls */}
      <div className="mb-2 flex items-center justify-between">
        <p className="text-muted-foreground text-sm">
          {loading ? 'Loading…' : `${circuits.length} circuit${circuits.length !== 1 ? 's' : ''}`}
        </p>
        <div className="text-muted-foreground flex items-center gap-2 text-sm">
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="hover:bg-accent rounded p-1 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="hover:bg-accent rounded p-1 disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="text-muted-foreground h-8 w-8 animate-spin" />
        </div>
      ) : pageCircuits.length === 0 ? (
        <div className="border-border bg-card rounded-xl border border-dashed p-12 text-center">
          <p className="text-muted-foreground">No circuits yet.</p>
          <Link
            href="/admin/dl/circuits/new"
            className="text-primary mt-2 inline-block text-sm underline"
          >
            Create your first circuit →
          </Link>
        </div>
      ) : (
        <div className="border-border bg-card overflow-hidden rounded-xl border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-border bg-muted/40 border-b text-left">
                <th className="text-muted-foreground px-4 py-3 font-medium">Title</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Difficulty</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Category</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Inputs/Outputs</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Created</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageCircuits.map((c, i) => (
                <tr
                  key={c.id}
                  className={`border-border border-b last:border-0 ${i % 2 === 0 ? '' : 'bg-muted/20'}`}
                >
                  <td className="text-foreground max-w-[200px] truncate px-4 py-3 font-medium">
                    {c.title}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${DIFFICULTY_STYLES[c.difficulty]}`}
                    >
                      {c.difficulty}
                    </span>
                  </td>
                  <td className="text-muted-foreground px-4 py-3">{c.category}</td>
                  <td className="text-muted-foreground px-4 py-3 font-mono text-xs">
                    {c.inputs.join(', ')} → {c.outputs.join(', ')}
                  </td>
                  <td className="text-muted-foreground px-4 py-3 text-xs">
                    {new Date(c.createdAt).toLocaleDateString()}
                  </td>
                  <td className="flex items-center gap-2 px-4 py-3">
                    <Link
                      href={`/admin/dl/circuits/new?edit=${c.id}`}
                      className="text-muted-foreground hover:text-foreground rounded p-1"
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </Link>
                    <button
                      onClick={() => void deleteCircuit(c.id)}
                      disabled={deletingId === c.id}
                      className="text-muted-foreground hover:text-red-500 rounded p-1 disabled:opacity-50"
                      title="Delete"
                    >
                      {deletingId === c.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
