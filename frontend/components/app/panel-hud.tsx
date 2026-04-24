'use client';

import { useEffect, useState, useCallback } from 'react';
import { useDataChannel } from '@livekit/components-react';
import { Crown, Hand, Users, Bot, Mic, MicOff, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'motion/react';

// ── Types ─────────────────────────────────────────────────────────────────────
export interface PanelMemberUI {
  identity: string;
  name: string;
  role: string;
  isAgent: boolean;
  isCandidate?: boolean;
}

interface PanelHUDProps {
  panelists: PanelMemberUI[];
  candidateName: string;
  isAdmin: boolean;
  myIdentity: string;
  onRaiseHand?: () => void;
  onPassFloor?: (toIdentity: string) => void;
  onRevokeFloor?: (fromIdentity: string) => void;
  className?: string;
}

// ── Floor event data from LiveKit data channel ─────────────────────────────
interface FloorEvent {
  type: string;
  from?: string;
  from_name?: string;
  to?: string;
  to_name?: string;
  target?: string;
  by?: string;
  text?: string;
  role?: string;
  panelistCount?: number;
}

function roleBadgeStyle(role: string, isAgent: boolean) {
  if (isAgent) return 'bg-violet-500/15 text-violet-400 border-violet-500/20';
  if (role.toLowerCase().includes('hr')) return 'bg-blue-500/15 text-blue-400 border-blue-500/20';
  if (role.toLowerCase().includes('tech')) return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20';
  return 'bg-zinc-500/15 text-zinc-400 border-zinc-500/20';
}

// ── Component ─────────────────────────────────────────────────────────────────
export function PanelHUD({
  panelists,
  candidateName,
  isAdmin,
  myIdentity,
  onRaiseHand,
  onPassFloor,
  onRevokeFloor,
  className,
}: PanelHUDProps) {
  const [floorHolder, setFloorHolder] = useState<string | null>(null);
  const [floorHolderName, setFloorHolderName] = useState<string | null>(null);
  const [requesting, setRequesting] = useState<Set<string>>(new Set());
  const [lastUtterance, setLastUtterance] = useState<{ name: string; text: string } | null>(null);
  const [panelLoaded, setPanelLoaded] = useState(false);

  // Listen to LiveKit data-channel panel events
  const { message } = useDataChannel('*');

  useEffect(() => {
    if (!message?.payload) return;
    try {
      const event: FloorEvent = JSON.parse(new TextDecoder().decode(message.payload));
      switch (event.type) {
        case 'floor_grant':
          setFloorHolder(event.to ?? null);
          setFloorHolderName(event.to_name ?? null);
          setRequesting(prev => { const n = new Set(prev); n.delete(event.to ?? ''); return n; });
          break;
        case 'floor_cede':
        case 'floor_revoke':
          setFloorHolder(null);
          setFloorHolderName(null);
          break;
        case 'floor_request':
          setRequesting(prev => new Set(prev).add(event.from ?? ''));
          break;
        case 'panelist_utterance':
          setLastUtterance({ name: event.from_name ?? 'Panelist', text: event.text ?? '' });
          setTimeout(() => setLastUtterance(null), 8000);
          break;
        case 'panel_context_loaded':
          setPanelLoaded(true);
          break;
      }
    } catch { /* ignore parse errors */ }
  }, [message]);

  const isMyFloor = floorHolder === myIdentity;
  const amRequesting = requesting.has(myIdentity);

  if (panelists.length === 0) return null;

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {/* Header */}
      <div className="flex items-center gap-2">
        <Users className="h-4 w-4 text-primary" />
        <span className="text-foreground text-sm font-semibold">
          Panel · {panelists.length + 1} members
        </span>
        {panelLoaded && (
          <span className="ml-auto rounded-full bg-emerald-500/15 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-500">
            AI READY
          </span>
        )}
      </div>

      {/* Roster */}
      <div className="space-y-1.5">
        {/* Panelists */}
        {panelists.map(p => {
          const hasFloor = floorHolder === p.identity;
          const isReq = requesting.has(p.identity);
          return (
            <motion.div
              key={p.identity}
              layout
              className={cn(
                'relative flex items-center gap-2.5 rounded-xl px-3 py-2 transition-all duration-300',
                hasFloor
                  ? 'bg-violet-500/10 border border-violet-500/25 shadow-[0_0_12px_rgba(139,92,246,0.15)]'
                  : 'bg-muted/40 border border-transparent',
              )}
            >
              {/* Avatar */}
              <div className={cn(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold',
                p.isAgent ? 'bg-violet-500/20 text-violet-300' : 'bg-muted text-foreground',
              )}>
                {p.isAgent ? <Bot className="h-3.5 w-3.5" /> : p.name[0]?.toUpperCase()}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-foreground text-xs font-semibold truncate">{p.name}</span>
                  {hasFloor && <Crown className="h-3 w-3 text-amber-400 shrink-0" />}
                  {isReq && !hasFloor && <Hand className="h-3 w-3 text-blue-400 shrink-0 animate-bounce" />}
                </div>
                <span className={cn(
                  'rounded-sm border px-1 py-0.5 text-[9px] font-semibold',
                  roleBadgeStyle(p.role, p.isAgent),
                )}>
                  {p.isAgent ? 'AI' : p.role}
                </span>
              </div>

              {/* Admin controls */}
              {isAdmin && !p.isAgent && (
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  {!hasFloor && (
                    <button
                      onClick={() => onPassFloor?.(p.identity)}
                      className="flex h-5 w-5 items-center justify-center rounded bg-violet-500/20 text-violet-400 hover:bg-violet-500/30 transition-colors"
                      title={`Grant floor to ${p.name}`}
                    >
                      <ChevronRight className="h-3 w-3" />
                    </button>
                  )}
                  {hasFloor && (
                    <button
                      onClick={() => onRevokeFloor?.(p.identity)}
                      className="flex h-5 w-5 items-center justify-center rounded bg-red-500/20 text-red-400 hover:bg-red-500/30 transition-colors"
                      title="Revoke floor"
                    >
                      <MicOff className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          );
        })}

        {/* Candidate */}
        <div className="flex items-center gap-2.5 rounded-xl border border-transparent bg-muted/20 px-3 py-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-xs font-bold text-emerald-300">
            <Mic className="h-3.5 w-3.5" />
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-foreground text-xs font-semibold truncate">{candidateName}</span>
            <div className="mt-0.5">
              <span className="rounded-sm border border-emerald-500/20 bg-emerald-500/10 px-1 py-0.5 text-[9px] font-semibold text-emerald-400">
                Candidate
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* My floor controls */}
      <div className="flex gap-2">
        {!isMyFloor && !amRequesting && (
          <button
            onClick={onRaiseHand}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
          >
            <Hand className="h-3.5 w-3.5" /> Raise Hand
          </button>
        )}
        {amRequesting && (
          <div className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-blue-500/20 bg-blue-500/10 px-3 py-2 text-xs font-semibold text-blue-400">
            <Hand className="h-3.5 w-3.5 animate-bounce" /> Requesting…
          </div>
        )}
        {isMyFloor && (
          <button
            onClick={() => onPassFloor?.('')}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-violet-500/20 bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-300 hover:bg-violet-500/25 transition-colors"
          >
            <Crown className="h-3.5 w-3.5 text-amber-400" /> Pass Floor
          </button>
        )}
      </div>

      {/* Last panelist utterance preview */}
      <AnimatePresence>
        {lastUtterance && (
          <motion.div
            key="utterance"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="rounded-xl border border-border bg-muted/30 px-3 py-2"
          >
            <p className="text-muted-foreground text-[10px] font-semibold mb-0.5">{lastUtterance.name} said:</p>
            <p className="text-foreground text-xs line-clamp-2 italic">"{lastUtterance.text}"</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
