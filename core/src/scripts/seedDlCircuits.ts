/**
 * Seed Digital Logic Circuits
 *
 * Creates sample circuits (easy → hard) and seeds conceptual KB articles
 * into Qdrant for use during AI-generated interview questions.
 *
 * Usage:
 *   ts-node src/scripts/seedDlCircuits.ts
 */

import dotenv from 'dotenv';
dotenv.config();

import { connectMongoDB } from '../config/mongodb';
import { initQdrant } from '../config/qdrant';
import { mongoDBService } from '../services/mongodb.service';
import { vectorService } from '../services/vector.service';
import type { DlCircuit } from '../services/mongodb.service';
import crypto from 'crypto';

// ── Sample circuits ───────────────────────────────────────────────────────────

const CIRCUITS: Omit<DlCircuit, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>[] = [
    // ── Easy ──────────────────────────────────────────────────────────────────
    {
        title: '2-Input AND Gate',
        description: 'A single 2-input AND gate. Output is 1 only when both inputs are 1.',
        difficulty: 'easy',
        category: 'Basic Gates',
        tags: ['AND', 'combinational'],
        inputs: ['A', 'B'],
        outputs: ['G1'],
        gates: [{ id: 'G1', type: 'AND', inputs: ['A', 'B'], label: 'AND' }],
        conceptualNotes:
            'The AND gate implements logical conjunction. Its output is HIGH (1) only when ALL inputs are HIGH. Boolean expression: Y = A·B. Truth table: 00→0, 01→0, 10→0, 11→1. Universal: can be built from NAND gates.',
    },
    {
        title: '2-Input OR Gate',
        description: 'A single 2-input OR gate. Output is 1 when at least one input is 1.',
        difficulty: 'easy',
        category: 'Basic Gates',
        tags: ['OR', 'combinational'],
        inputs: ['A', 'B'],
        outputs: ['G1'],
        gates: [{ id: 'G1', type: 'OR', inputs: ['A', 'B'], label: 'OR' }],
        conceptualNotes:
            'The OR gate implements logical disjunction. Output is HIGH when at least one input is HIGH. Boolean expression: Y = A+B. Truth table: 00→0, 01→1, 10→1, 11→1. Can be built from NOR gates.',
    },
    {
        title: 'NOT Gate (Inverter)',
        description: 'A single NOT (inverter) gate. Output is the complement of the input.',
        difficulty: 'easy',
        category: 'Basic Gates',
        tags: ['NOT', 'inverter', 'combinational'],
        inputs: ['A'],
        outputs: ['G1'],
        gates: [{ id: 'G1', type: 'NOT', inputs: ['A'], label: 'NOT' }],
        conceptualNotes:
            "The NOT gate (inverter) negates its single input. Boolean expression: Y = A'. Truth table: 0→1, 1→0. Propagation delay is typically the smallest of all gate types.",
    },
    {
        title: 'NAND Gate',
        description: 'A 2-input NAND gate. Output is 0 only when both inputs are 1 (complement of AND).',
        difficulty: 'easy',
        category: 'Basic Gates',
        tags: ['NAND', 'universal', 'combinational'],
        inputs: ['A', 'B'],
        outputs: ['G1'],
        gates: [{ id: 'G1', type: 'NAND', inputs: ['A', 'B'], label: 'NAND' }],
        conceptualNotes:
            "NAND is a universal gate — any Boolean function can be implemented using only NAND gates. Boolean: Y = (A·B)'. Truth table: 00→1, 01→1, 10→1, 11→0. De Morgan's: (A·B)' = A' + B'.",
    },
    // ── Medium ────────────────────────────────────────────────────────────────
    {
        title: 'XOR Gate',
        description: '2-input XOR gate. Output is 1 when the inputs differ.',
        difficulty: 'easy',
        category: 'Basic Gates',
        tags: ['XOR', 'combinational'],
        inputs: ['A', 'B'],
        outputs: ['G1'],
        gates: [{ id: 'G1', type: 'XOR', inputs: ['A', 'B'], label: 'XOR' }],
        conceptualNotes:
            "XOR (exclusive-OR) outputs HIGH when an odd number of inputs are HIGH. Boolean: Y = A⊕B = A'B + AB'. Useful for parity generation and half adders. Truth table: 00→0, 01→1, 10→1, 11→0.",
    },
    {
        title: 'Half Adder',
        description:
            'Adds two 1-bit numbers A and B. Produces a Sum (XOR) and a Carry-out (AND).',
        difficulty: 'medium',
        category: 'Arithmetic',
        tags: ['adder', 'XOR', 'AND', 'combinational'],
        inputs: ['A', 'B'],
        outputs: ['SUM', 'CARRY'],
        gates: [
            { id: 'SUM', type: 'XOR', inputs: ['A', 'B'], label: 'Sum' },
            { id: 'CARRY', type: 'AND', inputs: ['A', 'B'], label: 'Carry' },
        ],
        conceptualNotes:
            'A half adder computes the binary sum of two bits without a carry-in. Sum = A⊕B, Carry = A·B. It is the building block for multi-bit adders. Limitation: cannot accept a carry-in from a previous stage — use a full adder for that.',
    },
    {
        title: '2:1 Multiplexer (MUX)',
        description:
            'Selects one of two data inputs (D0, D1) based on selector S. Output Y = D0 when S=0, D1 when S=1.',
        difficulty: 'medium',
        category: 'Data Routing',
        tags: ['MUX', 'selector', 'combinational'],
        inputs: ['D0', 'D1', 'S'],
        outputs: ['OUT'],
        gates: [
            { id: 'NOT_S', type: 'NOT', inputs: ['S'], label: "S'" },
            { id: 'AND0', type: 'AND', inputs: ['D0', 'NOT_S'], label: 'D0·S̄' },
            { id: 'AND1', type: 'AND', inputs: ['D1', 'S'], label: 'D1·S' },
            { id: 'OUT', type: 'OR', inputs: ['AND0', 'AND1'], label: 'Y' },
        ],
        conceptualNotes:
            "A 2:1 MUX routes one of two inputs to the output based on a selector line. Boolean: Y = D0·S' + D1·S. MUXes are used in ALUs, buses, and memory addressing. A 4:1 MUX requires 2 selector lines.",
    },
    {
        title: 'Full Adder',
        description:
            'Adds three 1-bit inputs (A, B, Cin) producing a Sum and a Carry-out.',
        difficulty: 'medium',
        category: 'Arithmetic',
        tags: ['adder', 'full adder', 'combinational'],
        inputs: ['A', 'B', 'Cin'],
        outputs: ['SUM', 'COUT'],
        gates: [
            { id: 'XOR1', type: 'XOR', inputs: ['A', 'B'], label: 'A⊕B' },
            { id: 'SUM', type: 'XOR', inputs: ['XOR1', 'Cin'], label: 'Sum' },
            { id: 'AND1', type: 'AND', inputs: ['A', 'B'], label: 'A·B' },
            { id: 'AND2', type: 'AND', inputs: ['XOR1', 'Cin'], label: '(A⊕B)·Cin' },
            { id: 'COUT', type: 'OR', inputs: ['AND1', 'AND2'], label: 'Cout' },
        ],
        conceptualNotes:
            'A full adder accepts two data bits (A, B) and a carry-in (Cin). Sum = A⊕B⊕Cin; Cout = A·B + Cin·(A⊕B). Full adders are chained to form ripple-carry adders. Carry propagation delay is the main performance bottleneck.',
    },
    // ── Hard ──────────────────────────────────────────────────────────────────
    {
        title: '3-Input Majority Gate',
        description:
            'Output is 1 when the majority (2 or 3) of the three inputs A, B, C are 1.',
        difficulty: 'hard',
        category: 'Logic Functions',
        tags: ['majority', 'combinational', 'SOP'],
        inputs: ['A', 'B', 'C'],
        outputs: ['OUT'],
        gates: [
            { id: 'AB', type: 'AND', inputs: ['A', 'B'], label: 'A·B' },
            { id: 'AC', type: 'AND', inputs: ['A', 'C'], label: 'A·C' },
            { id: 'BC', type: 'AND', inputs: ['B', 'C'], label: 'B·C' },
            { id: 'OUT', type: 'OR', inputs: ['AB', 'AC', 'BC'], label: 'Majority' },
        ],
        conceptualNotes:
            'The 3-input majority function is HIGH when at least 2 of 3 inputs are HIGH. Boolean SOP: Y = A·B + A·C + B·C. This function is symmetric — any permutation of inputs yields the same output. Used in fault-tolerant systems (triple modular redundancy).',
    },
    {
        title: '4-to-2 Encoder (with priority)',
        description:
            'Encodes 4 one-hot inputs (I0–I3) into a 2-bit binary output (Y1, Y0). I3 has highest priority.',
        difficulty: 'hard',
        category: 'Data Encoding',
        tags: ['encoder', 'priority', 'combinational'],
        inputs: ['I0', 'I1', 'I2', 'I3'],
        outputs: ['Y1', 'Y0'],
        gates: [
            { id: 'Y1', type: 'OR', inputs: ['I2', 'I3'], label: 'Y1' },
            { id: 'Y0', type: 'OR', inputs: ['I1', 'I3'], label: 'Y0' },
        ],
        conceptualNotes:
            'A 4:2 encoder converts a one-hot input into a binary code. Priority encoder resolves conflicts when multiple inputs are active simultaneously by prioritising the highest-numbered input. Y1 = I2+I3, Y0 = I1+I3. Output 00 → I0 active; 01 → I1; 10 → I2; 11 → I3.',
    },
];

// ── KB articles ───────────────────────────────────────────────────────────────

const KB_ARTICLES = [
    {
        slug: 'boolean-algebra-laws',
        text: `Boolean Algebra Laws:
Identity: A+0=A, A·1=A.
Null: A+1=1, A·0=0.
Idempotent: A+A=A, A·A=A.
Complement: A+A'=1, A·A'=0.
Double negation: (A')'=A.
Commutative: A+B=B+A, A·B=B·A.
Associative: (A+B)+C=A+(B+C).
Distributive: A·(B+C)=A·B+A·C.
Absorption: A+A·B=A, A·(A+B)=A.`,
    },
    {
        slug: 'de-morgans-theorem',
        text: `De Morgan's Theorems:
First: (A·B)' = A' + B'  — NAND = OR of complements.
Second: (A+B)' = A'·B'  — NOR = AND of complements.
Extended: complement of any expression — complement all variables and swap AND↔OR.
Application: simplifying NAND/NOR gate networks; converting between SOP and POS forms.`,
    },
    {
        slug: 'universal-gates',
        text: `Universal Gates (NAND and NOR):
NAND is universal: NOT using NAND — connect all inputs together. AND using two NANDs — NAND followed by NOT. OR using three NANDs.
NOR is universal: NOT using NOR. OR using two NORs. AND using three NORs.
Universal gates reduce the number of distinct chip types needed in a design.`,
    },
    {
        slug: 'combinational-vs-sequential',
        text: `Combinational vs Sequential Logic:
Combinational circuits: output depends only on current inputs. Examples: adders, MUX, encoders, decoders. No memory elements.
Sequential circuits: output depends on current inputs AND past history (state). Examples: flip-flops, registers, counters, finite state machines. Require clock signal.`,
    },
    {
        slug: 'propagation-delay-hazards',
        text: `Propagation Delay and Hazards:
Propagation delay (tpd): time from input change to output settling. Varies with gate type, fan-out, and load.
Static hazard: momentary glitch when a single input changes and two paths have unequal delays. Static-1 hazard: output briefly goes to 0. Static-0 hazard: briefly to 1.
Dynamic hazard: output changes more than once during a single input transition.
Removal: add consensus terms to cover adjacent 1s in the Karnaugh map; add redundant gates.`,
    },
    {
        slug: 'sum-of-products-product-of-sums',
        text: `SOP and POS Forms:
Sum of Products (SOP): OR of AND terms (minterms). Each AND term covers one row where output is 1. Canonical SOP uses all variables in each term.
Product of Sums (POS): AND of OR terms (maxterms). Each OR term covers one row where output is 0.
Simplification: Karnaugh maps group adjacent minterms into larger cubes to eliminate variables and reduce gate count.`,
    },
    {
        slug: 'flip-flops',
        text: `Flip-Flop Types:
SR flip-flop: Set (S=1,R=0) → Q=1; Reset (S=0,R=1) → Q=0; Hold (S=0,R=0); Invalid (S=1,R=1).
D flip-flop: Q follows D on clock edge. Most common in synchronous design.
JK flip-flop: J=K=1 toggles output. Eliminates invalid state of SR.
T flip-flop: toggles on T=1. Derived from JK with J=K=T.
Edge-triggered vs level-triggered: edge-triggered samples on clock transition; level-triggered transparent while clock is HIGH/LOW.`,
    },
    {
        slug: 'karnaugh-maps',
        text: `Karnaugh Maps (K-maps):
Visual method for simplifying Boolean functions up to ~6 variables.
Groups (implicants): must be powers of 2 (1, 2, 4, 8…). Larger groups → fewer literals → simpler expression.
Wrap-around: edges of the map are adjacent (the map is a torus).
Prime implicants: largest possible groupings. Essential prime implicants must be included.
Don't-care conditions (X): treat as 1 when it helps form larger groups.`,
    },
];

// ── Seed main ──────────────────────────────────────────────────────────────────

async function seed() {
    console.log('[Seed DL] Connecting to databases…');
    await connectMongoDB();
    await initQdrant();

    const adminId = 'seed_script';
    const now = new Date();

    // Seed circuits
    console.log('[Seed DL] Inserting circuits…');
    for (const data of CIRCUITS) {
        // Skip if title already exists
        const existing = await mongoDBService.listDlCircuits();
        if (existing.some((c) => c.title === data.title)) {
            console.log(`  ↳ Skipping "${data.title}" (already exists)`);
            continue;
        }

        const circuit: DlCircuit = {
            ...data,
            id: crypto.randomUUID(),
            createdBy: adminId,
            createdAt: now,
            updatedAt: now,
        };
        await mongoDBService.createDlCircuit(circuit);

        // Index in Qdrant
        await vectorService.upsert(
            `dl_circuit:${circuit.id}`,
            `${circuit.title}\n${circuit.description}\n${circuit.conceptualNotes}`,
            { type: 'dl_circuit', circuitId: circuit.id, title: circuit.title }
        );
        console.log(`  ↳ Created "${circuit.title}"`);
    }

    // Seed KB articles
    console.log('[Seed DL] Indexing KB articles…');
    for (const article of KB_ARTICLES) {
        await vectorService.upsert(
            `dl_kb:${article.slug}`,
            article.text,
            { type: 'dl_kb', slug: article.slug }
        );
        console.log(`  ↳ Indexed KB: ${article.slug}`);
    }

    console.log('[Seed DL] Done.');
    process.exit(0);
}

seed().catch((err) => {
    console.error('[Seed DL] Fatal error:', err);
    process.exit(1);
});
