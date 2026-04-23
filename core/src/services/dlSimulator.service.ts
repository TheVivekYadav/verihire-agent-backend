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
            const sourceId = typeof inp === 'string' ? inp : inp.sourceId;
            if (!inputNames.has(sourceId)) {
                visit(sourceId);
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
     * Supports recursive evaluation of custom sub-circuits.
     */
    async evaluate(
        circuit: DlCircuit, 
        inputs: Record<string, number>,
        getCircuit?: (id: string) => Promise<DlCircuit | null>
    ): Promise<Record<string, number>> {
        const signals: Record<string, number> = { ...inputs };
        const inputNames = new Set(circuit.inputs);
        const sorted = topoSort(circuit.gates, inputNames);

        for (const gate of sorted) {
            // 1. Gather input values from the signals map
            const inputValues = gate.inputs.map((inp) => {
                const sourceId = typeof inp === 'string' ? inp : inp.sourceId;
                const port = typeof inp === 'string' ? 0 : (inp.sourcePort ?? 0);
                const signalKey = port === 0 ? sourceId : `${sourceId}:${port}`;
                return signals[signalKey] ?? 0;
            });

            // 2. Compute gate output
            if (gate.type === 'CUSTOM' && gate.subCircuitId && getCircuit) {
                const sub = await getCircuit(gate.subCircuitId);
                if (sub) {
                    // Map parent inputs to sub-circuit named inputs
                    const subInputs: Record<string, number> = {};
                    sub.inputs.forEach((name, idx) => {
                        subInputs[name] = inputValues[idx] ?? 0;
                    });
                    // Recursive evaluate
                    const subSignals = await this.evaluate(sub, subInputs, getCircuit);
                    // Map sub-circuit named outputs back to parent signals map
                    sub.outputs.forEach((outId, idx) => {
                        const signalKey = idx === 0 ? gate.id : `${gate.id}:${idx}`;
                        signals[signalKey] = subSignals[outId] ?? 0;
                    });
                    continue;
                }
            }

            // Standard gate evaluation
            signals[gate.id] = evaluateGate(gate.type as GateType, inputValues);
        }

        return signals;
    }

    /**
     * Generate the complete truth table for the circuit.
     */
    async generateTruthTable(
        circuit: DlCircuit,
        getCircuit?: (id: string) => Promise<DlCircuit | null>
    ): Promise<Record<string, number>[]> {
        const n = circuit.inputs.length;
        const rows: Record<string, number>[] = [];

        // Limit truth table size to prevent DOS (2^12 max)
        const maxRows = Math.pow(2, Math.min(n, 12));

        for (let i = 0; i < maxRows; i++) {
            const inputs: Record<string, number> = {};
            for (let bit = 0; bit < n; bit++) {
                inputs[circuit.inputs[bit]] = (i >> (n - 1 - bit)) & 1;
            }
            const signals = await this.evaluate(circuit, inputs, getCircuit);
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
     */
    async validateCircuit(
        circuit: DlCircuit,
        getCircuit?: (id: string) => Promise<DlCircuit | null>
    ): Promise<string[]> {
        const errors: string[] = [];
        const inputNames = new Set(circuit.inputs);
        const gateIds = new Set(circuit.gates.map((g) => g.id));
        const standardTypes: Set<string> = new Set([
            'AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR', 'BUFFER',
        ]);

        if (circuit.inputs.length === 0) {
            errors.push('Circuit must have at least one input port.');
        }
        if (circuit.outputs.length === 0) {
            errors.push('Circuit must have at least one output gate.');
        }

        for (const gate of circuit.gates) {
            if (gate.type === 'CUSTOM') {
                if (!gate.subCircuitId) {
                    errors.push(`Custom gate "${gate.id}" is missing subCircuitId.`);
                } else if (getCircuit) {
                    const sub = await getCircuit(gate.subCircuitId);
                    if (!sub) {
                        errors.push(`Custom gate "${gate.id}" references unknown sub-circuit "${gate.subCircuitId}".`);
                    } else if (gate.inputs.length !== sub.inputs.length) {
                        errors.push(`Custom gate "${gate.id}" (${sub.title}) expects ${sub.inputs.length} inputs, but got ${gate.inputs.length}.`);
                    }
                }
            } else if (!standardTypes.has(gate.type)) {
                errors.push(`Gate "${gate.id}" has unknown type "${gate.type}".`);
            } else {
                // Standard gate validation
                if (gate.type === 'NOT' || gate.type === 'BUFFER') {
                    if (gate.inputs.length !== 1) {
                        errors.push(`Gate "${gate.id}" (${gate.type}) must have exactly 1 input.`);
                    }
                } else if (gate.inputs.length < 2) {
                    errors.push(`Gate "${gate.id}" (${gate.type}) must have at least 2 inputs.`);
                }
            }

            for (const inp of gate.inputs) {
                const sourceId = typeof inp === 'string' ? inp : inp.sourceId;
                if (!inputNames.has(sourceId) && !gateIds.has(sourceId)) {
                    errors.push(`Gate "${gate.id}" references unknown input "${sourceId}".`);
                }
            }
        }

        for (const outId of circuit.outputs) {
            // output can be gateId or gateId:port
            const gateId = outId.split(':')[0];
            if (!gateIds.has(gateId)) {
                errors.push(`Output "${outId}" references non-existent gate.`);
            }
        }

        // Cycle detection via DFS
        const gateById = new Map<string, DlGate>(circuit.gates.map((g) => [g.id, g]));
        const visiting = new Set<string>();
        const done = new Set<string>();

        const hasCycle = async (id: string): Promise<boolean> => {
            if (done.has(id)) return false;
            if (visiting.has(id)) return true;
            visiting.add(id);
            const gate = gateById.get(id);
            if (gate) {
                for (const inp of gate.inputs) {
                    const sourceId = typeof inp === 'string' ? inp : inp.sourceId;
                    if (!inputNames.has(sourceId) && await hasCycle(sourceId)) {
                        return true;
                    }
                }
            }
            visiting.delete(id);
            done.add(id);
            return false;
        };

        for (const gate of circuit.gates) {
            if (await hasCycle(gate.id)) {
                errors.push(`Cycle detected involving gate "${gate.id}".`);
                break;
            }
        }

        return errors;
    }

    /**
     * Pick a random input vector for the circuit.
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
