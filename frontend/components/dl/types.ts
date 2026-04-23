// Shared types for the Digital Logic builder & viewer

export type GateType = 'AND' | 'OR' | 'NOT' | 'NAND' | 'NOR' | 'XOR' | 'XNOR' | 'BUFFER' | 'INPUT' | 'OUTPUT' | 'CUSTOM';

export interface CanvasGate {
  id: string;
  type: GateType;
  x: number;
  y: number;
  inputs: any[];   // ids or { sourceId, sourcePort } objects
  label?: string;
  subCircuitId?: string;
  subCircuitData?: DlCircuit; // For rendering custom ports
}

export interface Wire {
  id: string;
  fromId: string;   // source gate/node id
  fromPort: number; // which output port (0-based) on the source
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
  gates: { id: string; type: string; inputs: any[]; label?: string; subCircuitId?: string }[];
  isComponent?: boolean;
}

export interface AiMessage {
  text: string;
  type: 'insight' | 'question' | 'hint' | 'system';
  ts: number;
}
