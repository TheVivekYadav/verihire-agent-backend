'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Database,
  Layers,
  RefreshCw,
  Search,
  Server,
  CheckCircle2,
  ChevronLeft,
  Table2,
  Cpu,
} from 'lucide-react';

// ── Types ────────────────────────────────────────────────────────────────────

type DbType = 'mongodb' | 'neo4j' | 'qdrant' | 'livekit';

interface CollectionMeta { name: string; count: number; }
interface DbOverview {
  mongodb: { available: boolean; collections: CollectionMeta[] };
  neo4j: { available: boolean; nodeCounts: { label: string; count: number }[] };
  qdrant: { available: boolean; info: string };
  livekit: { url: string };
}

interface BrowseResult {
  documents?: Record<string, unknown>[];
  total?: number;
  page?: number;
  pages?: number;
}

interface VectorResult {
  points?: { id: string | number; payload: Record<string, unknown> }[];
  total?: number;
  next_page_offset?: string | number | null;
  note?: string;
}

interface Neo4jBrowseResult {
  nodes?: Record<string, unknown>[];
  total?: number;
  label?: string;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function Badge({ children, color = 'gray' }: { children: React.ReactNode; color?: 'green' | 'red' | 'gray' | 'blue' | 'violet' | 'amber' }) {
  const cls: Record<string, string> = {
    green: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    red: 'bg-red-500/10 text-red-600 dark:text-red-400',
    gray: 'bg-muted text-muted-foreground',
    blue: 'bg-blue-500/10 text-blue-600 dark:text-blue-300',
    violet: 'bg-violet-500/10 text-violet-600 dark:text-violet-300',
    amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-300',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls[color]}`}>
      {children}
    </span>
  );
}

function JsonValue({ value, depth = 0 }: { value: unknown; depth?: number }) {
  const [open, setOpen] = useState(depth < 1);

  if (value === null || value === undefined)
    return <span className="text-muted-foreground italic">null</span>;
  if (typeof value === 'boolean')
    return <span className="text-amber-500">{String(value)}</span>;
  if (typeof value === 'number')
    return <span className="text-blue-400">{String(value)}</span>;
  if (typeof value === 'string')
    return <span className="text-emerald-400 break-all">"{value}"</span>;
  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-muted-foreground">[]</span>;
    return (
      <span>
        <button onClick={() => setOpen((o) => !o)} className="text-muted-foreground hover:text-foreground text-xs">
          {open ? '▼' : '▶'} [{value.length}]
        </button>
        {open && (
          <div className="ml-4 border-l border-border pl-2">
            {value.map((v, i) => (
              <div key={i} className="text-xs">
                <span className="text-muted-foreground">{i}: </span><JsonValue value={v} depth={depth + 1} />
              </div>
            ))}
          </div>
        )}
      </span>
    );
  }
  if (typeof value === 'object') {
    const keys = Object.keys(value as object);
    if (keys.length === 0) return <span className="text-muted-foreground">{'{}'}</span>;
    return (
      <span>
        <button onClick={() => setOpen((o) => !o)} className="text-muted-foreground hover:text-foreground text-xs">
          {open ? '▼' : '▶'} {'{'}…{'}'}  [{keys.length} keys]
        </button>
        {open && (
          <div className="ml-4 border-l border-border pl-2">
            {keys.map((k) => (
              <div key={k} className="text-xs">
                <span className="text-violet-400">{k}</span>: <JsonValue value={(value as Record<string, unknown>)[k]} depth={depth + 1} />
              </div>
            ))}
          </div>
        )}
      </span>
    );
  }
  return <span>{String(value)}</span>;
}

function ExpandableRow({ row, cols }: { row: Record<string, unknown>; cols: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <tr
        className="border-border hover:bg-accent/40 cursor-pointer border-b text-xs transition-colors"
        onClick={() => setOpen((o) => !o)}
      >
        <td className="px-2 py-1.5 text-muted-foreground">
          {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        </td>
        {cols.map((c) => {
          const v = row[c];
          const display =
            v === null || v === undefined
              ? ''
              : typeof v === 'object'
              ? `{…}`
              : String(v).slice(0, 60);
          return (
            <td key={c} className="max-w-[180px] truncate px-3 py-1.5 font-mono">
              {display}
            </td>
          );
        })}
      </tr>
      {open && (
        <tr className="border-border bg-muted/30 border-b">
          <td colSpan={cols.length + 1} className="px-4 py-3">
            <div className="space-y-1 font-mono text-xs">
              {Object.entries(row).map(([k, v]) => (
                <div key={k}>
                  <span className="text-violet-400">{k}</span>: <JsonValue value={v} />
                </div>
              ))}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function Pagination({
  page,
  pages,
  onPage,
}: {
  page: number;
  pages: number;
  onPage: (p: number) => void;
}) {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <button
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
        className="flex items-center gap-1 rounded border border-border px-2 py-1 hover:bg-accent disabled:opacity-40"
      >
        <ChevronLeft className="h-3 w-3" /> Prev
      </button>
      <span>
        {page} / {pages}
      </span>
      <button
        disabled={page >= pages}
        onClick={() => onPage(page + 1)}
        className="flex items-center gap-1 rounded border border-border px-2 py-1 hover:bg-accent disabled:opacity-40"
      >
        Next <ChevronRight className="h-3 w-3" />
      </button>
    </div>
  );
}

function VectorRow({ pt }: { pt: { id: string | number; payload: Record<string, unknown> } }) {
  const [open, setOpen] = useState(false);
  const p = pt.payload;
  return (
    <>
      <tr
        className="border-border hover:bg-accent/40 cursor-pointer border-b"
        onClick={() => setOpen((o) => !o)}
      >
        <td className="px-2 py-1.5 text-muted-foreground">
          {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        </td>
        <td className="max-w-[120px] truncate px-3 py-1.5 font-mono">{String(pt.id)}</td>
        <td className="px-3 py-1.5">{String(p.type ?? '')}</td>
        <td className="max-w-[240px] truncate px-3 py-1.5 text-muted-foreground">
          {String(p.title ?? (p.text as string ?? '')).slice(0, 80)}
        </td>
        <td className="px-3 py-1.5 text-muted-foreground">{Object.keys(p).length} keys</td>
      </tr>
      {open && (
        <tr className="border-border bg-muted/30 border-b">
          <td colSpan={5} className="px-4 py-3">
            <div className="space-y-1 font-mono text-xs">
              {Object.entries(p).map(([k, v]) => (
                <div key={k}><span className="text-violet-400">{k}</span>: <JsonValue value={v} /></div>
              ))}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────

export default function DatabasePage() {
  const [overview, setOverview] = useState<DbOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selection state
  const [activeDb, setActiveDb] = useState<DbType>('mongodb');
  const [activeCollection, setActiveCollection] = useState<string | null>(null);
  const [activeNeo4jLabel, setActiveNeo4jLabel] = useState<string | null>(null);
  const [neo4jLabels, setNeo4jLabels] = useState<string[]>([]);

  // Browse state
  const [browseData, setBrowseData] = useState<BrowseResult | null>(null);
  const [vectorData, setVectorData] = useState<VectorResult | null>(null);
  const [neo4jData, setNeo4jData] = useState<Neo4jBrowseResult | null>(null);
  const [browseLoading, setBrowseLoading] = useState(false);

  // UI state
  const [page, setPage] = useState(1);
  const [vectorOffset, setVectorOffset] = useState(0);
  const [neo4jSkip, setNeo4jSkip] = useState(0);
  const [search, setSearch] = useState('');
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchOverview = useCallback(() => {
    setLoadingOverview(true);
    Promise.all([
      fetch('/api/admin/db-overview').then((r) => r.json()),
      fetch('/api/admin/db/collections').then((r) => r.json()).catch(() => ({ collections: [] })),
    ])
      .then(([ov, colData]) => {
        if (ov.error) { setError(ov.error); return; }
        // Merge live counts into the overview
        if (colData.collections) {
          ov.mongodb.collections = colData.collections;
        }
        setOverview(ov as DbOverview);
      })
      .catch(() => setError('Failed to load database info'))
      .finally(() => setLoadingOverview(false));
  }, []);

  const fetchNeo4jLabels = useCallback(() => {
    fetch('/api/admin/db/neo4j')
      .then((r) => r.json())
      .then((d) => setNeo4jLabels(d.labels ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchOverview();
    fetchNeo4jLabels();
  }, [fetchOverview, fetchNeo4jLabels]);

  // ── Browse MongoDB collection ───────────────────────────────────────────────

  const browseCollection = useCallback(
    (name: string, p = 1, q = search) => {
      setBrowseLoading(true);
      setBrowseData(null);
      const qs = new URLSearchParams({ page: String(p), limit: '20' });
      if (q) qs.set('search', q);
      fetch(`/api/admin/db/collections/${encodeURIComponent(name)}?${qs}`)
        .then((r) => r.json())
        .then((d) => setBrowseData(d))
        .catch(() => setError('Failed to load collection data'))
        .finally(() => setBrowseLoading(false));
    },
    [search]
  );

  const browseVectors = useCallback((offset = 0) => {
    setBrowseLoading(true);
    setVectorData(null);
    fetch(`/api/admin/db/vectors?limit=20&offset=${offset}`)
      .then((r) => r.json())
      .then((d) => setVectorData(d))
      .catch(() => setError('Failed to load vector data'))
      .finally(() => setBrowseLoading(false));
  }, []);

  const browseNeo4j = useCallback((label: string, skip = 0) => {
    setBrowseLoading(true);
    setNeo4jData(null);
    fetch(`/api/admin/db/neo4j?label=${encodeURIComponent(label)}&limit=20&skip=${skip}`)
      .then((r) => r.json())
      .then((d) => setNeo4jData(d))
      .catch(() => setError('Failed to load Neo4j data'))
      .finally(() => setBrowseLoading(false));
  }, []);

  // When user selects a collection
  const selectCollection = (name: string) => {
    setActiveCollection(name);
    setActiveNeo4jLabel(null);
    setPage(1);
    setSearch('');
    browseCollection(name, 1, '');
  };

  const selectNeo4jLabel = (label: string) => {
    setActiveNeo4jLabel(label);
    setActiveCollection(null);
    setNeo4jSkip(0);
    browseNeo4j(label, 0);
  };

  // Search debounce
  const handleSearch = (q: string) => {
    setSearch(q);
    if (searchTimer.current !== null) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      if (activeCollection) {
        setPage(1);
        browseCollection(activeCollection, 1, q);
      }
    }, 350);
  };

  // Page change
  const handlePage = (p: number) => {
    setPage(p);
    if (activeCollection) browseCollection(activeCollection, p);
  };

  // Derive columns from first document
  const getColumns = (docs: Record<string, unknown>[]) => {
    if (!docs.length) return [];
    const keys = new Set<string>();
    docs.slice(0, 5).forEach((d) => Object.keys(d).forEach((k) => keys.add(k)));
    return [...keys].slice(0, 10); // cap at 10 visible columns
  };

  // ── Render sidebar ─────────────────────────────────────────────────────────

  const dbItems: { key: DbType; label: string; icon: React.ReactNode; color: string; dot: boolean }[] = [
    { key: 'mongodb', label: 'MongoDB', icon: <Database className="h-4 w-4" />, color: 'text-emerald-500', dot: overview?.mongodb.available ?? false },
    { key: 'neo4j', label: 'Neo4j Graph', icon: <Layers className="h-4 w-4" />, color: 'text-blue-500', dot: overview?.neo4j.available ?? false },
    { key: 'qdrant', label: 'Qdrant Vectors', icon: <Cpu className="h-4 w-4" />, color: 'text-violet-500', dot: overview?.qdrant.available ?? false },
    { key: 'livekit', label: 'LiveKit', icon: <Server className="h-4 w-4" />, color: 'text-amber-500', dot: true },
  ];

  // ── Main content panel ─────────────────────────────────────────────────────

  function renderContent() {
    if (activeDb === 'mongodb' && activeCollection) {
      const docs = browseData?.documents ?? [];
      const cols = getColumns(docs);
      return (
        <div className="flex h-full flex-col">
          {/* Top bar */}
          <div className="border-border flex shrink-0 items-center gap-3 border-b px-4 py-2">
            <Table2 className="text-muted-foreground h-4 w-4" />
            <span className="text-foreground font-semibold">{activeCollection}</span>
            {browseData?.total !== undefined && (
              <Badge color="gray">{browseData.total.toLocaleString()} docs</Badge>
            )}
            <div className="relative ml-auto">
              <Search className="text-muted-foreground absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2" />
              <input
                className="border-border bg-background text-foreground focus:ring-primary/50 w-56 rounded border py-1.5 pl-7 pr-3 text-xs focus:ring-1 focus:outline-none"
                placeholder="Search…"
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
              />
            </div>
          </div>

          {/* Table */}
          <div className="min-h-0 flex-1 overflow-auto">
            {browseLoading ? (
              <div className="flex items-center justify-center py-20 text-muted-foreground">
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Loading…
              </div>
            ) : docs.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">No documents found.</p>
            ) : (
              <table className="w-full text-xs">
                <thead className="border-border sticky top-0 border-b bg-card">
                  <tr>
                    <th className="w-6 px-2 py-2" />
                    {cols.map((c) => (
                      <th key={c} className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {docs.map((row, i) => (
                    <ExpandableRow key={i} row={row} cols={cols} />
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination */}
          {!browseLoading && browseData && (
            <div className="border-border flex shrink-0 items-center justify-between border-t px-4 py-2">
              <span className="text-xs text-muted-foreground">
                Page {browseData.page} of {browseData.pages}
              </span>
              <Pagination page={browseData.page ?? 1} pages={browseData.pages ?? 1} onPage={handlePage} />
            </div>
          )}
        </div>
      );
    }

    if (activeDb === 'neo4j' && activeNeo4jLabel) {
      const nodes = neo4jData?.nodes ?? [];
      const cols = getColumns(nodes);
      const total = neo4jData?.total ?? 0;
      const pages = Math.ceil(total / 20);
      const currentPage = Math.floor(neo4jSkip / 20) + 1;
      return (
        <div className="flex h-full flex-col">
          <div className="border-border flex shrink-0 items-center gap-3 border-b px-4 py-2">
            <Layers className="text-blue-500 h-4 w-4" />
            <span className="text-foreground font-semibold">{activeNeo4jLabel}</span>
            <Badge color="blue">{total.toLocaleString()} nodes</Badge>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            {browseLoading ? (
              <div className="flex items-center justify-center py-20 text-muted-foreground">
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Loading…
              </div>
            ) : nodes.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">No nodes found.</p>
            ) : (
              <table className="w-full text-xs">
                <thead className="border-border sticky top-0 border-b bg-card">
                  <tr>
                    <th className="w-6 px-2 py-2" />
                    {cols.map((c) => (
                      <th key={c} className="px-3 py-2 text-left font-semibold text-muted-foreground">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {nodes.map((row, i) => <ExpandableRow key={i} row={row} cols={cols} />)}
                </tbody>
              </table>
            )}
          </div>
          <div className="border-border flex shrink-0 items-center justify-between border-t px-4 py-2">
            <span className="text-xs text-muted-foreground">Page {currentPage} of {pages || 1}</span>
            <Pagination
              page={currentPage}
              pages={pages || 1}
              onPage={(p) => {
                const skip = (p - 1) * 20;
                setNeo4jSkip(skip);
                browseNeo4j(activeNeo4jLabel, skip);
              }}
            />
          </div>
        </div>
      );
    }

    if (activeDb === 'qdrant') {
      const points = vectorData?.points ?? [];
      const total = vectorData?.total ?? 0;

      // If data hasn't been fetched yet, show the overview card
      if (!vectorData && !browseLoading) {
        return (
          <div className="p-6">
            <h2 className="text-foreground mb-4 text-lg font-semibold">Qdrant — Vector Collection</h2>
            <div className="border-border bg-background rounded-lg border px-4 py-3 max-w-xs">
              <p className="text-foreground text-sm font-medium">verihire_vectors</p>
              <p className="text-muted-foreground text-xs mt-1">{overview?.qdrant.info}</p>
              <button
                onClick={() => { browseVectors(0); setVectorOffset(0); }}
                className="mt-3 text-xs text-primary hover:underline"
              >
                Browse points →
              </button>
            </div>
          </div>
        );
      }

      return (
        <div className="flex h-full flex-col">
          <div className="border-border flex shrink-0 items-center gap-3 border-b px-4 py-2">
            <Cpu className="text-violet-500 h-4 w-4" />
            <span className="text-foreground font-semibold">verihire_vectors</span>
            <Badge color="violet">{total.toLocaleString()} vectors</Badge>
            {vectorData?.note && <Badge color="gray">{vectorData.note}</Badge>}
            <button
              className="ml-auto flex items-center gap-1 rounded border border-border px-2 py-1 text-xs hover:bg-accent"
              onClick={() => browseVectors(0)}
            >
              <RefreshCw className="h-3 w-3" /> Refresh
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            {browseLoading ? (
              <div className="flex items-center justify-center py-20 text-muted-foreground">
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Loading…
              </div>
            ) : points.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                {total === 0 ? 'No vectors stored yet.' : 'Loaded — no points returned.'}
              </p>
            ) : (
              <table className="w-full text-xs">
                <thead className="border-border sticky top-0 border-b bg-card">
                  <tr>
                    <th className="w-6 px-2 py-2" />
                    <th className="px-3 py-2 text-left font-semibold text-muted-foreground">id</th>
                    <th className="px-3 py-2 text-left font-semibold text-muted-foreground">type</th>
                    <th className="px-3 py-2 text-left font-semibold text-muted-foreground">title / text</th>
                    <th className="px-3 py-2 text-left font-semibold text-muted-foreground">payload</th>
                  </tr>
                </thead>
                <tbody>
                  {points.map((pt, i) => (
                    <VectorRow key={i} pt={pt} />
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="border-border flex shrink-0 items-center justify-between border-t px-4 py-2">
            <span className="text-xs text-muted-foreground">Showing {points.length} of {total}</span>
            <div className="flex gap-2">
              <button
                disabled={vectorOffset === 0}
                onClick={() => { const o = Math.max(0, vectorOffset - 20); setVectorOffset(o); browseVectors(o); }}
                className="flex items-center gap-1 rounded border border-border px-2 py-1 text-xs hover:bg-accent disabled:opacity-40"
              >
                <ChevronLeft className="h-3 w-3" /> Prev
              </button>
              <button
                disabled={!vectorData?.next_page_offset && vectorData?.next_page_offset !== 0}
                onClick={() => {
                  const o = typeof vectorData?.next_page_offset === 'number'
                    ? vectorData.next_page_offset
                    : vectorOffset + 20;
                  setVectorOffset(o);
                  browseVectors(o);
                }}
                className="flex items-center gap-1 rounded border border-border px-2 py-1 text-xs hover:bg-accent disabled:opacity-40"
              >
                Next <ChevronRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (activeDb === 'livekit') {
      return (
        <div className="flex h-full items-center justify-center">
          <div className="text-center">
            <Server className="mx-auto mb-3 h-10 w-10 text-amber-500/40" />
            <p className="text-foreground font-semibold">LiveKit</p>
            <p className="mt-1 text-sm text-muted-foreground font-mono">{overview?.livekit.url}</p>
            <a href="/admin/rooms" className="mt-4 inline-block text-sm text-primary hover:underline">
              Manage active rooms →
            </a>
          </div>
        </div>
      );
    }

    // Default: overview stats for the active DB
    if (activeDb === 'mongodb' && overview?.mongodb) {
      return (
        <div className="p-6">
          <h2 className="text-foreground mb-4 text-lg font-semibold">MongoDB — Collections</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {overview.mongodb.collections.map((c) => (
              <button
                key={c.name}
                onClick={() => selectCollection(c.name)}
                className="border-border bg-background hover:bg-accent rounded-lg border px-4 py-3 text-left transition-colors"
              >
                <p className="text-foreground text-sm font-medium">{c.name}</p>
                <p className="mt-0.5 text-xl font-bold text-emerald-500">{c.count.toLocaleString()}</p>
                <p className="text-muted-foreground text-xs">docs — click to browse</p>
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (activeDb === 'neo4j' && overview?.neo4j) {
      return (
        <div className="p-6">
          <h2 className="text-foreground mb-4 text-lg font-semibold">Neo4j — Node Labels</h2>
          {neo4jLabels.length === 0 ? (
            <p className="text-muted-foreground text-sm">No labels found or Neo4j not connected.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {neo4jLabels.map((label) => {
                const count = overview.neo4j.nodeCounts.find((n) => n.label === label)?.count ?? '?';
                return (
                  <button
                    key={label}
                    onClick={() => selectNeo4jLabel(label)}
                    className="border-border bg-background hover:bg-accent rounded-lg border px-4 py-3 text-left transition-colors"
                  >
                    <p className="text-foreground text-sm font-medium">{label}</p>
                    <p className="mt-0.5 text-xl font-bold text-blue-500">{typeof count === 'number' ? count.toLocaleString() : count}</p>
                    <p className="text-muted-foreground text-xs">nodes — click to browse</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    return null;
  }

  return (
    <div className="bg-background flex h-[calc(100vh-56px)] overflow-hidden">
      {/* ── Sidebar ── */}
      <aside className="bg-card border-border flex w-56 shrink-0 flex-col border-r">
        <div className="border-border flex items-center justify-between border-b px-3 py-3">
          <span className="text-foreground text-sm font-bold">Database Explorer</span>
          <button
            onClick={() => { fetchOverview(); fetchNeo4jLabels(); }}
            disabled={loadingOverview}
            className="text-muted-foreground hover:text-foreground"
            title="Refresh"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-2">
          {dbItems.map(({ key, label, icon, color, dot }) => (
            <div key={key}>
              <button
                onClick={() => {
                  setActiveDb(key);
                  setActiveCollection(null);
                  setActiveNeo4jLabel(null);
                  setBrowseData(null);
                  setNeo4jData(null);
                  if (key === 'qdrant') { browseVectors(0); setVectorOffset(0); }
                }}
                className={`flex w-full items-center gap-2 px-3 py-2 text-sm transition-colors ${
                  activeDb === key && !activeCollection && !activeNeo4jLabel
                    ? 'bg-accent text-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                }`}
              >
                <span className={color}>{icon}</span>
                <span className="flex-1 text-left">{label}</span>
                <span className={`h-2 w-2 rounded-full ${dot ? 'bg-emerald-500' : 'bg-red-500'}`} />
              </button>

              {/* MongoDB sub-collections */}
              {key === 'mongodb' && activeDb === 'mongodb' && overview?.mongodb.collections && (
                <div className="ml-3 border-l border-border pl-2 pb-1">
                  {overview.mongodb.collections.map((c) => (
                    <button
                      key={c.name}
                      onClick={() => selectCollection(c.name)}
                      className={`flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-xs transition-colors ${
                        activeCollection === c.name
                          ? 'bg-accent text-foreground'
                          : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                      }`}
                    >
                      <Table2 className="h-3 w-3 shrink-0 opacity-60" />
                      <span className="flex-1 truncate">{c.name}</span>
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{c.count}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Neo4j sub-labels */}
              {key === 'neo4j' && activeDb === 'neo4j' && neo4jLabels.length > 0 && (
                <div className="ml-3 border-l border-border pl-2 pb-1">
                  {neo4jLabels.map((lbl) => (
                    <button
                      key={lbl}
                      onClick={() => selectNeo4jLabel(lbl)}
                      className={`flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-xs transition-colors ${
                        activeNeo4jLabel === lbl
                          ? 'bg-accent text-foreground'
                          : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                      }`}
                    >
                      <Layers className="h-3 w-3 shrink-0 opacity-60" />
                      <span className="flex-1 truncate">{lbl}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="border-border border-t px-3 py-2">
          <p className="text-[10px] text-muted-foreground">4 databases connected</p>
        </div>
      </aside>

      {/* ── Main content ── */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Error toast */}
        {error && (
          <div className="shrink-0 px-4 pt-3">
            <div className="mb-2 flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <p className="flex-1">{error}</p>
              <button onClick={() => setError(null)} className="text-red-500">✕</button>
            </div>
          </div>
        )}

        <div className="min-h-0 flex-1">
          {loadingOverview && !overview ? (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              <RefreshCw className="mr-2 h-5 w-5 animate-spin" /> Loading…
            </div>
          ) : overview ? (
            renderContent()
          ) : null}
        </div>
      </div>
    </div>
  );
}
