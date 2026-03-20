'use client';

import { useEffect, useState } from 'react';
import { Database, RefreshCw, Server, Layers, AlertCircle, CheckCircle2 } from 'lucide-react';

interface CollectionStat {
  name: string;
  count: number;
}

interface NodeCount {
  label: string;
  count: number;
}

interface DbOverview {
  mongodb: {
    available: boolean;
    collections: CollectionStat[];
  };
  neo4j: {
    available: boolean;
    nodeCounts: NodeCount[];
  };
  qdrant: {
    available: boolean;
    info: string;
  };
  livekit: {
    url: string;
  };
}

export default function DatabasePage() {
  const [overview, setOverview] = useState<DbOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOverview = () => {
    setLoading(true);
    setError(null);
    fetch('/api/admin/db-overview')
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else setOverview(data as DbOverview);
      })
      .catch(() => setError('Failed to load database overview'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const totalMongoDocs = overview?.mongodb.collections.reduce((sum, c) => sum + c.count, 0) ?? 0;
  const totalNeo4jNodes = overview?.neo4j.nodeCounts.reduce((sum, n) => sum + n.count, 0) ?? 0;

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Database Overview</h1>
          <p className="mt-1 text-muted-foreground">
            Real-time statistics across all connected databases.
          </p>
        </div>
        <button
          onClick={fetchOverview}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-6 flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {loading && !overview && (
        <div className="flex items-center justify-center py-20 text-muted-foreground">
          <RefreshCw className="mr-2 h-5 w-5 animate-spin" />
          Loading database statistics…
        </div>
      )}

      {overview && (
        <div className="space-y-6">
          {/* MongoDB */}
          <section className="rounded-xl border border-border bg-card p-6">
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-lg bg-emerald-500/10 p-2">
                <Database className="h-5 w-5 text-emerald-500" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-foreground">MongoDB</h2>
                <p className="text-xs text-muted-foreground">
                  {totalMongoDocs.toLocaleString()} total documents
                </p>
              </div>
              <StatusBadge available={overview.mongodb.available} />
            </div>
            {overview.mongodb.available ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {overview.mongodb.collections.map((col) => (
                  <div
                    key={col.name}
                    className="rounded-lg border border-border bg-background px-4 py-3"
                  >
                    <p className="truncate text-sm font-medium text-foreground">{col.name}</p>
                    <p className="mt-0.5 text-xl font-bold text-emerald-500">
                      {col.count.toLocaleString()}
                    </p>
                    <p className="text-xs text-muted-foreground">documents</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">MongoDB is not connected.</p>
            )}
          </section>

          {/* Neo4j */}
          <section className="rounded-xl border border-border bg-card p-6">
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-lg bg-blue-500/10 p-2">
                <Layers className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-foreground">Neo4j Graph DB</h2>
                <p className="text-xs text-muted-foreground">
                  {totalNeo4jNodes.toLocaleString()} total nodes
                </p>
              </div>
              <StatusBadge available={overview.neo4j.available} />
            </div>
            {overview.neo4j.available ? (
              overview.neo4j.nodeCounts.length > 0 ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {overview.neo4j.nodeCounts.map((n) => (
                    <div
                      key={n.label}
                      className="rounded-lg border border-border bg-background px-4 py-3"
                    >
                      <p className="truncate text-sm font-medium text-foreground">{n.label}</p>
                      <p className="mt-0.5 text-xl font-bold text-blue-500">
                        {n.count.toLocaleString()}
                      </p>
                      <p className="text-xs text-muted-foreground">nodes</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No nodes found in graph.</p>
              )
            ) : (
              <p className="text-sm text-muted-foreground">Neo4j is not connected.</p>
            )}
          </section>

          {/* Qdrant */}
          <section className="rounded-xl border border-border bg-card p-6">
            <div className="mb-2 flex items-center gap-3">
              <div className="rounded-lg bg-violet-500/10 p-2">
                <Server className="h-5 w-5 text-violet-500" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-foreground">Qdrant Vector DB</h2>
                <p className="text-xs text-muted-foreground">{overview.qdrant.info}</p>
              </div>
              <StatusBadge available={overview.qdrant.available} />
            </div>
          </section>

          {/* LiveKit */}
          <section className="rounded-xl border border-border bg-card p-6">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-amber-500/10 p-2">
                <Server className="h-5 w-5 text-amber-500" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-foreground">LiveKit</h2>
                <p className="text-xs text-muted-foreground font-mono">{overview.livekit.url}</p>
              </div>
              <StatusBadge available={true} />
            </div>
            <div className="mt-3">
              <a
                href="/admin/rooms"
                className="text-sm text-primary hover:underline"
              >
                Manage active rooms →
              </a>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ available }: { available: boolean }) {
  return (
    <span
      className={`ml-auto flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
        available
          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
          : 'bg-red-500/10 text-red-600 dark:text-red-400'
      }`}
    >
      {available ? (
        <CheckCircle2 className="h-3 w-3" />
      ) : (
        <AlertCircle className="h-3 w-3" />
      )}
      {available ? 'Connected' : 'Unavailable'}
    </span>
  );
}
