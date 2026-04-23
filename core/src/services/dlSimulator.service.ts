/**
 * Digital Logic Simulator
 *
 * Pure TypeScript gate evaluator.  No external dependencies.
 *
 * Supports: AND, OR, NOT, NAND, NOR, XOR, XNOR, BUFFER
 *
 * Key methods:
 *   evaluate(circuit, inputs)      → full signal map { signalId: 0|1 }
 *   generateTruthTable(circuit)    → all 2^n input combinations
 *   validateCircuit(circuit)       → list of validation errors (empty = valid)
 */

import type { DlCircuit, DlGate, GateType } from './mongodb.service';

// ── Gate logic ────────────────────────────────────────────────────────────────

function evaluateGate(type: GateType, inputValues: number[]): number {
    switch (type) {
        case 'AND':
            return inputValues.every((v) => v === 1) ? 1 : 0;
        case 'OR':
            return inputValues.some((v) => v === 1) ? 1 : 0;
        case 'NOT':
            return inputValues[0] === 1 ? 0 : 1;
        case 'NAND':
            return inputValues.every((v) => v === 1) ? 0 : 1;
        case 'NOR':
            return inputValues.some((v) => v === 1) ? 0 : 1;
        case 'XOR':
            return inputValues.reduce((acc, v) => acc ^ v, 0);
        case 'XNOR':
            return (inputValues.reduce((acc, v) => acc ^ v, 0)) === 0 ? 1 : 0;
        case 'BUFFER':
            return inputValues[0] === 1 ? 1 : 0;
        default:
            return 0;
    }
}

// ── Topological sort ──────────────────────────────────────────────────────────

function topoSort(gates: DlGate[], inputNames: Set<string>): DlGate[] {
    const gateById = new Map<string, DlGate>(gates.map((g) => [g.id, g]));
    const visited = new Set<string>();
    const result: DlGate[] = [];

    function visit(id: string): void {
        if (visited.has(id)) return;
        visited.add(id);
        const gate = gateById.get(id);
        if (!gate) return; // input port – base case
        for (const inp of gate.inputs) {
            if (!inputNames.has(inp)) {
                visit(inp);
            }
        }
        result.push(gate);
    }

    for (const gate of gates) {
        visit(gate.id);
    }
    return result;
}

// ── Public API ────────────────────────────────────────────────────────────────

export class DlSimulatorService {
    /**
     * Evaluate the circuit for a given set of named input values.
     * Returns the full signal map: every gate id → 0|1, plus the input ports.
     */
    evaluate(circuit: DlCircuit, inputs: Record<string, number>): Record<string, number> {
        const signals: Record<string, number> = { ...inputs };
        const inputNames = new Set(circuit.inputs);
        const sorted = topoSort(circuit.gates, inputNames);

        for (const gate of sorted) {
            const inputValues = gate.inputs.map((inp) => signals[inp] ?? 0);
            signals[gate.id] = evaluateGate(gate.type, inputValues);
        }

        return signals;
    }

    /**
     * Generate the complete truth table for the circuit.
     * Returns one row per input combination, each row containing all input
     * values plus the circuit's named output signals.
     */
    generateTruthTable(circuit: DlCircuit): Record<string, number>[] {
        const n = circuit.inputs.length;
        const rows: Record<string, number>[] = [];

        for (let i = 0; i < Math.pow(2, n); i++) {
            const inputs: Record<string, number> = {};
            for (let bit = 0; bit < n; bit++) {
                inputs[circuit.inputs[bit]] = (i >> (n - 1 - bit)) & 1;
            }
            const signals = this.evaluate(circuit, inputs);
            const row: Record<string, number> = { ...inputs };
            for (const outId of circuit.outputs) {
                row[outId] = signals[outId] ?? 0;
            }
            rows.push(row);
        }

        return rows;
    }

    /**
     * Extract only the output signals from the full signal map.
     */
    extractOutputs(circuit: DlCircuit, signals: Record<string, number>): Record<string, number> {
        const out: Record<string, number> = {};
        for (const id of circuit.outputs) {
            out[id] = signals[id] ?? 0;
        }
        return out;
    }

    /**
     * Validate a circuit definition.
     * Returns an empty array if valid, or a list of human-readable error strings.
     */
    validateCircuit(circuit: DlCircuit): string[] {
        const errors: string[] = [];
        const inputNames = new Set(circuit.inputs);
        const gateIds = new Set(circuit.gates.map((g) => g.id));
        const validTypes: Set<GateType> = new Set([
            'AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR', 'BUFFER',
        ]);

        if (circuit.inputs.length === 0) {
            errors.push('Circuit must have at least one input port.');
        }
        if (circuit.outputs.length === 0) {
            errors.push('Circuit must have at least one output gate.');
        }

        for (const gate of circuit.gates) {
            if (!validTypes.has(gate.type)) {
                errors.push(`Gate "${gate.id}" has unknown type "${gate.type}".`);
            }
            if (gate.type === 'NOT' || gate.type === 'BUFFER') {
                if (gate.inputs.length !== 1) {
                    errors.push(`Gate "${gate.id}" (${gate.type}) must have exactly 1 input.`);
                }
            } else if (gate.inputs.length < 2) {
                errors.push(`Gate "${gate.id}" (${gate.type}) must have at least 2 inputs.`);
            }
            for (const inp of gate.inputs) {
                if (!inputNames.has(inp) && !gateIds.has(inp)) {
                    errors.push(`Gate "${gate.id}" references unknown input "${inp}".`);
                }
            }
        }

        for (const outId of circuit.outputs) {
            if (!gateIds.has(outId)) {
                errors.push(`Output gate "${outId}" does not exist in gates list.`);
            }
        }

        // Cycle detection via DFS
        const gateById = new Map<string, DlGate>(circuit.gates.map((g) => [g.id, g]));
        const visiting = new Set<string>();
        const done = new Set<string>();

        function hasCycle(id: string): boolean {
            if (done.has(id)) return false;
            if (visiting.has(id)) return true;
            visiting.add(id);
            const gate = gateById.get(id);
            if (gate) {
                for (const inp of gate.inputs) {
                    if (!inputNames.has(inp) && hasCycle(inp)) {
                        return true;
                    }
                }
            }
            visiting.delete(id);
            done.add(id);
            return false;
        }

        for (const gate of circuit.gates) {
            if (hasCycle(gate.id)) {
                errors.push(`Cycle detected involving gate "${gate.id}".`);
                break;
            }
        }

        return errors;
    }

    /**
     * Pick a random input vector for the circuit.
     * Useful for generating simulation questions.
     */
    randomInputVector(circuit: DlCircuit): Record<string, number> {
        const vec: Record<string, number> = {};
        for (const inp of circuit.inputs) {
            vec[inp] = Math.round(Math.random());
        }
        return vec;
    }
}

export const dlSimulatorService = new DlSimulatorService();
