'use client';

import { useEffect, useRef, useState } from 'react';

interface SkillNode {
  id: string;
  label: string;
  type: 'user' | 'skill' | 'practiced';
  avgScore?: number;
  sessions?: number;
  lastScore?: number;
}

interface SkillLink {
  source: string;
  target: string;
  type: 'HAS_SKILL' | 'PRACTICED';
  avgScore?: number;
}

interface SkillGraphData {
  nodes: SkillNode[];
  links: SkillLink[];
}

interface Props {
  /** userId is accepted for future use (e.g. admin viewing another user's graph).
   *  The current fetch relies on the authenticated session cookie instead. */
  userId: string;
}

const W = 640;
const H = 420;
const CENTER_X = W / 2;
const CENTER_Y = H / 2;
const RADIUS = 160;
const USER_R = 28;
const SKILL_R = 18;

function scoreColor(score: number | undefined): string {
  if (score === undefined) return 'var(--color-primary)';
  if (score >= 70) return '#10b981';
  if (score >= 50) return '#f59e0b';
  return '#ef4444';
}

function scoreLabel(score: number | undefined): string {
  if (score === undefined) return '';
  return `${Math.round(score)}%`;
}

export function SkillGraph({ userId: _userId }: Props) {
  const [graph, setGraph] = useState<SkillGraphData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<SkillNode | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    fetch('/api/profile/skill-graph')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setGraph)
      .catch(() => setGraph({ nodes: [], links: [] }))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="border-primary h-8 w-8 animate-spin rounded-full border-2 border-t-transparent" />
      </div>
    );
  }

  if (!graph || graph.nodes.length === 0) {
    return (
      <p className="text-muted-foreground py-8 text-center text-sm">
        No skill data yet. Complete an interview or update your profile to populate the graph.
      </p>
    );
  }

  // Lay out non-user nodes in a circle
  const skillNodes = graph.nodes.filter((n) => n.type !== 'user');
  const userNode = graph.nodes.find((n) => n.type === 'user');
  const angleStep = skillNodes.length > 0 ? (2 * Math.PI) / skillNodes.length : 0;

  const positions = new Map<string, { x: number; y: number }>();
  if (userNode) positions.set(userNode.id, { x: CENTER_X, y: CENTER_Y });
  skillNodes.forEach((node, i) => {
    const angle = i * angleStep - Math.PI / 2;
    positions.set(node.id, {
      x: CENTER_X + RADIUS * Math.cos(angle),
      y: CENTER_Y + RADIUS * Math.sin(angle),
    });
  });

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="mx-auto w-full max-w-2xl"
        style={{ maxHeight: 420 }}
      >
        {/* Links */}
        {graph.links.map((link, i) => {
          const src = positions.get(link.source);
          const tgt = positions.get(link.target);
          if (!src || !tgt) return null;
          const isPracticed = link.type === 'PRACTICED';
          return (
            <line
              key={i}
              x1={src.x}
              y1={src.y}
              x2={tgt.x}
              y2={tgt.y}
              stroke={isPracticed ? scoreColor(link.avgScore) : 'currentColor'}
              strokeWidth={isPracticed ? 2 : 1.5}
              strokeDasharray={isPracticed ? '5 3' : undefined}
              strokeOpacity={0.45}
            />
          );
        })}

        {/* Skill nodes */}
        {skillNodes.map((node) => {
          const pos = positions.get(node.id)!;
          const color = node.type === 'practiced' ? scoreColor(node.avgScore) : 'var(--color-primary)';
          const isSelected = selected?.id === node.id;
          return (
            <g
              key={node.id}
              onClick={() => setSelected(isSelected ? null : node)}
              className="cursor-pointer"
            >
              <circle
                cx={pos.x}
                cy={pos.y}
                r={SKILL_R + (isSelected ? 4 : 0)}
                fill={color}
                fillOpacity={isSelected ? 0.3 : 0.15}
                stroke={color}
                strokeWidth={isSelected ? 2.5 : 1.5}
              />
              <text
                x={pos.x}
                y={pos.y + SKILL_R + 14}
                textAnchor="middle"
                fontSize={10}
                fill="currentColor"
              >
                {node.label.length > 12 ? node.label.slice(0, 11) + '…' : node.label}
              </text>
              {node.avgScore !== undefined && (
                <text
                  x={pos.x}
                  y={pos.y + 4}
                  textAnchor="middle"
                  fontSize={9}
                  fontWeight="600"
                  fill={color}
                >
                  {scoreLabel(node.avgScore)}
                </text>
              )}
            </g>
          );
        })}

        {/* User centre node */}
        {userNode && (
          <g>
            <circle
              cx={CENTER_X}
              cy={CENTER_Y}
              r={USER_R}
              fill="var(--color-primary)"
              fillOpacity={0.2}
              stroke="var(--color-primary)"
              strokeWidth={2}
            />
            <text
              x={CENTER_X}
              y={CENTER_Y + 4}
              textAnchor="middle"
              fontSize={11}
              fontWeight="700"
              fill="var(--color-primary)"
            >
              {userNode.label?.split(' ')[0]?.slice(0, 6) ?? 'Me'}
            </text>
          </g>
        )}
      </svg>

      {/* Selection detail panel */}
      {selected && (
        <div className="border-border bg-card mt-4 rounded-xl border p-4 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-foreground font-semibold capitalize">{selected.label}</p>
            <button
              onClick={() => setSelected(null)}
              className="text-muted-foreground hover:text-foreground text-xs"
            >
              ✕
            </button>
          </div>
          <div className="grid grid-cols-3 gap-4 text-center">
            {selected.avgScore !== undefined && (
              <div>
                <p className="text-muted-foreground text-xs">Avg Score</p>
                <p className="text-lg font-bold" style={{ color: scoreColor(selected.avgScore) }}>
                  {Math.round(selected.avgScore)}%
                </p>
              </div>
            )}
            {selected.sessions !== undefined && (
              <div>
                <p className="text-muted-foreground text-xs">Sessions</p>
                <p className="text-foreground text-lg font-bold">{selected.sessions}</p>
              </div>
            )}
            {selected.lastScore !== undefined && (
              <div>
                <p className="text-muted-foreground text-xs">Last Score</p>
                <p className="text-lg font-bold" style={{ color: scoreColor(selected.lastScore) }}>
                  {Math.round(selected.lastScore)}%
                </p>
              </div>
            )}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className="h-2 rounded-full transition-all"
                style={{
                  width: `${selected.avgScore ?? 0}%`,
                  backgroundColor: scoreColor(selected.avgScore),
                }}
              />
            </div>
            <span className="text-muted-foreground text-xs">{Math.round(selected.avgScore ?? 0)}%</span>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-4 rounded" style={{ background: '#10b981', opacity: 0.8 }} />
          Strong (≥70%)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-4 rounded" style={{ background: '#f59e0b', opacity: 0.8 }} />
          Improving (50–69%)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-4 rounded" style={{ background: '#ef4444', opacity: 0.8 }} />
          Needs work (&lt;50%)
        </span>
      </div>
    </div>
  );
}
