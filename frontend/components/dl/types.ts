// Shared types for the Digital Logic builder & viewer

export type GateType = 'AND' | 'OR' | 'NOT' | 'NAND' | 'NOR' | 'XOR' | 'XNOR' | 'BUFFER' | 'INPUT' | 'OUTPUT';

export interface CanvasGate {
  id: string;
  type: GateType;
  x: number;
  y: number;
  inputs: string[];   // ids of gates / input-nodes that feed this gate
  label?: string;
}

export interface Wire {
  id: string;
  fromId: string;   // source gate/node id
  toId: string;     // target gate/node id
  toPort: number;   // which input port (0-based) on the target
}

export interface DlCircuit {
  id: string;
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;
  tags: string[];
  inputs: string[];
  outputs: string[];
  gates: { id: string; type: string; inputs: string[]; label?: string }[];
}

export interface AiMessage {
  text: string;
  type: 'insight' | 'question' | 'hint' | 'system';
  ts: number;
}
