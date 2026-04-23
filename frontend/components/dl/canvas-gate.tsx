'use client';

import type { CanvasGate } from './types';

const GATE_COLORS: Record<string, string> = {
  AND:    '#3b82f6', OR:  '#a855f7', NOT:    '#f43f5e',
  NAND:   '#f97316', NOR: '#ec4899', XOR:    '#14b8a6',
  XNOR:   '#06b6d4', BUFFER: '#6b7280',
  INPUT:  '#22c55e', OUTPUT: '#eab308',
};

/** Number of INPUT ports on the left side of each gate type */
const IN_PORT_COUNT: Record<string, number> = {
  AND: 2, OR: 2, NAND: 2, NOR: 2, XOR: 2, XNOR: 2,
  NOT: 1, BUFFER: 1,
  INPUT: 0,
  OUTPUT: 1,
};

/** Number of OUTPUT ports on the right side */
const OUT_PORT_COUNT: Record<string, number> = {
  AND: 1, OR: 1, NAND: 1, NOR: 1, XOR: 1, XNOR: 1,
  NOT: 1, BUFFER: 1,
  INPUT: 1,
  OUTPUT: 0,
};

export const GATE_W = 80;
export const GATE_H = 52;

interface Props {
  gate: CanvasGate;
  signalValue?: number; // Main output signal (port 0)
  multiSignals?: Record<number, number>; // For CUSTOM gates with multiple outputs
  selected: boolean;
  connectingFrom: { id: string; port: number } | null;
  onMouseDown: (e: React.MouseEvent, id: string) => void;
  onPortClick: (gateId: string, portIndex: number, side: 'in' | 'out') => void;
}

export function CanvasGateNode({
  gate, multiSignals, selected, connectingFrom, onMouseDown, onPortClick,
}: Props) {
  const color = GATE_COLORS[gate.type] ?? '#6b7280';
  const isCustom = gate.type === 'CUSTOM';
  
  const inPorts = isCustom ? (gate.subCircuitData?.inputs.length ?? 0) : (IN_PORT_COUNT[gate.type] ?? 0);
  const outPorts = isCustom ? (gate.subCircuitData?.outputs.length ?? 1) : (OUT_PORT_COUNT[gate.type] ?? 0);
  
  const isSelected = selected;
  const mainSignal = multiSignals?.[0] ?? 0;
  const isActive = mainSignal === 1;
  const isInputGate = gate.type === 'INPUT';
  const borderColor = isSelected ? '#10b981' : isActive ? color : '#ffffff22';

  return (
    <g
      transform={`translate(${gate.x}, ${gate.y})`}
      style={{ cursor: 'move' }}
      onMouseDown={e => onMouseDown(e, gate.id)}
    >
      {/* Gate body */}
      <rect
        width={GATE_W} height={GATE_H} rx={10}
        fill={color + '22'}
        stroke={borderColor}
        strokeWidth={isSelected ? 2 : 1.5}
      />
      {/* Gate label */}
      <text
        x={GATE_W / 2} y={GATE_H / 2 - (isCustom ? 4 : 0)}
        textAnchor="middle" dominantBaseline="middle"
        fill={color} fontSize={isCustom ? 9 : 11} fontWeight={700} fontFamily="monospace"
      >
        {isCustom ? (gate.label || 'COMPONENT') : gate.type}
      </text>
      {isCustom && (
        <text
          x={GATE_W / 2} y={GATE_H / 2 + 8}
          textAnchor="middle" dominantBaseline="middle"
          fill="white/30" fontSize={7} fontWeight={500}
        >
          {gate.subCircuitData?.title || 'Unknown'}
        </text>
      )}

      {/* Input ports (left side) */}
      {Array.from({ length: inPorts }).map((_, i) => {
        const py = inPorts === 1 ? GATE_H / 2 : (GATE_H / (inPorts + 1)) * (i + 1);
        const isConnecting = connectingFrom && connectingFrom.id !== gate.id;
        return (
          <g key={i} className="group/port">
            {/* Invisible larger hit area */}
            <circle
              cx={0} cy={py} r={12}
              fill="transparent"
              style={{ cursor: 'crosshair' }}
              onMouseDown={e => { e.stopPropagation(); onPortClick(gate.id, i, 'in'); }}
            />
            <circle
              cx={0} cy={py} r={isSelected ? 6 : 5}
              fill={isConnecting ? '#10b98144' : '#1e293b'}
              stroke={isConnecting ? '#10b981' : '#ffffff44'}
              strokeWidth={1.5}
              className="transition-all group-hover/port:r-7"
              style={{ pointerEvents: 'none' }}
            />
            {isCustom && gate.subCircuitData && (
              <text x={10} y={py} dominantBaseline="middle" fill="white/40" fontSize={7} className="pointer-events-none">
                {gate.subCircuitData.inputs[i]}
              </text>
            )}
          </g>
        );
      })}

      {/* Output ports (right side) */}
      {Array.from({ length: outPorts }).map((_, i) => {
        const py = outPorts === 1 ? GATE_H / 2 : (GATE_H / (outPorts + 1)) * (i + 1);
        const sig = multiSignals?.[i] ?? 0;
        const portActive = sig === 1;
        const isFromThis = connectingFrom?.id === gate.id && connectingFrom?.port === i;

        return (
          <g key={i} className="group/port">
            {/* Invisible larger hit area */}
            <circle
              cx={GATE_W} cy={py} r={12}
              fill="transparent"
              style={{ cursor: 'crosshair' }}
              onMouseDown={e => { e.stopPropagation(); onPortClick(gate.id, i, 'out'); }}
            />
            <circle
              cx={GATE_W} cy={py} r={isSelected ? 6 : 5}
              fill={portActive ? '#22c55e33' : (isFromThis ? '#10b98144' : '#1e293b')}
              stroke={isInputGate ? color : (portActive ? '#22c55e' : (isFromThis ? '#10b981' : '#ffffff44'))}
              strokeWidth={2}
              className="transition-all group-hover/port:r-7"
              style={{ pointerEvents: 'none' }}
            />
            {isCustom && gate.subCircuitData && (
              <text x={GATE_W - 10} y={py} textAnchor="end" dominantBaseline="middle" fill="white/40" fontSize={7} className="pointer-events-none">
                {gate.subCircuitData.outputs[i]}
              </text>
            )}
          </g>
        );
      })}

      {/* Input gate: show value badge on body */}
      {isInputGate && (
        <text x={GATE_W / 2} y={GATE_H / 2 + 14}
          textAnchor="middle" fill={color} fontSize={9} fontWeight={800}>
          {mainSignal === 1 ? 'HIGH' : 'LOW'}
        </text>
      )}
      {/* Label below */}
      {gate.label && !isCustom && (
        <text x={GATE_W / 2} y={GATE_H + 12}
          textAnchor="middle" fill="#ffffff66" fontSize={9}
        >
          {gate.label}
        </text>
      )}
    </g>
  );
}

/** Returns the pixel position of a gate's output port */
export function getOutPortPos(gate: CanvasGate, portIndex: number = 0) {
  const outPorts = gate.type === 'CUSTOM' ? (gate.subCircuitData?.outputs.length ?? 1) : (OUT_PORT_COUNT[gate.type] ?? 0);
  const py = outPorts === 1 ? GATE_H / 2 : (GATE_H / (outPorts + 1)) * (portIndex + 1);
  return { x: gate.x + GATE_W, y: gate.y + py };
}

/** Returns pixel position of gate's Nth input port */
export function getInPortPos(gate: CanvasGate, portIndex: number) {
  const inPorts = gate.type === 'CUSTOM' ? (gate.subCircuitData?.inputs.length ?? 0) : (IN_PORT_COUNT[gate.type] ?? 0);
  const py = inPorts === 1 ? GATE_H / 2 : (GATE_H / (inPorts + 1)) * (portIndex + 1);
  return { x: gate.x, y: gate.y + py };
}
