/**
 * Seed script: Populate the dl_circuits collection with sample circuits.
 *
 * Usage (from the core/ directory):
 *   npx ts-node src/scripts/seedDlCircuits.ts
 *
 * The script connects to MongoDB and Qdrant using the same environment
 * variables as the server. At least MONGODB_URI must be set.
 */

import 'dotenv/config';
import crypto from 'crypto';
import { initMongoDB, closeMongoDB } from '../config/mongodb';
import { initQdrant, closeQdrant } from '../config/qdrant';
import { mongoDBService, type DigitalLogicCircuit, type CircuitComponent } from '../services/mongodb.service';
import { dlSimulatorService } from '../services/dlSimulator.service';
import { vectorService } from '../services/vector.service';

// ── Circuit definitions ───────────────────────────────────────────────────────

type CircuitSeed = Omit<DigitalLogicCircuit, 'id' | 'truthTable' | 'createdBy' | 'createdAt' | 'updatedAt'>;

const CIRCUITS: CircuitSeed[] = [
    // ── Easy ─────────────────────────────────────────────────────────────────

    {
        title: 'Single AND Gate',
        description: 'A basic two-input AND gate with inputs A and B and output Y.',
        difficulty: 'easy',
        circuitType: 'combinational',
        inputSignals: ['A', 'B'],
        outputSignals: ['Y'],
        components: [
            { gateId: 'G1', type: 'AND', inputs: ['A', 'B'], output: 'Y' },
        ] as CircuitComponent[],
        expectedBehavior: 'Y is HIGH (1) only when both A and B are HIGH (1). In all other cases Y is LOW (0).',
        questionHints: [
            'Think about what AND means: all inputs must be true.',
            'Try the input combination A=1, B=0. What do you expect?',
            'Build the full truth table for 2 inputs.',
        ],
        canonicalAnswers: ['Y=1 only when A=1 AND B=1', 'all other combinations produce Y=0'],
        tags: ['AND', 'basic gate', 'combinational'],
    },

    {
        title: 'Single OR Gate',
        description: 'A basic two-input OR gate with inputs A and B and output Y.',
        difficulty: 'easy',
        circuitType: 'combinational',
        inputSignals: ['A', 'B'],
        outputSignals: ['Y'],
        components: [
            { gateId: 'G1', type: 'OR', inputs: ['A', 'B'], output: 'Y' },
        ] as CircuitComponent[],
        expectedBehavior: 'Y is HIGH (1) when at least one of A or B is HIGH. Y is LOW (0) only when both inputs are LOW.',
        questionHints: [
            'OR means "at least one" is true.',
            'What is the only input combination that produces Y=0?',
        ],
        canonicalAnswers: ['Y=0 only when A=0 AND B=0', 'Y=1 when any input is 1'],
        tags: ['OR', 'basic gate', 'combinational'],
    },

    {
        title: 'NOT Gate (Inverter)',
        description: 'A single-input NOT gate. Input A, output Y.',
        difficulty: 'easy',
        circuitType: 'combinational',
        inputSignals: ['A'],
        outputSignals: ['Y'],
        components: [
            { gateId: 'G1', type: 'NOT', inputs: ['A'], output: 'Y' },
        ] as CircuitComponent[],
        expectedBehavior: 'Y is the logical complement of A. When A=0, Y=1; when A=1, Y=0.',
        questionHints: [
            'A NOT gate inverts its input.',
            'What happens when A=1?',
        ],
        canonicalAnswers: ['Y = NOT A', 'Y=1 when A=0, Y=0 when A=1'],
        tags: ['NOT', 'inverter', 'basic gate', 'combinational'],
    },

    {
        title: 'XOR Gate',
        description: 'A two-input XOR (Exclusive-OR) gate with inputs A and B, output Y.',
        difficulty: 'easy',
        circuitType: 'combinational',
        inputSignals: ['A', 'B'],
        outputSignals: ['Y'],
        components: [
            { gateId: 'G1', type: 'XOR', inputs: ['A', 'B'], output: 'Y' },
        ] as CircuitComponent[],
        expectedBehavior: 'Y is HIGH when exactly one of A or B is HIGH. Y is LOW when both inputs are equal.',
        questionHints: [
            'XOR is HIGH when inputs differ.',
            'What happens when A=1, B=1?',
        ],
        canonicalAnswers: ['Y=1 when inputs differ', 'Y=0 when A=B'],
        tags: ['XOR', 'basic gate', 'combinational'],
    },

    // ── Medium ────────────────────────────────────────────────────────────────

    {
        title: 'Half Adder',
        description:
            'A half adder adds two single bits A and B, producing a Sum bit and a Carry-out bit.',
        difficulty: 'medium',
        circuitType: 'combinational',
        inputSignals: ['A', 'B'],
        outputSignals: ['Sum', 'Cout'],
        components: [
            { gateId: 'G_XOR', type: 'XOR', inputs: ['A', 'B'], output: 'Sum' },
            { gateId: 'G_AND', type: 'AND', inputs: ['A', 'B'], output: 'Cout' },
        ] as CircuitComponent[],
        expectedBehavior:
            'Sum = A XOR B (the least significant bit of A+B). Cout = A AND B (the carry to the next bit position). 1+1 = 10 in binary.',
        questionHints: [
            'Think about binary addition: 0+0, 0+1, 1+0, 1+1.',
            'The Sum is the bit that stays in the current position; Cout carries over.',
            'Which gate produces the Sum? Which produces Carry?',
        ],
        canonicalAnswers: ['Sum = A XOR B', 'Cout = A AND B', 'Cout=1 only when both A=1 and B=1'],
        tags: ['half adder', 'adder', 'XOR', 'AND', 'arithmetic', 'combinational'],
    },

    {
        title: '2-to-1 Multiplexer (MUX)',
        description:
            'A 2-to-1 MUX selects one of two data inputs D0 or D1 based on the select signal S. Output is Y.',
        difficulty: 'medium',
        circuitType: 'combinational',
        inputSignals: ['D0', 'D1', 'S'],
        outputSignals: ['Y'],
        components: [
            { gateId: 'G_MUX', type: 'MUX', inputs: ['D0', 'D1', 'S'], output: 'Y' },
        ] as CircuitComponent[],
        expectedBehavior:
            'When S=0, Y follows D0. When S=1, Y follows D1. The select line acts as a switch between the two data inputs.',
        questionHints: [
            'S is the selector/control signal.',
            'What is Y when S=0 and D0=1?',
            'Think of a MUX as a programmable switch.',
        ],
        canonicalAnswers: ['Y=D0 when S=0', 'Y=D1 when S=1'],
        tags: ['MUX', 'multiplexer', 'selector', 'combinational'],
    },

    {
        title: 'NAND Gate',
        description:
            'A two-input NAND gate: inputs A and B, output Y. NAND is a universal gate.',
        difficulty: 'medium',
        circuitType: 'combinational',
        inputSignals: ['A', 'B'],
        outputSignals: ['Y'],
        components: [
            { gateId: 'G1', type: 'NAND', inputs: ['A', 'B'], output: 'Y' },
        ] as CircuitComponent[],
        expectedBehavior:
            'Y is LOW (0) only when both A AND B are HIGH. In all other cases Y is HIGH. This is the complement of AND.',
        questionHints: [
            'NAND = NOT AND.',
            'What is the only input combination that gives Y=0?',
            'Why is NAND called a universal gate?',
        ],
        canonicalAnswers: ['Y=0 only when A=1 AND B=1', 'Y=1 for all other combinations'],
        tags: ['NAND', 'universal gate', 'combinational'],
    },

    {
        title: 'Inverter from NAND',
        description:
            'Build an inverter (NOT) using only a NAND gate by connecting both inputs together. Input A, output Y.',
        difficulty: 'medium',
        circuitType: 'combinational',
        inputSignals: ['A'],
        outputSignals: ['Y'],
        components: [
            { gateId: 'G_NAND', type: 'NAND', inputs: ['A', 'A'], output: 'Y' },
        ] as CircuitComponent[],
        expectedBehavior:
            'When both inputs of a NAND gate are tied together, it behaves as a NOT gate: Y = NOT A.',
        questionHints: [
            'What happens to the truth table when both inputs are the same?',
            'NAND(A,A) = NOT(A AND A) = NOT A.',
        ],
        canonicalAnswers: ['Y = NOT A', 'tying NAND inputs together makes an inverter'],
        tags: ['NAND', 'universal gate', 'NOT', 'combinational'],
    },

    // ── Hard ──────────────────────────────────────────────────────────────────

    {
        title: 'Full Adder',
        description:
            'A full adder adds three bits: A, B, and carry-in Cin. It produces a Sum bit and a carry-out Cout.',
        difficulty: 'hard',
        circuitType: 'combinational',
        inputSignals: ['A', 'B', 'Cin'],
        outputSignals: ['Sum', 'Cout'],
        components: [
            { gateId: 'G_XOR1', type: 'XOR',  inputs: ['A', 'B'],          output: 'AxorB' },
            { gateId: 'G_XOR2', type: 'XOR',  inputs: ['AxorB', 'Cin'],    output: 'Sum' },
            { gateId: 'G_AND1', type: 'AND',  inputs: ['A', 'B'],          output: 'AandB' },
            { gateId: 'G_AND2', type: 'AND',  inputs: ['AxorB', 'Cin'],    output: 'AxorBandCin' },
            { gateId: 'G_OR',   type: 'OR',   inputs: ['AandB', 'AxorBandCin'], output: 'Cout' },
        ] as CircuitComponent[],
        expectedBehavior:
            'Sum = A XOR B XOR Cin. Cout = (A AND B) OR ((A XOR B) AND Cin). When all three inputs are 1: Sum=1, Cout=1 (1+1+1=11 in binary).',
        questionHints: [
            'A full adder is two half adders connected together.',
            'Sum is the XOR of all three inputs.',
            'Carry out is 1 if at least two inputs are 1.',
            'Trace the signal AxorB through the circuit.',
        ],
        canonicalAnswers: [
            'Sum = A XOR B XOR Cin',
            'Cout = (A AND B) OR ((A XOR B) AND Cin)',
            'Cout=1 when two or more inputs are 1',
        ],
        tags: ['full adder', 'adder', 'XOR', 'OR', 'AND', 'arithmetic', 'combinational'],
    },

    {
        title: '2-Bit Binary Comparator',
        description:
            'Compares two 1-bit inputs A and B. Produces three outputs: AgtB (A>B), AeqB (A=B), AltB (A<B).',
        difficulty: 'hard',
        circuitType: 'combinational',
        inputSignals: ['A', 'B'],
        outputSignals: ['AgtB', 'AeqB', 'AltB'],
        components: [
            { gateId: 'G_XNOR', type: 'XNOR', inputs: ['A', 'B'],        output: 'AeqB' },
            { gateId: 'G_NOTB', type: 'NOT',  inputs: ['B'],             output: 'notB' },
            { gateId: 'G_GT',   type: 'AND',  inputs: ['A', 'notB'],     output: 'AgtB' },
            { gateId: 'G_NOTA', type: 'NOT',  inputs: ['A'],             output: 'notA' },
            { gateId: 'G_LT',   type: 'AND',  inputs: ['notA', 'B'],     output: 'AltB' },
        ] as CircuitComponent[],
        expectedBehavior:
            'AeqB=1 when A=B. AgtB=1 when A=1 and B=0. AltB=1 when A=0 and B=1. Exactly one output is HIGH for any input combination.',
        questionHints: [
            'Think about all four possible (A,B) combinations.',
            'XNOR output is 1 when inputs are equal.',
            'For A>B with single bits: the only case is A=1, B=0.',
        ],
        canonicalAnswers: [
            'AeqB = XNOR(A,B)',
            'AgtB = A AND NOT B',
            'AltB = NOT A AND B',
            'exactly one output is high at a time',
        ],
        tags: ['comparator', 'XNOR', 'AND', 'NOT', 'arithmetic', 'combinational'],
    },

    {
        title: 'D Flip-Flop',
        description:
            'A D flip-flop stores one bit of state. On a rising clock edge, the output Q captures the value of input D. The complementary output Qbar = NOT Q.',
        difficulty: 'hard',
        circuitType: 'sequential',
        inputSignals: ['D'],
        outputSignals: ['Q', 'Qbar'],
        components: [
            { gateId: 'G_DFF', type: 'D_FF', inputs: ['D'],    output: 'Q' },
            { gateId: 'G_NOT', type: 'NOT',  inputs: ['Q'],    output: 'Qbar' },
        ] as CircuitComponent[],
        expectedBehavior:
            'On each clock edge Q = D (the D input is "transferred" to Q). Qbar is always the complement of Q. This is a basic 1-bit memory element.',
        questionHints: [
            'What makes a flip-flop different from a combinational gate?',
            'When does Q actually change?',
            'What is Qbar when Q=1?',
        ],
        canonicalAnswers: [
            'Q captures D on the rising clock edge',
            'Qbar = NOT Q',
            'the flip-flop holds its state between clock edges',
            'memory element / sequential circuit',
        ],
        tags: ['D flip-flop', 'sequential', 'memory', 'state', 'clock'],
    },

    {
        title: '3-Input Majority Gate',
        description:
            'A 3-input majority gate outputs 1 if at least two of the three inputs A, B, C are 1.',
        difficulty: 'hard',
        circuitType: 'combinational',
        inputSignals: ['A', 'B', 'C'],
        outputSignals: ['Y'],
        components: [
            { gateId: 'G_AB',  type: 'AND', inputs: ['A', 'B'],       output: 'AB' },
            { gateId: 'G_AC',  type: 'AND', inputs: ['A', 'C'],       output: 'AC' },
            { gateId: 'G_BC',  type: 'AND', inputs: ['B', 'C'],       output: 'BC' },
            { gateId: 'G_OR1', type: 'OR',  inputs: ['AB', 'AC'],     output: 'OR1' },
            { gateId: 'G_OR2', type: 'OR',  inputs: ['OR1', 'BC'],    output: 'Y' },
        ] as CircuitComponent[],
        expectedBehavior:
            'Y=1 when two or more of A, B, C are 1 (majority vote). Y=0 when zero or one input is 1.',
        questionHints: [
            'Count how many inputs are HIGH for each combination.',
            'Boolean expression: Y = AB + AC + BC.',
            'This circuit is the Cout of a full adder without the XOR part.',
        ],
        canonicalAnswers: [
            'Y = AB + AC + BC',
            'Y=1 when at least two inputs are 1',
            'majority voting circuit',
        ],
        tags: ['majority gate', 'AND', 'OR', 'combinational', 'voting'],
    },
];

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
    console.log('=== Seeding Digital Logic Circuits ===');

    await initMongoDB();
    await initQdrant();

    let created = 0;
    let skipped = 0;

    for (const seed of CIRCUITS) {
        try {
            const now = new Date();

            // Generate truth table for combinational circuits
            const truthTable =
                seed.circuitType === 'combinational'
                    ? dlSimulatorService.generateTruthTable(
                          seed.components,
                          seed.inputSignals,
                          seed.outputSignals
                      )
                    : [];

            const circuit: DigitalLogicCircuit = {
                ...seed,
                id: crypto.randomUUID(),
                truthTable,
                createdBy: 'system',
                createdAt: now,
                updatedAt: now,
            };

            await mongoDBService.createDlCircuit(circuit);

            // Index in Qdrant
            const embeddingText = [circuit.title, circuit.description, circuit.expectedBehavior, circuit.tags.join(' ')]
                .filter(Boolean)
                .join('. ');

            await vectorService.upsert(`dl_circuit:${circuit.id}`, embeddingText, {
                type: 'dl_circuit',
                circuitId: circuit.id,
                difficulty: circuit.difficulty,
                circuitType: circuit.circuitType,
            });

            console.log(`✓ Created: ${circuit.title} (${circuit.difficulty}, ${circuit.circuitType})`);
            created++;
        } catch (err) {
            console.error(`✗ Failed to seed "${seed.title}":`, err);
            skipped++;
        }
    }

    console.log(`\nDone. Created: ${created}, Skipped/Failed: ${skipped}`);

    await closeMongoDB();
    await closeQdrant();
    process.exit(0);
}

main().catch((err) => {
    console.error('Seed script failed:', err);
    process.exit(1);
});
