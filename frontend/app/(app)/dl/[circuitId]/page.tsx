'use client';

import { ArrowLeft, Cpu, Loader2, Play, Zap } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

interface DlGate {
  id: string;
  type: string;
  inputs: string[];
  label?: string;
}

interface DlCircuit {
  id: string;
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;
  tags: string[];
  inputs: string[];
  outputs: string[];
  gates: DlGate[];
}

const DIFFICULTY_STYLES: Record<string, string> = {
  easy: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  medium: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  hard: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
};

const GATE_COLORS: Record<string, string> = {
  AND: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  OR: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
  NOT: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
  NAND: 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
  NOR: 'bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300',
  XOR: 'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300',
  XNOR: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300',
  BUFFER: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
};

export default function CircuitViewerPage() {
  const params = useParams();
  const router = useRouter();
  const circuitId = params?.circuitId as string;

  const [circuit, setCircuit] = useState<DlCircuit | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Simulation state
  const [inputs, setInputs] = useState<Record<string, number>>({});
  const [signals, setSignals] = useState<Record<string, number>>({});
  const [outputs, setOutputs] = useState<Record<string, number>>({});
  const [simulating, setSimulating] = useState(false);

  // Session start state
  const [startingSession, setStartingSession] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!circuitId) return;
    fetch(`/api/dl/circuits/${circuitId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) { setError(data.error); return; }
        const c: DlCircuit = data.circuit;
        setCircuit(c);
        // Initialise all inputs to 0
        const initInputs: Record<string, number> = {};
        for (const inp of c.inputs) initInputs[inp] = 0;
        setInputs(initInputs);
      })
      .catch(() => setError('Failed to load circuit'))
      .finally(() => setLoading(false));
  }, [circuitId]);

  const runSimulation = useCallback(
    async (currentInputs: Record<string, number>) => {
      if (!circuitId) return;
      setSimulating(true);
      try {
        const res = await fetch(`/api/dl/circuits/${circuitId}/simulate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ inputs: currentInputs }),
        });
        const data = await res.json();
        if (res.ok) {
          setSignals(data.signals ?? {});
          setOutputs(data.outputs ?? {});
        }
      } finally {
        setSimulating(false);
      }
    },
    [circuitId]
  );

  // Auto-simulate whenever inputs change (debounced 200ms)
  useEffect(() => {
    if (!circuit) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void runSimulation(inputs);
    }, 200);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [inputs, circuit, runSimulation]);

  const toggleInput = (name: string) => {
    setInputs((prev) => ({ ...prev, [name]: prev[name] === 1 ? 0 : 1 }));
  };

  async function handleStartSession() {
    setStartingSession(true);
    try {
      const res = await fetch('/api/dl/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ circuitId }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      router.push(`/dl/session/${data.session?.id}`);
    } finally {
      setStartingSession(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="text-muted-foreground h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!circuit) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">{error ?? 'Circuit not found.'}</p>
        <Link href="/dl" className="text-primary text-sm underline">
          Back to circuits
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-background min-h-screen">
      {/* Header */}
      <div className="border-border bg-card border-b px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center gap-4">
          <Link href="/dl" className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-foreground truncate text-lg font-bold">{circuit.title}</h1>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${DIFFICULTY_STYLES[circuit.difficulty]}`}
              >
                {circuit.difficulty}
              </span>
              <span className="text-muted-foreground text-xs">{circuit.category}</span>
            </div>
          </div>
          <button
            onClick={() => void handleStartSession()}
            disabled={startingSession}
            className="flex items-center gap-2 rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
          >
            {startingSession ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Zap className="h-4 w-4" />
            )}
            Start Interview
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-6 py-8">
        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
            {error}
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-2">
          {/* Left: description + gates diagram */}
          <div className="flex flex-col gap-6">
            {/* Description */}
            <div className="border-border bg-card rounded-xl border p-6 shadow-sm">
              <h2 className="text-foreground mb-3 text-base font-semibold">About this Circuit</h2>
              <p className="text-foreground/80 text-sm leading-relaxed">{circuit.description}</p>
              {circuit.tags.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {circuit.tags.map((t) => (
                    <span key={t} className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs">
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Gate diagram */}
            <div className="border-border bg-card rounded-xl border p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <Cpu className="text-muted-foreground h-4 w-4" />
                <h2 className="text-foreground text-base font-semibold">Circuit Diagram</h2>
              </div>

              {/* Input ports */}
              <div className="mb-4">
                <p className="text-muted-foreground mb-2 text-xs font-semibold uppercase tracking-wide">
                  Inputs
                </p>
                <div className="flex flex-wrap gap-2">
                  {circuit.inputs.map((inp) => (
                    <div
                      key={inp}
                      className="border-border bg-muted rounded-lg border px-3 py-1.5 text-xs font-mono font-semibold"
                    >
                      {inp}
                    </div>
                  ))}
                </div>
              </div>

              {/* Gates */}
              <div className="mb-4">
                <p className="text-muted-foreground mb-2 text-xs font-semibold uppercase tracking-wide">
                  Gates
                </p>
                <div className="space-y-2">
                  {circuit.gates.map((g) => (
                    <div key={g.id} className="flex items-center gap-3 text-xs">
                      <span
                        className={`rounded px-2 py-0.5 font-semibold ${GATE_COLORS[g.type] ?? 'bg-muted text-muted-foreground'}`}
                      >
                        {g.type}
                      </span>
                      <span className="text-foreground font-mono font-medium">{g.id}</span>
                      <span className="text-muted-foreground">←</span>
                      <span className="text-muted-foreground font-mono">{g.inputs.join(', ')}</span>
                      {g.label && (
                        <span className="text-muted-foreground italic">({g.label})</span>
                      )}
                      {/* Signal value badge */}
                      {signals[g.id] !== undefined && (
                        <span
                          className={`ml-auto rounded-full px-2 py-0.5 font-mono font-bold ${
                            signals[g.id] === 1
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                          }`}
                        >
                          {signals[g.id]}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Output ports */}
              <div>
                <p className="text-muted-foreground mb-2 text-xs font-semibold uppercase tracking-wide">
                  Outputs
                </p>
                <div className="flex flex-wrap gap-2">
                  {circuit.outputs.map((outId) => (
                    <div
                      key={outId}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-mono font-semibold ${
                        outputs[outId] !== undefined
                          ? outputs[outId] === 1
                            ? 'border-emerald-400 bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'border-rose-400 bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                          : 'border-border bg-muted'
                      }`}
                    >
                      {outId} = {outputs[outId] ?? '?'}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: live simulation panel */}
          <div className="flex flex-col gap-6">
            <div className="border-border bg-card rounded-xl border p-6 shadow-sm">
              <div className="mb-5 flex items-center gap-2">
                <Play className="text-muted-foreground h-4 w-4" />
                <h2 className="text-foreground text-base font-semibold">Live Simulation</h2>
                {simulating && (
                  <Loader2 className="text-muted-foreground ml-auto h-4 w-4 animate-spin" />
                )}
              </div>

              {/* Input toggles */}
              <div className="mb-6 space-y-3">
                <p className="text-muted-foreground text-xs font-semibold uppercase tracking-wide">
                  Toggle Inputs
                </p>
                {circuit.inputs.map((inp) => (
                  <div key={inp} className="flex items-center gap-4">
                    <span className="text-foreground w-8 font-mono text-sm font-semibold">{inp}</span>
                    <button
                      onClick={() => toggleInput(inp)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                        inputs[inp] === 1 ? 'bg-blue-500' : 'bg-muted'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          inputs[inp] === 1 ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                    <span
                      className={`font-mono text-sm font-bold ${
                        inputs[inp] === 1 ? 'text-blue-600 dark:text-blue-400' : 'text-muted-foreground'
                      }`}
                    >
                      {inputs[inp]}
                    </span>
                  </div>
                ))}
              </div>

              {/* Output display */}
              <div className="border-border rounded-xl border bg-black/5 p-4 dark:bg-white/5">
                <p className="text-muted-foreground mb-3 text-xs font-semibold uppercase tracking-wide">
                  Outputs
                </p>
                {circuit.outputs.map((outId) => (
                  <div key={outId} className="flex items-center justify-between py-1.5">
                    <span className="text-foreground font-mono text-sm font-medium">{outId}</span>
                    <span
                      className={`rounded-full px-3 py-1 font-mono text-sm font-bold ${
                        outputs[outId] !== undefined
                          ? outputs[outId] === 1
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {outputs[outId] ?? '—'}
                    </span>
                  </div>
                ))}
              </div>

              {/* Signal map */}
              {Object.keys(signals).length > 0 && (
                <details className="mt-4">
                  <summary className="text-muted-foreground cursor-pointer text-xs font-medium hover:underline">
                    Full signal map ({Object.keys(signals).length} signals)
                  </summary>
                  <div className="mt-3 rounded-lg bg-muted p-3">
                    <div className="grid grid-cols-2 gap-1 font-mono text-xs sm:grid-cols-3">
                      {Object.entries(signals).map(([id, val]) => (
                        <div key={id} className="flex items-center justify-between gap-2 px-1">
                          <span className="text-muted-foreground truncate">{id}</span>
                          <span
                            className={`font-bold ${
                              val === 1
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {val}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </details>
              )}
            </div>

            {/* Start interview CTA */}
            <div className="border-border bg-card rounded-xl border border-dashed p-6 text-center">
              <Zap className="text-blue-500 mx-auto mb-3 h-8 w-8" />
              <h3 className="text-foreground mb-1 font-semibold">Ready for the Interview?</h3>
              <p className="text-muted-foreground mb-4 text-sm">
                Start an AI-powered Q&amp;A session on this circuit. The AI will ask simulation, conceptual, and design questions.
              </p>
              <button
                onClick={() => void handleStartSession()}
                disabled={startingSession}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
              >
                {startingSession ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Zap className="h-4 w-4" />
                )}
                Start Interview Session
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
