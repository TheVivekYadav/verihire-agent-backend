'use client';

import type { CanvasGate } from './types';

const GATE_COLORS: Record<string, string> = {
  AND:    '#3b82f6', OR:  '#a855f7', NOT:    '#f43f5e',
  NAND:   '#f97316', NOR: '#ec4899', XOR:    '#14b8a6',
  XNOR:   '#06b6d4', BUFFER: '#6b7280',
  INPUT:  '#22c55e', OUTPUT: '#eab308',
};

const PORT_COUNT: Record<string, number> = {
  AND: 2, OR: 2, NAND: 2, NOR: 2, XOR: 2, XNOR: 2,
  NOT: 1, BUFFER: 1, INPUT: 0, OUTPUT: 1,
};

export const GATE_W = 80;
export const GATE_H = 52;

interface Props {
  gate: CanvasGate;
  signalValue?: number;
  selected: boolean;
  connectingFrom: string | null;
  onMouseDown: (e: React.MouseEvent, id: string) => void;
  onPortClick: (gateId: string, portIndex: number, side: 'in' | 'out') => void;
}

export function CanvasGateNode({
  gate, signalValue, selected, connectingFrom, onMouseDown, onPortClick,
}: Props) {
  const color = GATE_COLORS[gate.type] ?? '#6b7280';
  const inPorts = PORT_COUNT[gate.type] ?? 2;
  const isActive = signalValue === 1;
  const borderColor = selected ? '#10b981' : isActive ? color : '#ffffff22';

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
        strokeWidth={selected ? 2 : 1.5}
      />
      {/* Gate label */}
      <text
        x={GATE_W / 2} y={GATE_H / 2 + 1}
        textAnchor="middle" dominantBaseline="middle"
        fill={color} fontSize={11} fontWeight={700} fontFamily="monospace"
      >
        {gate.type}
      </text>
      {/* Signal badge */}
      {signalValue !== undefined && (
        <circle cx={GATE_W - 8} cy={8} r={6}
          fill={isActive ? '#22c55e' : '#f43f5e'}
          stroke="#000" strokeWidth={0.5}
        />
      )}
      {signalValue !== undefined && (
        <text x={GATE_W - 8} y={8}
          textAnchor="middle" dominantBaseline="middle"
          fill="#fff" fontSize={7} fontWeight={800}
        >
          {signalValue}
        </text>
      )}
      {/* Input ports */}
      {Array.from({ length: inPorts }).map((_, i) => {
        const py = inPorts === 1 ? GATE_H / 2 : (GATE_H / (inPorts + 1)) * (i + 1);
        return (
          <circle
            key={i}
            cx={0} cy={py} r={5}
            fill={connectingFrom ? '#10b981' : '#1e293b'}
            stroke={connectingFrom ? '#10b981' : '#ffffff44'}
            strokeWidth={1.5}
            style={{ cursor: 'crosshair' }}
            onMouseDown={e => { e.stopPropagation(); onPortClick(gate.id, i, 'in'); }}
          />
        );
      })}
      {/* Output port */}
      {gate.type !== 'INPUT' && (
        <circle
          cx={GATE_W} cy={GATE_H / 2} r={5}
          fill={isActive ? '#22c55e33' : '#1e293b'}
          stroke={isActive ? '#22c55e' : '#ffffff44'}
          strokeWidth={1.5}
          style={{ cursor: 'crosshair' }}
          onMouseDown={e => { e.stopPropagation(); onPortClick(gate.id, 0, 'out'); }}
        />
      )}
      {/* Label below */}
      {gate.label && (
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
export function getOutPortPos(gate: CanvasGate) {
  return { x: gate.x + GATE_W, y: gate.y + GATE_H / 2 };
}

/** Returns pixel position of gate's Nth input port */
export function getInPortPos(gate: CanvasGate, portIndex: number) {
  const inPorts = PORT_COUNT[gate.type] ?? 2;
  const py = inPorts === 1 ? GATE_H / 2 : (GATE_H / (inPorts + 1)) * (portIndex + 1);
  return { x: gate.x, y: gate.y + py };
}
