'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CanvasGate, DlCircuit, GateType, Wire } from './types';
import { CanvasGateNode, getInPortPos, getOutPortPos, GATE_W, GATE_H } from './canvas-gate';
import { evaluateCanvas } from './gate-evaluator';

interface Props {
  gates: CanvasGate[];
  wires: Wire[];
  inputValues: Record<string, number>;
  signals: Record<string, number>;
  onGatesChange: (g: CanvasGate[]) => void;
  onWiresChange: (w: Wire[]) => void;
  onSignalsChange: (s: Record<string, number>) => void;
  dragGate: { type: GateType; subCircuitId?: string } | null;
  onDragConsumed: () => void;
}

let idSeq = 1;
const uid = () => `g${idSeq++}_${Math.random().toString(36).slice(2, 6)}`;
const wid = () => `w${idSeq++}`;

export function CircuitCanvas({
  gates, wires, inputValues, signals,
  onGatesChange, onWiresChange, onSignalsChange,
  dragGate, onDragConsumed,
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [connectingFrom, setConnectingFrom] = useState<{ id: string; port: number; side: 'in' | 'out' } | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const dragging = useRef<{ id: string; ox: number; oy: number } | null>(null);

  /* ── recompute signals whenever gates/wires/inputs change ── */
  const recompute = useCallback((gs: CanvasGate[], ws: Wire[], iv: Record<string, number>) => {
    // Build gate list with wired inputs
    const wiredGates = gs.map(g => {
      const myWires = ws.filter(w => w.toId === g.id).sort((a, b) => a.toPort - b.toPort);
      // Map inputs to { sourceId, sourcePort } for the evaluator
      const mappedInputs = myWires.map(w => ({ sourceId: w.fromId, sourcePort: w.fromPort }));
      return { ...g, inputs: mappedInputs };
    });
    const sigs = evaluateCanvas(wiredGates, iv);
    onSignalsChange(sigs);
  }, [onSignalsChange]);

  /* ── auto-recompute when anything changes ── */
  useEffect(() => {
    recompute(gates, wires, inputValues);
  }, [gates, wires, inputValues, recompute]);

  /* ── SVG coordinate helper ── */
  const svgCoords = (e: React.MouseEvent | MouseEvent) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  /* ── Drop gate from palette ── */
  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    if (!dragGate) return;
    const { x, y } = svgCoords(e);
    const { type, subCircuitId } = dragGate;
    const isInput = type === 'INPUT';
    const label = isInput ? `IN${gates.filter(g => g.type === 'INPUT').length}` : undefined;
    
    let subData: DlCircuit | undefined;
    if (type === 'CUSTOM' && subCircuitId) {
       // Fetch sub-circuit data for rendering ports
       const res = await fetch(`/api/dl/circuits/${subCircuitId}`);
       const data = await res.json();
       if (data.circuit) subData = data.circuit;
    }

    const newGate: CanvasGate = {
      id: isInput ? (label ?? uid()) : uid(),
      type: type,
      x: x - GATE_W / 2,
      y: y - GATE_H / 2,
      inputs: [],
      label,
      subCircuitId,
      subCircuitData: subData,
    };
    const updated = [...gates, newGate];
    onGatesChange(updated);
    const newInputs = isInput ? { ...inputValues, [newGate.id]: 0 } : inputValues;
    recompute(updated, wires, newInputs);
    onDragConsumed();
  };

  /* ── Gate drag (move) ── */
  const handleGateMouseDown = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (connectingFrom) return;
    setSelected(id);
    const { x, y } = svgCoords(e);
    const g = gates.find(g => g.id === id)!;
    dragging.current = { id, ox: x - g.x, oy: y - g.y };
  };

  const handleSvgMouseMove = (e: React.MouseEvent) => {
    const { x, y } = svgCoords(e);
    setMousePos({ x, y });
    if (!dragging.current) return;
    const { id, ox, oy } = dragging.current;
    const updated = gates.map(g => g.id === id ? { ...g, x: x - ox, y: y - oy } : g);
    onGatesChange(updated);
  };

  const handleSvgMouseUp = () => { dragging.current = null; };

  /* ── Wire drawing ── */
  const handlePortClick = (gateId: string, portIdx: number, side: 'in' | 'out') => {
    if (!connectingFrom) {
      setConnectingFrom({ id: gateId, port: portIdx, side });
      return;
    }

    // If clicked the same port or same side, just reset or start new
    if (connectingFrom.id === gateId && connectingFrom.side === side) {
      setConnectingFrom(null);
      return;
    }

    // Must connect different sides
    if (connectingFrom.side === side) {
      setConnectingFrom({ id: gateId, port: portIdx, side }); // switch start point
      return;
    }

    // Determine from/to
    const from = connectingFrom.side === 'out' ? connectingFrom : { id: gateId, port: portIdx };
    const to   = connectingFrom.side === 'in'  ? connectingFrom : { id: gateId, port: portIdx };

    // avoid duplicate
    const dup = wires.find(w => w.fromId === from.id && w.fromPort === from.port && w.toId === to.id && w.toPort === to.port);
    if (dup) { setConnectingFrom(null); return; }

    // Remove existing wire on the 'to' port (input port)
    // Most logic simulators allow only one wire per input port
    const filteredWires = wires.filter(w => !(w.toId === to.id && w.toPort === to.port));

    const newWire: Wire = { 
      id: wid(), 
      fromId: from.id, 
      fromPort: from.port, 
      toId: to.id, 
      toPort: to.port 
    };
    const updated = [...filteredWires, newWire];
    onWiresChange(updated);
    recompute(gates, updated, inputValues);
    setConnectingFrom(null);
  };

  /* ── Delete selected ── */
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.key === 'Delete' || e.key === 'Backspace') && selected) {
      const gs = gates.filter(g => g.id !== selected);
      const ws = wires.filter(w => w.fromId !== selected && w.toId !== selected);
      onGatesChange(gs);
      onWiresChange(ws);
      setSelected(null);
      recompute(gs, ws, inputValues);
    }
  };

  return (
    <svg
      ref={svgRef}
      className="h-full w-full"
      style={{ background: 'transparent' }}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseMove={handleSvgMouseMove}
      onMouseUp={handleSvgMouseUp}
      onDragOver={e => e.preventDefault()}
      onDrop={handleDrop}
      onClick={(e) => {
        // Only clear if we clicked the SVG background directly
        if (e.target === svgRef.current && !dragging.current) {
          setSelected(null);
          setConnectingFrom(null);
        }
      }}
    >
      {/* Grid dots */}
      <defs>
        <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="12" cy="12" r="0.8" fill="#10b98122" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#grid)" />

      {/* Wires */}
      {wires.map(w => {
        const from = gates.find(g => g.id === w.fromId);
        const to   = gates.find(g => g.id === w.toId);
        if (!from || !to) return null;
        const s = getOutPortPos(from, w.fromPort);
        const t = getInPortPos(to, w.toPort);
        const mx = (s.x + t.x) / 2;
        const signalKey = w.fromPort === 0 ? w.fromId : `${w.fromId}:${w.fromPort}`;
        const sig = signals[signalKey];
        const wireColor = sig === 1 ? '#22c55e' : sig === 0 ? '#f43f5e' : '#ffffff33';
        return (
          <path
            key={w.id}
            d={`M${s.x},${s.y} C${mx},${s.y} ${mx},${t.y} ${t.x},${t.y}`}
            fill="none" stroke={wireColor} strokeWidth={2}
            strokeDasharray={sig === undefined ? '4 3' : undefined}
          />
        );
      })}

      {/* In-progress wire */}
      {connectingFrom && (() => {
        const fromGate = gates.find(g => g.id === connectingFrom.id);
        if (!fromGate) return null;
        const s = connectingFrom.side === 'out' 
          ? getOutPortPos(fromGate, connectingFrom.port)
          : getInPortPos(fromGate, connectingFrom.port);
        const mx = (s.x + mousePos.x) / 2;
        return (
          <path
            d={`M${s.x},${s.y} C${mx},${s.y} ${mx},${mousePos.y} ${mousePos.x},${mousePos.y}`}
            fill="none" stroke="#10b981" strokeWidth={2} strokeDasharray="6 3"
          />
        );
      })()}

      {/* Gates */}
      {gates.map(g => {
        // Collect signals for all output ports of this gate
        const multiSignals: Record<number, number> = {};
        const outPorts = g.type === 'CUSTOM' ? (g.subCircuitData?.outputs.length ?? 1) : 1;
        for (let i = 0; i < outPorts; i++) {
          const key = i === 0 ? g.id : `${g.id}:${i}`;
          multiSignals[i] = signals[key] ?? 0;
        }

        return (
          <CanvasGateNode
            key={g.id}
            gate={g}
            multiSignals={multiSignals}
            selected={selected === g.id}
            connectingFrom={connectingFrom}
            onMouseDown={handleGateMouseDown}
            onPortClick={handlePortClick}
          />
        );
      })}

      {/* Empty hint */}
      {gates.length === 0 && (
        <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle"
          fill="#10b98133" fontSize={13} fontFamily="monospace">
          Drag gates here to build your circuit
        </text>
      )}
    </svg>
  );
}
