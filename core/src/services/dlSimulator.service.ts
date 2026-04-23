/**
 * Digital Logic Simulator Service
 *
 * Pure TypeScript deterministic gate evaluator. No external dependencies.
 * Supports combinational circuits (DAG of gates) and simple D-flip-flop
 * sequential circuits. Used during simulation interview sessions.
 *
 * Public API:
 *   - evaluateCircuit(components, inputValues)   → signal values map
 *   - generateTruthTable(components, inputSignals, outputSignals) → rows
 *   - evaluateWithInputs(circuit, inputs)        → { outputs, allSignals }
 */

import type { CircuitComponent, DigitalLogicCircuit, TruthTableRow } from './mongodb.service';

// ── Gate evaluation ────────────────────────────────────────────────────────────

/**
 * Evaluate a single combinational gate given its boolean input values.
 * Returns the output boolean.
 */
export function evaluateGate(type: CircuitComponent['type'], inputs: boolean[]): boolean {
    switch (type) {
        case 'AND':
            return inputs.length > 0 && inputs.every(Boolean);
        case 'OR':
            return inputs.some(Boolean);
        case 'NOT':
            return !inputs[0];
        case 'NAND':
            return !(inputs.length > 0 && inputs.every(Boolean));
        case 'NOR':
            return !inputs.some(Boolean);
        case 'XOR':
            return inputs.reduce((acc, v) => acc !== v, false as boolean);
        case 'XNOR':
            return !inputs.reduce((acc, v) => acc !== v, false as boolean);
        case 'BUFFER':
            return !!inputs[0];
        case 'MUX': {
            // Inputs: [D0, D1, ..., Dn-1, Select]
            // For 2-to-1 MUX: inputs = [D0, D1, S]
            const sel = inputs[inputs.length - 1] ? 1 : 0;
            return !!inputs[sel];
        }
        case 'D_FF':
            // D flip-flop: output follows the D input (clock edge assumed).
            return !!inputs[0];
        default:
            return false;
    }
}

// ── Topological sort ───────────────────────────────────────────────────────────

/**
 * Topologically sort the gate components so that all inputs of a gate are
 * resolved before the gate itself is evaluated.
 *
 * @throws {Error} when the circuit contains a cycle (feedback loop that is not
 *   a registered D flip-flop output).
 */
function topologicalSort(
    components: CircuitComponent[],
    inputSignals: Set<string>
): CircuitComponent[] {
    // Map from output-signal-name → component
    const byOutput = new Map<string, CircuitComponent>();
    for (const c of components) {
        byOutput.set(c.output, c);
    }

    const sorted: CircuitComponent[] = [];
    const visited = new Set<string>();
    const inStack = new Set<string>();

    function visit(signal: string): void {
        if (visited.has(signal) || inputSignals.has(signal)) return;
        if (inStack.has(signal)) {
            throw new Error(
                `Cycle detected in circuit at signal "${signal}". Only registered D flip-flop feedback is allowed.`
            );
        }
        const component = byOutput.get(signal);
        if (!component) {
            throw new Error(`Signal "${signal}" is used as an input but is not produced by any gate and is not a primary input.`);
        }
        inStack.add(signal);
        for (const inp of component.inputs) {
            visit(inp);
        }
        inStack.delete(signal);
        visited.add(signal);
        sorted.push(component);
    }

    for (const c of components) {
        visit(c.output);
    }

    return sorted;
}

// ── Circuit evaluator ──────────────────────────────────────────────────────────

export interface CircuitEvaluationResult {
    /** Resolved boolean value for every named signal in the circuit. */
    allSignals: Map<string, boolean>;
    /** Values of the declared output signals. */
    outputs: Record<string, 0 | 1>;
}

/**
 * Evaluate a circuit for a given set of primary-input values.
 *
 * @param components  - Ordered or unordered gate list (will be sorted internally).
 * @param inputSignals - Names of primary inputs.
 * @param outputSignals - Names of primary outputs.
 * @param inputValues  - Boolean values for primary inputs (`true` = 1, `false` = 0).
 */
export function evaluateCircuit(
    components: CircuitComponent[],
    inputSignals: string[],
    outputSignals: string[],
    inputValues: Record<string, boolean>
): CircuitEvaluationResult {
    const inputSet = new Set(inputSignals);

    // Resolve evaluation order
    const sorted = topologicalSort(components, inputSet);

    // Signal resolution map
    const signals = new Map<string, boolean>();
    for (const sig of inputSignals) {
        signals.set(sig, inputValues[sig] ?? false);
    }

    // Propagate through gates
    for (const gate of sorted) {
        const gateInputs = gate.inputs.map((inp) => {
            if (!signals.has(inp)) {
                throw new Error(`Gate "${gate.gateId}" references unresolved signal "${inp}".`);
            }
            return signals.get(inp)!;
        });
        signals.set(gate.output, evaluateGate(gate.type, gateInputs));
    }

    // Extract output values
    const outputs: Record<string, 0 | 1> = {};
    for (const sig of outputSignals) {
        outputs[sig] = signals.get(sig) ? 1 : 0;
    }

    return { allSignals: signals, outputs };
}

// ── Truth table generator ──────────────────────────────────────────────────────

const MAX_INPUT_SIGNALS = 8; // cap at 2^8 = 256 rows

/**
 * Generate the full truth table for a combinational circuit.
 * Enumerates all 2^n input combinations (n = inputSignals.length, capped at 8).
 */
export function generateTruthTable(
    components: CircuitComponent[],
    inputSignals: string[],
    outputSignals: string[]
): TruthTableRow[] {
    const n = Math.min(inputSignals.length, MAX_INPUT_SIGNALS);
    const rows: TruthTableRow[] = [];
    const rowCount = 1 << n; // 2^n

    for (let mask = 0; mask < rowCount; mask++) {
        const inputs: Record<string, 0 | 1> = {};
        const boolInputs: Record<string, boolean> = {};
        for (let bit = 0; bit < n; bit++) {
            const val = (mask >> (n - 1 - bit)) & 1;
            inputs[inputSignals[bit]] = val as 0 | 1;
            boolInputs[inputSignals[bit]] = val === 1;
        }
        const { outputs } = evaluateCircuit(components, inputSignals, outputSignals, boolInputs);
        rows.push({ inputs, outputs });
    }

    return rows;
}

// ── Convenience wrapper for a full DigitalLogicCircuit ────────────────────────

/**
 * Evaluate a stored circuit object for a specific input assignment.
 * Input values are numeric (0 or 1) matching the truth table format.
 */
export function evaluateWithInputs(
    circuit: DigitalLogicCircuit,
    inputs: Record<string, 0 | 1>
): { outputs: Record<string, 0 | 1>; allSignals: Record<string, 0 | 1> } {
    const boolInputs: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(inputs)) {
        boolInputs[k] = v === 1;
    }
    const result = evaluateCircuit(
        circuit.components,
        circuit.inputSignals,
        circuit.outputSignals,
        boolInputs
    );
    const allSignals: Record<string, 0 | 1> = {};
    for (const [k, v] of result.allSignals) {
        allSignals[k] = v ? 1 : 0;
    }
    return { outputs: result.outputs, allSignals };
}

export const dlSimulatorService = { evaluateGate, evaluateCircuit, generateTruthTable, evaluateWithInputs };
