'use client';

import type { GateType } from './types';

const PALETTE: { type: GateType; label: string; color: string; desc: string }[] = [
  { type: 'AND',    label: 'AND',    color: '#3b82f6', desc: 'Output 1 only if ALL inputs are 1' },
  { type: 'OR',     label: 'OR',     color: '#a855f7', desc: 'Output 1 if ANY input is 1' },
  { type: 'NOT',    label: 'NOT',    color: '#f43f5e', desc: 'Inverts single input' },
  { type: 'XOR',    label: 'XOR',    color: '#14b8a6', desc: 'Output 1 if inputs differ' },
  { type: 'NAND',   label: 'NAND',   color: '#f97316', desc: 'NOT of AND' },
  { type: 'NOR',    label: 'NOR',    color: '#ec4899', desc: 'NOT of OR' },
  { type: 'XNOR',   label: 'XNOR',   color: '#06b6d4', desc: 'Output 1 if inputs match' },
  { type: 'INPUT',  label: 'Input',  color: '#22c55e', desc: 'Circuit input port' },
  { type: 'OUTPUT', label: 'Output', color: '#eab308', desc: 'Circuit output port' },
];

import type { GateType, DlCircuit } from './types';

interface Props {
  onDragStart: (type: GateType, subCircuitId?: string) => void;
  components?: DlCircuit[];
}

export function GatePalette({ onDragStart, components = [] }: Props) {
  return (
    <div className="flex flex-col gap-1 p-3">
      <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-emerald-400/60">
        GATES
      </p>
      {PALETTE.filter(p => !['INPUT','OUTPUT'].includes(p.type)).map(g => (
        <PaletteItem key={g.type} {...g} onDragStart={() => onDragStart(g.type)} />
      ))}
      
      <p className="mb-1 mt-3 text-[10px] font-semibold uppercase tracking-widest text-emerald-400/60">
        I/O
      </p>
      {PALETTE.filter(p => ['INPUT','OUTPUT'].includes(p.type)).map(g => (
        <PaletteItem key={g.type} {...g} onDragStart={() => onDragStart(g.type)} />
      ))}

      {components.length > 0 && (
        <>
          <p className="mb-1 mt-3 text-[10px] font-semibold uppercase tracking-widest text-emerald-400/60">
            MY COMPONENTS
          </p>
          {components.map(c => (
            <PaletteItem 
              key={c.id} 
              type="CUSTOM" 
              label={c.title} 
              color="#fbbf24" 
              desc={c.description} 
              onDragStart={() => onDragStart('CUSTOM', c.id)} 
            />
          ))}
        </>
      )}
    </div>
  );
}

function PaletteItem({
  type, label, color, desc, onDragStart,
}: { type: GateType; label: string; color: string; desc: string; onDragStart: () => void }) {
  return (
    <div
      draggable
      title={desc}
      onDragStart={onDragStart}
      className="group flex cursor-grab flex-col items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-2 transition-all hover:border-emerald-500/50 hover:bg-emerald-500/10 active:cursor-grabbing"
    >
      <div
        className="flex h-9 w-9 items-center justify-center rounded-lg font-mono text-[8px] font-bold text-white shadow overflow-hidden"
        style={{ background: color + '33', border: `1.5px solid ${color}` }}
      >
        <span className="truncate px-0.5" style={{ color }}>{label.slice(0, 5)}</span>
      </div>
      <span className="text-[8px] font-medium text-white/50 group-hover:text-emerald-300 truncate w-full text-center">
        {label}
      </span>
    </div>
  );
}
