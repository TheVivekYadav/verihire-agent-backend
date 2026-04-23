'use client';

import { cn } from '@/lib/utils';
import { useRoomContext } from '@livekit/components-react';
import { RoomEvent } from 'livekit-client';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, BookOpen, CheckCircle2, Loader2, User, Wrench, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

export type ToolEventStatus = 'in_progress' | 'success' | 'error';

export interface ToolEvent {
  id: string;
  tool: string;
  status: ToolEventStatus;
  reason?: string;
  timestamp: number;
}

type StartupPhase = 'rag' | 'memories' | 'profile' | 'speaking';
type StartupStatus = 'loading' | 'done';

interface StartupStep {
  phase: StartupPhase;
  status: StartupStatus;
  label: string;
  timestamp: number;
}

interface ToolActivityPanelProps {
  /** Compact single-chip view (for all users below agent tile). */
  compact?: boolean;
  className?: string;
}

// ─── Phase metadata ───────────────────────────────────────────────────────────

const PHASE_ICON: Record<StartupPhase, React.ReactNode> = {
  rag: <BookOpen className="h-3 w-3 shrink-0" />,
  memories: <Zap className="h-3 w-3 shrink-0" />,
  profile: <User className="h-3 w-3 shrink-0" />,
  speaking: <CheckCircle2 className="h-3 w-3 shrink-0 text-green-400" />,
};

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
  return labels[name] ?? name.replace(/_/g, ' ');
}

/**
 * Listens to the LiveKit data-channel for:
 * - `startup_progress` events emitted by the Python agent during `on_enter`
 * - `tool_start / tool_success / tool_error` events during the interview
 *
 * Renders a startup sequence section (hidden once complete) and a running tool log.
 * In compact mode shows only the most recent event as a single chip.
 */
export function ToolActivityPanel({ compact = false, className }: ToolActivityPanelProps) {
  const room = useRoomContext();
  const [startupSteps, setStartupSteps] = useState<StartupStep[]>([]);
  const [startupComplete, setStartupComplete] = useState(false);
  const [toolEvents, setToolEvents] = useState<ToolEvent[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!room) return;

    const handleData = (payload: Uint8Array) => {
      try {
        const msg = JSON.parse(new TextDecoder().decode(payload)) as Record<string, unknown>;
        const type = msg.type as string | undefined;

        // ── Startup progress events ──
        if (type === 'startup_progress') {
          const phase = msg.phase as StartupPhase;
          const status = msg.status as StartupStatus;
          const label = String(msg.label ?? '');
          const ts = Date.now();

          setStartupSteps((prev) => {
            const existing = prev.findIndex((s) => s.phase === phase);
            if (existing >= 0) {
              const updated = [...prev];
              updated[existing] = { phase, status, label, timestamp: ts };
              return updated;
            }
            return [...prev, { phase, status, label, timestamp: ts }];
          });

          // Mark startup as complete 1.5s after the "speaking" done event
          if (phase === 'speaking' && status === 'done') {
            setTimeout(() => setStartupComplete(true), 1500);
          }
          return;
        }

        // ── Tool lifecycle events ──
        if (type === 'tool_start') {
          const tool = String(msg.tool ?? 'unknown');
          setToolEvents((prev) => [
            ...prev,
            { id: `${Date.now()}-${tool}`, tool, status: 'in_progress', timestamp: Date.now() },
          ]);
        } else if (type === 'tool_success') {
          const tool = String(msg.tool ?? '');
          setToolEvents((prev) =>
            prev.map((e) =>
              e.tool === tool && e.status === 'in_progress' ? { ...e, status: 'success' } : e,
            ),
          );
        } else if (type === 'tool_error') {
          const tool = String(msg.tool ?? '');
          const reason = String(msg.reason ?? 'Unknown error');
          setToolEvents((prev) =>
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
    return () => { room.off(RoomEvent.DataReceived, handleData); };
  }, [room]);

  // Auto-scroll to bottom in full mode
  useEffect(() => {
    if (!compact) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [toolEvents, compact]);

  const hasStartup = startupSteps.length > 0;
  const hasTools = toolEvents.length > 0;
  const hasAnything = hasStartup || hasTools;

  if (!hasAnything) return null;

  // ── Compact chip: latest status only ─────────────────────────────────────
  if (compact) {
    // Priority: in-progress tool > loading startup > latest anything
    const activeToolEvent = [...toolEvents].reverse().find((e) => e.status === 'in_progress');
    const loadingStep = [...startupSteps].reverse().find((s) => s.status === 'loading');
    const latestToolEvent = toolEvents[toolEvents.length - 1];

    if (activeToolEvent) {
      return (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className={cn(
            'flex items-center gap-1.5 rounded-full border border-blue-400/30 bg-blue-500/10 px-2.5 py-1 text-xs font-medium text-blue-400',
            className,
          )}
        >
          <Loader2 className="h-3 w-3 animate-spin" />
          <span>{toolLabel(activeToolEvent.tool)}…</span>
        </motion.div>
      );
    }

    if (loadingStep && !startupComplete) {
      return (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className={cn(
            'flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-400',
            className,
          )}
        >
          <Loader2 className="h-3 w-3 animate-spin" />
          <span>{loadingStep.label}</span>
        </motion.div>
      );
    }

    if (latestToolEvent) {
      return (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className={cn(
            'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all',
            latestToolEvent.status === 'success' && 'border-emerald-400/30 bg-emerald-500/10 text-emerald-500',
            latestToolEvent.status === 'error' && 'border-red-400/30 bg-red-500/10 text-red-500',
            className,
          )}
        >
          {latestToolEvent.status === 'success' && <CheckCircle2 className="h-3 w-3" />}
          {latestToolEvent.status === 'error' && <AlertCircle className="h-3 w-3" />}
          <span>
            {latestToolEvent.status === 'success' && `${toolLabel(latestToolEvent.tool)} done`}
            {latestToolEvent.status === 'error' && `${toolLabel(latestToolEvent.tool)} failed`}
          </span>
        </motion.div>
      );
    }

    return null;
  }

  // ── Full view ─────────────────────────────────────────────────────────────
  return (
    <div className={cn('flex flex-col gap-3', className)}>

      {/* Startup sequence — shown until complete, then fades out */}
      <AnimatePresence>
        {hasStartup && !startupComplete && (
          <motion.div
            key="startup"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <p className="text-muted-foreground mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
              <Zap className="h-3 w-3" />
              Preparing Session
            </p>
            <div className="space-y-1.5">
              {startupSteps.map((step) => (
                <motion.div
                  key={step.phase}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2 }}
                  className={cn(
                    'flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
                    step.status === 'loading' && 'bg-indigo-500/10 text-indigo-400',
                    step.status === 'done' && step.phase !== 'speaking' && 'bg-muted/60 text-muted-foreground',
                    step.phase === 'speaking' && step.status === 'done' && 'bg-green-500/10 text-green-400',
                  )}
                >
                  {step.status === 'loading' ? (
                    <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                  ) : (
                    PHASE_ICON[step.phase]
                  )}
                  <span>{step.label}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tool activity log — shown whenever tools have been used */}
      <AnimatePresence>
        {hasTools && (
          <motion.div
            key="tools"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <p className="text-muted-foreground mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
              <Wrench className="h-3 w-3" />
              Tool Activity
            </p>
            <div className="scrollbar-thin max-h-40 overflow-y-auto space-y-1 pr-1">
              {toolEvents.map((e) => (
                <motion.div
                  key={e.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  className={cn(
                    'flex items-start gap-2 rounded-lg px-2 py-1.5 text-xs',
                    e.status === 'in_progress' && 'bg-blue-500/10 text-blue-400',
                    e.status === 'success' && 'bg-emerald-500/10 text-emerald-500',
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
                    {e.status === 'in_progress' && <span className="text-blue-400/70">…</span>}
                    {e.status === 'error' && e.reason && (
                      <p className="text-muted-foreground mt-0.5 break-words font-normal">{e.reason}</p>
                    )}
                  </div>
                </motion.div>
              ))}
              <div ref={bottomRef} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
