'use client';

import { cn } from '@/lib/utils';
import { useRoomContext } from '@livekit/components-react';
import { RoomEvent } from 'livekit-client';
import { CheckCircle2, AlertCircle, Loader2, Wrench } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export type ToolEventStatus = 'in_progress' | 'success' | 'error';

export interface ToolEvent {
  id: string;
  tool: string;
  status: ToolEventStatus;
  reason?: string;
  timestamp: number;
}

interface ToolActivityPanelProps {
  /** Compact single-chip view (for all users below agent tile). */
  compact?: boolean;
  className?: string;
}

/**
 * Listens to the LiveKit data-channel for tool lifecycle events emitted by
 * the Python agent and renders them as a scrollable activity log.
 *
 * In compact mode only the most recent event is shown as a small chip.
 */
export function ToolActivityPanel({ compact = false, className }: ToolActivityPanelProps) {
  const room = useRoomContext();
  const [events, setEvents] = useState<ToolEvent[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!room) return;

    const handleData = (payload: Uint8Array) => {
      try {
        const msg = JSON.parse(new TextDecoder().decode(payload)) as Record<string, unknown>;
        const type = msg.type as string | undefined;

        if (type === 'tool_start') {
          const tool = String(msg.tool ?? 'unknown');
          setEvents((prev) => [
            ...prev,
            { id: `${Date.now()}-${tool}`, tool, status: 'in_progress', timestamp: Date.now() },
          ]);
        } else if (type === 'tool_success') {
          const tool = String(msg.tool ?? '');
          setEvents((prev) =>
            prev.map((e) =>
              e.tool === tool && e.status === 'in_progress'
                ? { ...e, status: 'success' }
                : e,
            ),
          );
        } else if (type === 'tool_error') {
          const tool = String(msg.tool ?? '');
          const reason = String(msg.reason ?? 'Unknown error');
          setEvents((prev) =>
            prev.map((e) =>
              e.tool === tool && e.status === 'in_progress'
                ? { ...e, status: 'error', reason }
                : e,
            ),
          );
        }
      } catch {
        // Ignore non-JSON or unrelated messages
      }
    };

    room.on(RoomEvent.DataReceived, handleData);
    return () => {
      room.off(RoomEvent.DataReceived, handleData);
    };
  }, [room]);

  // Auto-scroll in full mode
  useEffect(() => {
    if (!compact) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [events, compact]);

  if (events.length === 0) return null;

  // ── Compact chip: latest event only ──────────────────────────────────────
  if (compact) {
    const latest = events[events.length - 1];
    return (
      <div
        className={cn(
          'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all',
          latest.status === 'in_progress' && 'border-blue-400/30 bg-blue-500/10 text-blue-500',
          latest.status === 'success' && 'border-emerald-400/30 bg-emerald-500/10 text-emerald-600',
          latest.status === 'error' && 'border-red-400/30 bg-red-500/10 text-red-500',
          className,
        )}
      >
        {latest.status === 'in_progress' && <Loader2 className="h-3 w-3 animate-spin" />}
        {latest.status === 'success' && <CheckCircle2 className="h-3 w-3" />}
        {latest.status === 'error' && <AlertCircle className="h-3 w-3" />}
        <span>
          {latest.status === 'in_progress' && `Running ${toolLabel(latest.tool)}…`}
          {latest.status === 'success' && `${toolLabel(latest.tool)} complete`}
          {latest.status === 'error' && `⚠ ${toolLabel(latest.tool)} failed`}
        </span>
      </div>
    );
  }

  // ── Full scrollable log ───────────────────────────────────────────────────
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <p className="text-muted-foreground mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
        <Wrench className="h-3 w-3" />
        Tool Activity
      </p>
      <div className="scrollbar-thin max-h-40 overflow-y-auto space-y-1 pr-1">
        {events.map((e) => (
          <div
            key={e.id}
            className={cn(
              'flex items-start gap-2 rounded-lg px-2 py-1.5 text-xs',
              e.status === 'in_progress' && 'bg-blue-500/10 text-blue-500',
              e.status === 'success' && 'bg-emerald-500/10 text-emerald-600',
              e.status === 'error' && 'bg-red-500/10 text-red-500',
            )}
          >
            <span className="shrink-0 pt-px">
              {e.status === 'in_progress' && <Loader2 className="h-3 w-3 animate-spin" />}
              {e.status === 'success' && <CheckCircle2 className="h-3 w-3" />}
              {e.status === 'error' && <AlertCircle className="h-3 w-3" />}
            </span>
            <div className="min-w-0">
              <span className="font-medium">{toolLabel(e.tool)}</span>
              {e.status === 'error' && e.reason && (
                <p className="text-muted-foreground mt-0.5 break-words font-normal">{e.reason}</p>
              )}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}

function toolLabel(name: string): string {
  const labels: Record<string, string> = {
    endInterview: 'Saving results',
    searchKnowledge: 'Knowledge search',
    saveBasicInfo: 'Saving profile',
    addSkill: 'Adding skill',
    addExperience: 'Adding experience',
    addEducation: 'Adding education',
    finalizeProfile: 'Finalizing profile',
  };
  return labels[name] ?? name;
}
