'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CanvasGate, GateType, Wire } from './types';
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
  dragGateType: GateType | null;
  onDragConsumed: () => void;
}

let idSeq = 1;
const uid = () => `g${idSeq++}_${Math.random().toString(36).slice(2, 6)}`;
const wid = () => `w${idSeq++}`;

export function CircuitCanvas({
  gates, wires, inputValues, signals,
  onGatesChange, onWiresChange, onSignalsChange,
  dragGateType, onDragConsumed,
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [connectingFrom, setConnectingFrom] = useState<string | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const dragging = useRef<{ id: string; ox: number; oy: number } | null>(null);

  /* ── recompute signals whenever gates/wires/inputs change ── */
  const recompute = useCallback((gs: CanvasGate[], ws: Wire[], iv: Record<string, number>) => {
    // Build gate list with wired inputs
    const wiredGates = gs.map(g => {
      const myWires = ws.filter(w => w.toId === g.id).sort((a, b) => a.toPort - b.toPort);
      return { ...g, inputs: myWires.map(w => w.fromId) };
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
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (!dragGateType) return;
    const { x, y } = svgCoords(e);
    const isInput = dragGateType === 'INPUT';
    const label = isInput ? `IN${gates.filter(g => g.type === 'INPUT').length}` : undefined;
    const newGate: CanvasGate = {
      id: isInput ? (label ?? uid()) : uid(),
      type: dragGateType,
      x: x - GATE_W / 2,
      y: y - GATE_H / 2,
      inputs: [],
      label,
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
  const handlePortClick = (gateId: string, _portIdx: number, side: 'in' | 'out') => {
    if (side === 'out') {
      setConnectingFrom(gateId);
      return;
    }
    // side === 'in'
    if (!connectingFrom || connectingFrom === gateId) {
      setConnectingFrom(null);
      return;
    }
    // avoid duplicate
    const dup = wires.find(w => w.fromId === connectingFrom && w.toId === gateId && w.toPort === _portIdx);
    if (dup) { setConnectingFrom(null); return; }
    const newWire: Wire = { id: wid(), fromId: connectingFrom, toId: gateId, toPort: _portIdx };
    const updated = [...wires, newWire];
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
        const s = getOutPortPos(from);
        const t = getInPortPos(to, w.toPort);
        const mx = (s.x + t.x) / 2;
        const sig = signals[w.fromId];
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
        const from = gates.find(g => g.id === connectingFrom);
        if (!from) return null;
        const s = getOutPortPos(from);
        const mx = (s.x + mousePos.x) / 2;
        return (
          <path
            d={`M${s.x},${s.y} C${mx},${s.y} ${mx},${mousePos.y} ${mousePos.x},${mousePos.y}`}
            fill="none" stroke="#10b981" strokeWidth={2} strokeDasharray="6 3"
          />
        );
      })()}

      {/* Gates */}
      {gates.map(g => (
        <CanvasGateNode
          key={g.id}
          gate={g}
          signalValue={signals[g.id]}
          selected={selected === g.id}
          connectingFrom={connectingFrom}
          onMouseDown={handleGateMouseDown}
          onPortClick={handlePortClick}
        />
      ))}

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
