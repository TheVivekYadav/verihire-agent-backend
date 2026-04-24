'use client';

import { ArrowLeft, CheckCircle, Cpu, Loader2, RotateCcw, RefreshCw, Save, Trophy, Zap } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { GatePalette } from '@/components/dl/gate-palette';
import { CircuitCanvas } from '@/components/dl/circuit-canvas';
import { AiObserver } from '@/components/dl/ai-observer';
import { TruthTable } from '@/components/dl/truth-table';
import { evaluateCanvas } from '@/components/dl/gate-evaluator';
import type { AiMessage, CanvasGate, DlCircuit, GateType, Wire } from '@/components/dl/types';

const DIFFICULTY_BADGE: Record<string, string> = {
  easy:   'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  medium: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  hard:   'bg-rose-500/20 text-rose-300 border-rose-500/30',
};

export default function CircuitBuilderPage() {
  const { circuitId } = useParams() as { circuitId: string };
  const router = useRouter();

  // ─── Circuit data ───────────────────────────────────────────────
  const [circuit, setCircuit] = useState<DlCircuit | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);

  // ─── Truth table ────────────────────────────────────────────────
  const [ttHeaders, setTtHeaders] = useState<string[]>([]);
  const [ttRows, setTtRows]       = useState<Record<string, number>[]>([]);

  // ─── Canvas state ───────────────────────────────────────────────
  const [gates, setGates]           = useState<CanvasGate[]>([]);
  const [wires, setWires]           = useState<Wire[]>([]);
  const [signals, setSignals]       = useState<Record<string, number>>({});
  const [inputValues, setInputValues] = useState<Record<string, number>>({});
  const [dragGate, setDragGate] = useState<{ type: GateType; subCircuitId?: string } | null>(null);
  const [components, setComponents] = useState<DlCircuit[]>([]);
  const [activeTab, setActiveTab]   = useState<'build' | 'live'>('live');

  // ─── Live simulation (pre-built circuit) ──────────────────────
  const [liveInputs, setLiveInputs] = useState<Record<string, number>>({});
  const [liveSignals, setLiveSignals] = useState<Record<string, number>>({});
  const [liveOutputs, setLiveOutputs] = useState<Record<string, number>>({});
  const [simulating, setSimulating]   = useState(false);
  const [verifying, setVerifying]     = useState(false);
  const [verifyStatus, setVerifyStatus] = useState<{ type: 'success' | 'error' | 'none'; message: string }>({ type: 'none', message: '' });
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ─── AI observer ────────────────────────────────────────────────
  const [aiMessages, setAiMessages] = useState<AiMessage[]>([]);
  const [unlockedHintTs, setUnlockedHintTs] = useState<Set<number>>(new Set());
  const [observing, setObserving]   = useState(false);
  const [startingSession, setStartingSession] = useState(false);
  const aiDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const interactionCount = useRef(0);

  const hintsUsed = unlockedHintTs.size;
  const maxHints = 3;

  const handleUnlockHint = (ts: number) => {
    setUnlockedHintTs(prev => {
      const next = new Set(prev);
      next.add(ts);
      return next;
    });
  };

  // ─── Load circuit + truth table ─────────────────────────────────
  useEffect(() => {
    if (!circuitId) return;
    Promise.all([
      fetch(`/api/dl/circuits/${circuitId}`).then(r => r.json()),
      fetch(`/api/dl/circuits/${circuitId}/truth-table`).then(r => r.json()),
    ]).then(([cData, ttData]) => {
      if (cData.error) { setError(cData.error); return; }
      const c: DlCircuit = cData.circuit;
      setCircuit(c);
      const init: Record<string, number> = {};
      c.inputs.forEach(k => { init[k] = 0; });
      setLiveInputs(init);
      if (!ttData.error) {
        setTtHeaders(ttData.headers ?? []);
        setTtRows(ttData.rows ?? []);
      }
      setAiMessages([{
        text: `Welcome! This is the "${c.title}" circuit. Toggle inputs on the right, or switch to Build mode to construct your own circuit. I'll observe and ask questions as you explore.`,
        type: 'system',
        ts: Date.now(),
      }]);
    }).catch(() => setError('Failed to load circuit'))
      .finally(() => setLoading(false));

    // Load user components
    fetch('/api/dl/components')
      .then(r => r.json())
      .then(data => { if (data.components) setComponents(data.components); });
  }, [circuitId]);

  // ─── Live simulation (debounced) ────────────────────────────────
  const runLiveSim = useCallback(async (inp: Record<string, number>) => {
    if (!circuitId) return;
    setSimulating(true);
    try {
      const res = await fetch(`/api/dl/circuits/${circuitId}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inputs: inp }),
      });
      const data = await res.json();
      if (res.ok) { setLiveSignals(data.signals ?? {}); setLiveOutputs(data.outputs ?? {}); }
    } finally { setSimulating(false); }
  }, [circuitId]);

  useEffect(() => {
    if (!circuit) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => void runLiveSim(liveInputs), 200);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [liveInputs, circuit, runLiveSim]);

  // ─── AI Observer (debounced 3 s after input changes) ────────────
  const triggerObserver = useCallback((inp: Record<string, number>, sigs: Record<string, number>) => {
    if (aiDebounce.current) clearTimeout(aiDebounce.current);
    aiDebounce.current = setTimeout(async () => {
      setObserving(true);
      interactionCount.current += 1;
      try {
        const res = await fetch(`/api/dl/circuits/${circuitId}/observe`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ inputs: inp, signals: sigs, interactionCount: interactionCount.current }),
        });
        const data = await res.json();
        if (res.ok && data.message) {
          setAiMessages(prev => [...prev, { text: data.message, type: data.type ?? 'insight', ts: Date.now() }]);
        }
      } catch { /* silent */ } finally { setObserving(false); }
    }, 3000);
  }, [circuitId]);

  const toggleLiveInput = (name: string) => {
    setLiveInputs(prev => {
      const updated = { ...prev, [name]: prev[name] === 1 ? 0 : 1 };
      triggerObserver(updated, liveSignals);
      return updated;
    });
  };

  // Also trigger AI when user builds on canvas
  useEffect(() => {
    if (activeTab === 'build' && gates.length > 0) {
      triggerObserver(inputValues, signals);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signals, gates.length]);

  // ─── Start interview session ─────────────────────────────────────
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
    } finally { setStartingSession(false); }
  }

  // ─── Input toggles for canvas INPUT gates ────────────────────────
  const toggleCanvasInput = (id: string) => {
    setInputValues(prev => {
      const updated = { ...prev, [id]: prev[id] === 1 ? 0 : 1 };
      return updated;
    });
  };

  // ─── Reset canvas ────────────────────────────────────────────────
  const resetCanvas = () => { setGates([]); setWires([]); setSignals({}); setInputValues({}); setVerifyStatus({ type: 'none', message: '' }); };

  // ─── Verify Solution ─────────────────────────────────────────────
  const handleVerifySolution = () => {
    if (!circuit || gates.length === 0) return;
    setVerifying(true);
    setVerifyStatus({ type: 'none', message: '' });

    try {
      const inputGates = gates.filter(g => g.type === 'INPUT').sort((a, b) => a.id.localeCompare(b.id));
      const outputGates = gates.filter(g => g.type === 'OUTPUT').sort((a, b) => a.id.localeCompare(b.id));

      if (inputGates.length !== circuit.inputs.length) {
        setVerifyStatus({ type: 'error', message: `Expected ${circuit.inputs.length} inputs, but found ${inputGates.length}.` });
        return;
      }
      if (outputGates.length === 0) {
        setVerifyStatus({ type: 'error', message: "You need at least one OUTPUT gate connected to verify." });
        return;
      }

      // Map canvas inputs to reference inputs
      // Reference truth table uses circuit.inputs names (e.g. A, B)
      // Canvas uses IN0, IN1 etc.
      const combinations = Math.pow(2, inputGates.length);
      let matches = 0;

      for (let i = 0; i < combinations; i++) {
        // Build input vector for this combo
        const comboInputs: Record<string, number> = {};
        const refInputs: Record<string, number> = {};
        
        inputGates.forEach((g, idx) => {
          const val = (i >> (inputGates.length - 1 - idx)) & 1;
          comboInputs[g.id] = val;
          refInputs[circuit.inputs[idx]] = val;
        });

        // Evaluate canvas
        const wiredGates = gates.map(g => {
          const myWires = wires.filter(w => w.toId === g.id).sort((a, b) => a.toPort - b.toPort);
          return { ...g, inputs: myWires.map(w => ({ sourceId: w.fromId, sourcePort: w.fromPort })) };
        });
        const canvasSignals = evaluateCanvas(wiredGates, comboInputs);

        // Compare with reference row
        const refRow = ttRows.find(row => 
          circuit.inputs.every(name => row[name] === refInputs[name])
        );

        if (refRow) {
          const allOutputsMatch = outputGates.every((og, idx) => {
            const actual = canvasSignals[og.id] ?? 0;
            const expected = refRow[circuit.outputs[idx]] ?? 0;
            return actual === expected;
          });
          if (allOutputsMatch) matches++;
        }
      }

      if (matches === combinations) {
        setVerifyStatus({ type: 'success', message: "Perfect! Your circuit logic matches the goal exactly." });
      } else {
        setVerifyStatus({ type: 'error', message: `Logic mismatch. Passed ${matches}/${combinations} test cases.` });
      }
    } catch (err) {
      setVerifyStatus({ type: 'error', message: "Verification failed due to a circuit error." });
    } finally {
      setVerifying(false);
    }
  };

  // ─── Save as Component ───────────────────────────────────────────
  const handleSaveComponent = async () => {
    const name = prompt('Enter a name for this component (e.g. HALF_ADDER):');
    if (!name) return;
    
    const description = prompt('Enter a brief description:');
    
    const inputNodes = gates.filter(g => g.type === 'INPUT');
    const outputNodes = gates.filter(g => g.type === 'OUTPUT');
    
    if (inputNodes.length === 0 || outputNodes.length === 0) {
      alert('Your component needs at least one Input and one Output port.');
      return;
    }
    
    const data = {
      title: name,
      description: description || `Custom component: ${name}`,
      difficulty: 'medium',
      category: 'User Component',
      tags: ['custom'],
      inputs: inputNodes.map(g => g.id),
      outputs: outputNodes.map(g => g.id),
      gates: gates.map(g => ({
        id: g.id,
        type: g.type,
        inputs: wires.filter(w => w.toId === g.id).map(w => ({ sourceId: w.fromId, sourcePort: w.fromPort })),
        subCircuitId: g.subCircuitId,
        label: g.label
      })),
      conceptualNotes: `Internal logic for ${name}`
    };
    
    try {
      const res = await fetch('/api/dl/components', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (res.ok) {
        alert('Component saved! It will now appear in your palette.');
        const cData = await fetch('/api/dl/components').then(r => r.json());
        if (cData.components) setComponents(cData.components);
      } else {
        const errData = await res.json();
        alert(`Error saving component: ${errData.error}`);
      }
    } catch {
      alert('Failed to save component.');
    }
  };

  // ─── Loading / error states ──────────────────────────────────────
  if (loading) return (
    <div className="flex h-screen items-center justify-center bg-[#0a140e]">
      <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
    </div>
  );
  if (!circuit) return (
    <div className="flex h-screen flex-col items-center justify-center gap-4 bg-[#0a140e]">
      <p className="text-white/50">{error ?? 'Circuit not found.'}</p>
      <Link href="/dl" className="text-sm text-emerald-400 underline">Back to circuits</Link>
    </div>
  );

  const inputGatesOnCanvas = gates.filter(g => g.type === 'INPUT');

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0a140e] text-white">
      {/* ── Header ── */}
      <header className="flex shrink-0 items-center gap-3 border-b border-white/10 bg-[#0d1a10] px-4 py-3">
        <Link href="/dl" className="text-white/40 hover:text-white transition-colors">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <Cpu className="h-4 w-4 text-emerald-400" />
        <h1 className="flex-1 truncate text-sm font-bold">{circuit.title}</h1>
        <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold capitalize ${DIFFICULTY_BADGE[circuit.difficulty] ?? ''}`}>
          {circuit.difficulty}
        </span>
        <span className="text-[10px] text-white/30">{circuit.category}</span>
      </header>

      {/* ── Body: AI | Main | Gates ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Left: AI Observer ── */}
        <aside className="hidden w-52 shrink-0 flex-col border-r border-white/10 bg-[#0d1a10] md:flex">
          <AiObserver
            messages={aiMessages}
            observing={observing}
            onStartSession={() => void handleStartSession()}
            starting={startingSession}
            unlockedHintTs={unlockedHintTs}
            hintsUsed={hintsUsed}
            maxHints={maxHints}
            onUnlockHint={handleUnlockHint}
          />
        </aside>

        {/* ── Center ── */}
        <main className="flex flex-1 flex-col overflow-hidden">
          {/* Tab bar */}
          <div className="flex shrink-0 items-center gap-1 border-b border-white/10 bg-[#0d1a10] px-4 py-2">
            {(['live', 'build'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                  activeTab === tab
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-white/40 hover:text-white'
                }`}
              >
                {tab === 'live' ? '⚡ Live Simulation' : '🔧 Build Mode'}
              </button>
            ))}
            {activeTab === 'build' && (
              <div className="ml-auto flex items-center gap-3">
                <button 
                  onClick={handleVerifySolution}
                  disabled={verifying || gates.length === 0}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-bold transition-all border ${
                    verifyStatus.type === 'success' 
                      ? 'bg-emerald-500 text-black border-emerald-400' 
                      : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                  }`}
                >
                  {verifying ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle className="h-3 w-3" />}
                  {verifyStatus.type === 'success' ? 'Verified!' : 'Check Solution'}
                </button>
                <button 
                  onClick={handleSaveComponent}
                  className="flex items-center gap-1.5 rounded-lg bg-white/5 px-2.5 py-1 text-[10px] font-bold text-white/70 hover:bg-white/10 transition-all border border-white/10"
                >
                  <Save className="h-3 w-3" /> Save Component
                </button>
                <button onClick={resetCanvas} className="flex items-center gap-1 text-[11px] text-white/30 hover:text-white transition-colors">
                  <RotateCcw className="h-3 w-3" /> Reset
                </button>
              </div>
            )}
          </div>

          {activeTab === 'live' ? (
            /* ── Live Simulation ── */
            <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
              {/* Description */}
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <h2 className="mb-1.5 text-sm font-semibold text-white">About this Circuit</h2>
                <p className="text-xs leading-relaxed text-white/60">{circuit.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {circuit.tags.map(t => (
                    <span key={t} className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-white/50">{t}</span>
                  ))}
                </div>
              </div>

              {/* Input toggles */}
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-white/40">Toggle Inputs</p>
                  {simulating && <RefreshCw className="h-3 w-3 animate-spin text-emerald-400" />}
                </div>
                <div className="space-y-3">
                  {circuit.inputs.map(inp => (
                    <div key={inp} className="flex items-center gap-3">
                      <span className="w-8 font-mono text-sm font-bold text-white">{inp}</span>
                      <button
                        onClick={() => toggleLiveInput(inp)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                          liveInputs[inp] === 1 ? 'bg-emerald-500' : 'bg-white/10'
                        }`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          liveInputs[inp] === 1 ? 'translate-x-6' : 'translate-x-1'
                        }`} />
                      </button>
                      <span className={`font-mono text-sm font-bold ${liveInputs[inp] === 1 ? 'text-emerald-400' : 'text-white/30'}`}>
                        {liveInputs[inp]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Outputs */}
              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <p className="mb-3 text-[10px] font-semibold uppercase tracking-widest text-white/40">Outputs</p>
                {circuit.outputs.map(outId => (
                  <div key={outId} className="flex items-center justify-between py-1.5">
                    <span className="font-mono text-sm text-white/70">{outId}</span>
                    <span className={`rounded-full px-3 py-1 font-mono text-sm font-bold ${
                      liveOutputs[outId] === 1
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : liveOutputs[outId] === 0
                        ? 'bg-rose-500/20 text-rose-400'
                        : 'bg-white/5 text-white/30'
                    }`}>
                      {liveOutputs[outId] ?? '—'}
                    </span>
                  </div>
                ))}
              </div>

              {/* Truth table */}
              {ttRows.length > 0 && (
                <div>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-white/40">Truth Table</p>
                  <TruthTable
                    headers={ttHeaders}
                    rows={ttRows}
                    activeInputs={liveInputs}
                    outputKeys={circuit.outputs}
                  />
                </div>
              )}
            </div>
          ) : (
            /* ── Build Mode Canvas ── */
            <div className="relative flex-1 overflow-hidden">
              {/* Canvas input toggles overlay */}
              <div className="absolute left-3 top-3 z-10 flex flex-col gap-3">
                {/* Circuit Goal */}
                <div className="w-56 rounded-xl border border-emerald-500/30 bg-[#0a140e]/95 p-3 backdrop-blur shadow-xl">
                  <div className="mb-2 flex items-center gap-2">
                    <Zap className="h-3.5 w-3.5 text-emerald-400" />
                    <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">Circuit Goal</p>
                  </div>
                  <p className="text-[11px] leading-relaxed text-white/70">
                    {circuit.description}
                  </p>
                  <div className="mt-3 border-t border-white/5 pt-2">
                    <p className="text-[9px] font-semibold text-white/30 uppercase tracking-tighter">Your Task</p>
                    <p className="mt-0.5 text-[10px] text-white/50">
                      Build this circuit on the canvas using the gate palette on the right. Toggle inputs to verify behavior.
                    </p>
                  </div>
                </div>

                {inputGatesOnCanvas.length > 0 && (
                  <div className="flex flex-col gap-1.5 rounded-xl border border-white/10 bg-[#0a140e]/90 p-3 backdrop-blur">
                    <p className="text-[9px] font-semibold uppercase tracking-widest text-white/30">Inputs</p>
                    {inputGatesOnCanvas.map(g => (
                      <div key={g.id} className="flex items-center gap-2">
                        <span className="w-10 font-mono text-[10px] text-white/60 truncate">{g.id}</span>
                        <button
                          onClick={() => toggleCanvasInput(g.id)}
                          className={`relative h-5 w-9 rounded-full transition-colors ${
                            inputValues[g.id] === 1 ? 'bg-emerald-500' : 'bg-white/10'
                          }`}
                        >
                          <span className={`absolute top-0.5 h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                            inputValues[g.id] === 1 ? 'translate-x-4' : 'translate-x-0.5'
                          }`} />
                        </button>
                        <span className={`font-mono text-[10px] font-bold ${inputValues[g.id] === 1 ? 'text-emerald-400' : 'text-white/30'}`}>
                          {inputValues[g.id] ?? 0}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <CircuitCanvas
                gates={gates}
                wires={wires}
                inputValues={inputValues}
                signals={signals}
                onGatesChange={setGates}
                onWiresChange={setWires}
                onSignalsChange={setSignals}
                dragGate={dragGate}
                onDragConsumed={() => setDragGate(null)}
              />

              {/* Verify status toast */}
              {verifyStatus.type !== 'none' && (
                <div className={`absolute bottom-4 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl border shadow-2xl backdrop-blur flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2 duration-300 ${
                  verifyStatus.type === 'success' ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                }`}>
                  {verifyStatus.type === 'success' ? <Trophy className="h-4 w-4" /> : <Zap className="h-4 w-4" />}
                  <p className="text-xs font-semibold">{verifyStatus.message}</p>
                  <button onClick={() => setVerifyStatus({ type: 'none', message: '' })} className="ml-2 opacity-50 hover:opacity-100">×</button>
                </div>
              )}
            </div>
          )}
        </main>

        {/* ── Right: Gate Palette ── */}
        <aside className="hidden w-20 shrink-0 flex-col border-l border-white/10 bg-[#0d1a10] md:flex overflow-y-auto">
          <div
            onDragStart={() => {/* palette sets type itself */}}
            className="h-full"
          >
            <GatePalette 
              components={components}
              onDragStart={(t, subId) => setDragGate({ type: t, subCircuitId: subId })} 
            />
          </div>
        </aside>
      </div>

      {/* ── Error banner ── */}
      {error && (
        <div className="shrink-0 border-t border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-400">
          {error}
        </div>
      )}
    </div>
  );
}
