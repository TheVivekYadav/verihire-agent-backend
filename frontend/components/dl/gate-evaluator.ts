/**
 * Client-side gate evaluator (mirrors the backend dlSimulator.service.ts).
 * Runs entirely in the browser – no API call needed for instant feedback.
 */

import type { CanvasGate } from './types';

function evalGate(type: string, vals: number[]): number {
  switch (type) {
    case 'AND':    return vals.length > 0 && vals.every(v => v === 1) ? 1 : 0;
    case 'OR':     return vals.length > 0 && vals.some(v => v === 1) ? 1 : 0;
    case 'NOT':    return vals[0] === 1 ? 0 : 1;
    case 'NAND':   return vals.every(v => v === 1) ? 0 : 1;
    case 'NOR':    return vals.some(v => v === 1) ? 0 : 1;
    case 'XOR':    return vals.reduce((a, v) => a ^ v, 0);
    case 'XNOR':   return vals.reduce((a, v) => a ^ v, 0) === 0 ? 1 : 0;
    case 'BUFFER': return vals[0] === 1 ? 1 : 0;
    case 'INPUT':  return vals[0] ?? 0;
    case 'OUTPUT': return vals[0] ?? 0;
    default:       return 0;
  }
}

function topoSort(gates: any[], inputIds: Set<string>): any[] {
  const byId = new Map(gates.map(g => [g.id, g]));
  const visited = new Set<string>();
  const result: any[] = [];
  function visit(id: string) {
    if (visited.has(id)) return;
    visited.add(id);
    const g = byId.get(id);
    if (!g) return;
    for (const inp of g.inputs) {
      const sourceId = typeof inp === 'string' ? inp : inp.sourceId;
      if (!inputIds.has(sourceId)) visit(sourceId);
    }
    result.push(g);
  }
  for (const g of gates) visit(g.id);
  return result;
}

export function evaluateCanvas(
  gates: any[],
  inputValues: Record<string, number>
): Record<string, number> {
  const inputIds = new Set(Object.keys(inputValues));
  const signals: Record<string, number> = { ...inputValues };
  const sorted = topoSort(gates, inputIds);

  for (const g of sorted) {
    // Skip if it's a primary input already in signals
    if (g.type === 'INPUT' && inputIds.has(g.id)) continue;

    // Gather values from source ports
    const vals = g.inputs.map((inp: any) => {
      const sourceId = typeof inp === 'string' ? inp : inp.sourceId;
      const port = typeof inp === 'string' ? 0 : (inp.sourcePort ?? 0);
      const key = port === 0 ? sourceId : `${sourceId}:${port}`;
      return signals[key] ?? 0;
    });

    if (g.type === 'CUSTOM' && g.subCircuitData) {
      // Map inputs to sub-circuit names
      const subInputs: Record<string, number> = {};
      g.subCircuitData.inputs.forEach((name: string, idx: number) => {
        subInputs[name] = vals[idx] ?? 0;
      });
      // Recursive call (sub-circuit gates are in g.subCircuitData.gates)
      const subSignals = evaluateCanvas(g.subCircuitData.gates, subInputs);
      // Map sub-circuit outputs back to signals
      g.subCircuitData.outputs.forEach((outId: string, idx: number) => {
        const key = idx === 0 ? g.id : `${g.id}:${idx}`;
        signals[key] = subSignals[outId] ?? 0;
      });
      continue;
    }

    signals[g.id] = evalGate(g.type, vals);
  }
  return signals;
}
