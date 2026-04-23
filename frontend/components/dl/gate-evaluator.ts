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

function topoSort(gates: CanvasGate[], inputIds: Set<string>): CanvasGate[] {
  const byId = new Map(gates.map(g => [g.id, g]));
  const visited = new Set<string>();
  const result: CanvasGate[] = [];
  function visit(id: string) {
    if (visited.has(id)) return;
    visited.add(id);
    const g = byId.get(id);
    if (!g) return;
    for (const inp of g.inputs) {
      if (!inputIds.has(inp)) visit(inp);
    }
    result.push(g);
  }
  for (const g of gates) visit(g.id);
  return result;
}

export function evaluateCanvas(
  gates: CanvasGate[],
  inputValues: Record<string, number>
): Record<string, number> {
  const inputIds = new Set(Object.keys(inputValues));
  const signals: Record<string, number> = { ...inputValues };
  const sorted = topoSort(gates, inputIds);
  for (const g of sorted) {
    if (g.type === 'INPUT' && inputIds.has(g.id)) continue;
    const vals = g.inputs.map(inp => signals[inp] ?? 0);
    signals[g.id] = evalGate(g.type, vals);
  }
  return signals;
}
