'use client';

interface Props {
  headers: string[];
  rows: Record<string, number>[];
  activeInputs: Record<string, number>;
  outputKeys: string[];
}

export function TruthTable({ headers, rows, activeInputs, outputKeys }: Props) {
  if (!headers.length) return null;

  const inputKeys = headers.filter(h => !outputKeys.includes(h));

  const isActiveRow = (row: Record<string, number>) =>
    inputKeys.every(k => row[k] === (activeInputs[k] ?? 0));

  return (
    <div className="overflow-x-auto rounded-xl border border-white/10 bg-white/5">
      <table className="w-full text-center font-mono text-xs">
        <thead>
          <tr className="border-b border-white/10">
            {headers.map(h => (
              <th key={h} className={`px-3 py-2 text-[10px] font-semibold uppercase tracking-widest ${
                outputKeys.includes(h) ? 'text-emerald-400' : 'text-white/50'
              }`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const active = isActiveRow(row);
            return (
              <tr
                key={i}
                className={`border-b border-white/5 transition-colors ${
                  active ? 'bg-emerald-500/20' : 'hover:bg-white/5'
                }`}
              >
                {headers.map(h => {
                  const val = row[h];
                  const isOut = outputKeys.includes(h);
                  return (
                    <td key={h} className={`px-3 py-1.5 font-bold ${
                      isOut
                        ? val === 1 ? 'text-emerald-400' : 'text-rose-400'
                        : val === 1 ? 'text-blue-300' : 'text-white/40'
                    }`}>
                      {val}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
