'use client';

import type { AppConfig } from '@/app-config';
import { PreConnectMessage } from '@/components/app/preconnect-message';
import { useSession } from '@/components/app/session-provider';
import { ToolActivityPanel } from '@/components/app/tool-activity-panel';
import {
  AgentControlBar,
  type ControlBarControls,
} from '@/components/livekit/agent-control-bar/agent-control-bar';
import { useChatMessages } from '@/hooks/useChatMessages';
import { useConfidenceScore } from '@/hooks/useConfidenceScore';
import { useConnectionTimeout } from '@/hooks/useConnectionTimout';
import { useDebugMode } from '@/hooks/useDebug';
import { cn } from '@/lib/utils';
import {
  BarVisualizer,
  useLocalParticipant,
  useRemoteParticipants,
  useRoomContext,
  useVoiceAssistant,
  type AgentState,
} from '@livekit/components-react';
import { useUser } from '@clerk/nextjs';
import { AnimatePresence, motion } from 'motion/react';
import { RoomEvent } from 'livekit-client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MicOffIcon, MicIcon, UserXIcon, ShieldIcon, Users, CheckCircle2, MessageSquare, Subtitles, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';

const IN_DEVELOPMENT = process.env.NODE_ENV !== 'production';

/** How long the "Agent has joined" toast is shown (ms). */
const JOINED_NOTICE_DURATION_MS = 4_000;
/** How long to show the "Interview complete" overlay before redirecting (ms). */
const INTERVIEW_ENDED_REDIRECT_MS = 4_000;

function agentStateLabel(state: AgentState | undefined, isWaiting?: boolean): string {
  if (isWaiting) return 'Waiting for turn…';
  switch (state) {
    case 'speaking':
      return 'Speaking…';
    case 'listening':
      return 'Listening…';
    case 'thinking':
      return 'Thinking…';
    case 'connecting':
      return 'Connecting…';
    case 'initializing':
      return 'Initializing…';
    default:
      return 'Ready';
  }
}

function sessionModeLabel(agentCount: number, humanCount: number): string {
  if (agentCount >= 2) return 'Panel Interview';
  if (humanCount >= 2) return 'Panel Interview';
  if (humanCount === 1 && agentCount === 1) return '1-on-1 Interview';
  if (humanCount > 1) return 'Observed Interview';
  return '1-on-1 Interview';
}

/** Derive initials from a name string for the avatar fallback. */
function nameInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0]?.toUpperCase() ?? '?';
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Derive a display name for an agent tile. */
function agentDisplayName(name: string | undefined, index: number, totalAgents: number): string {
  if (name) return name;
  return totalAgents > 1 ? `AI Interviewer ${index + 1}` : 'AI Interviewer';
}

interface SessionViewProps {
  appConfig: AppConfig;
}

function agentStateColor(state: AgentState | undefined) {
  switch (state) {
    case 'speaking': return 'text-emerald-400';
    case 'thinking': return 'text-amber-400';
    case 'listening': return 'text-blue-400';
    default: return 'text-zinc-400';
  }
}

/** Participant tile shown in the multi-person grid layout */
function ParticipantTile({
  name,
  label,
  isMicOn,
  isSpeaking = false,
  isAgent = false,
  isWaiting = false,
  agentState,
  agentAudioTrack,
}: {
  name: string;
  label?: string;
  isMicOn?: boolean;
  isSpeaking?: boolean;
  isAgent?: boolean;
  isWaiting?: boolean;
  agentState?: AgentState;
  agentAudioTrack?: Parameters<typeof BarVisualizer>[0]['trackRef'];
  identity: string;
}) {
  const isSpeakingAgent = isAgent && agentState === 'speaking' && !isWaiting;
  const isSpeakingHuman = !isAgent && isSpeaking;
  const isActiveSpeaker = isSpeakingAgent || isSpeakingHuman;

  return (
    <div
      className={cn(
        'relative flex flex-col overflow-hidden rounded-3xl border transition-all duration-500',
        'min-h-[220px] w-full',
        isAgent && 'border-violet-500/20 bg-gradient-to-br from-[#1a0e2e] to-[#0d1117]',
        isAgent && isSpeakingAgent && 'border-violet-500/50 shadow-[0_0_40px_rgba(139,92,246,0.18)]',
        !isAgent && 'border-zinc-700/40 bg-gradient-to-br from-zinc-900 to-[#0d1117]',
        !isAgent && isSpeakingHuman && 'border-emerald-500/40 shadow-[0_0_30px_rgba(16,185,129,0.12)]',
        isWaiting && 'opacity-60',
      )}
    >
      {/* Ambient glow blob */}
      {isAgent && (
        <div className={cn(
          'pointer-events-none absolute -top-10 -right-10 h-40 w-40 rounded-full blur-3xl transition-all duration-1000',
          isSpeakingAgent ? 'bg-violet-600/25' : 'bg-violet-900/10',
        )} />
      )}
      {!isAgent && isSpeakingHuman && (
        <div className="pointer-events-none absolute -top-8 -left-8 h-32 w-32 rounded-full bg-emerald-600/12 blur-3xl" />
      )}

      <div className="relative flex flex-1 flex-col items-center justify-center gap-4 p-6">
        {/* Avatar / Visualizer */}
        <div className="relative flex items-center justify-center">
          {/* Outer pulse ring */}
          {isActiveSpeaker && (
            <span className={cn(
              'absolute rounded-full animate-ping opacity-25',
              isAgent ? 'h-32 w-32 bg-violet-500' : 'h-28 w-28 bg-emerald-500',
            )} />
          )}
          {/* Inner glow ring */}
          <div className={cn(
            'absolute rounded-full transition-all duration-500',
            isAgent
              ? cn('h-28 w-28', isSpeakingAgent ? 'ring-2 ring-violet-400/50' : 'ring-1 ring-violet-800/30')
              : cn('h-24 w-24', isSpeakingHuman ? 'ring-2 ring-emerald-400/50' : 'ring-1 ring-zinc-700/40'),
          )} />

          {isAgent ? (
            <div className={cn(
              'relative flex h-24 w-24 items-center justify-center rounded-full',
              'bg-gradient-to-br from-violet-600 to-blue-700 shadow-lg shadow-violet-900/40',
              isSpeakingAgent && 'scale-105 transition-transform duration-300',
            )}>
              <div className="absolute inset-0 rounded-full bg-white/5" />
              <BarVisualizer
                barCount={7}
                state={agentState}
                options={{ minHeight: 3 }}
                trackRef={agentAudioTrack!}
                className="flex h-12 items-end justify-center gap-1"
              >
                <span
                  className={cn(
                    'w-1.5 rounded-full transition-all duration-100',
                    isSpeakingAgent ? 'bg-white' : 'bg-white/50',
                    'data-[lk-highlighted=true]:bg-white',
                  )}
                  style={{ minHeight: 3 }}
                />
              </BarVisualizer>
            </div>
          ) : (
            <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-zinc-700 to-zinc-800 text-xl font-bold text-white shadow-inner">
              {nameInitials(name)}
              <div className={cn(
                'absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-zinc-900 shadow',
                isMicOn ? 'bg-emerald-500' : 'bg-red-500',
              )}>
                {isMicOn
                  ? <MicIcon className="h-3 w-3 text-white" />
                  : <MicOffIcon className="h-3 w-3 text-white" />}
              </div>
            </div>
          )}
        </div>

        <div className="text-center">
          <p className="truncate max-w-[160px] text-sm font-semibold text-white">{name}</p>
          {label && (
            <p className={cn('mt-0.5 text-xs font-medium', isAgent ? agentStateColor(agentState) : 'text-zinc-400')}>
              {isWaiting ? 'Waiting for turn…' : label}
            </p>
          )}
        </div>
      </div>

      {/* Bottom accent bar */}
      <div className={cn(
        'h-0.5 w-full transition-all duration-500',
        isSpeakingAgent && 'bg-gradient-to-r from-violet-500 to-blue-500',
        isSpeakingHuman && 'bg-gradient-to-r from-emerald-500 to-teal-400',
        !isActiveSpeaker && 'bg-transparent',
      )} />
    </div>
  );
}


export const SessionView = ({
  appConfig,
  ...props
}: React.ComponentProps<'section'> & SessionViewProps) => {
  const { isRoomJoinMode } = useSession();
  useConnectionTimeout(200_000, { enabled: !isRoomJoinMode });
  useDebugMode({ enabled: IN_DEVELOPMENT });

  const messages = useChatMessages();
  const { state: agentState, audioTrack: agentAudioTrack } = useVoiceAssistant();
  const remoteParticipants = useRemoteParticipants();
  const { localParticipant, isMicrophoneEnabled } = useLocalParticipant();
  const room = useRoomContext();
  const { user } = useUser();
  const router = useRouter();

  const isAdmin = user?.publicMetadata?.role === 'admin';

  // Separate agents from human participants
  const agentParticipants = remoteParticipants.filter((p) => p.isAgent);
  const humanParticipants = remoteParticipants.filter((p) => !p.isAgent);
  const agentJoined = agentParticipants.length > 0;
  const participantCount = 1 + humanParticipants.length + agentParticipants.length;
  const totalRemote = humanParticipants.length + agentParticipants.length;

  const [showJoinedNotice, setShowJoinedNotice] = useState(false);
  const prevAgentJoined = useRef(false);
  const [adminPanelOpen, setAdminPanelOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Secondary agents that are "waiting for floor"
  const [waitingAgentIdentities, setWaitingAgentIdentities] = useState<Set<string>>(new Set());

  // Interview-ended overlay
  const [interviewEnded, setInterviewEnded] = useState(false);

  // Panel-ready banner: show once all expected participants have joined (2+)
  const [showPanelReady, setShowPanelReady] = useState(false);
  const prevTotalRemote = useRef(0);

  // Live transcript panel toggle
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  // Closed Captions toggle
  const [ccEnabled, setCcEnabled] = useState(false);

  // Session timer — starts when the agent joins
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const sessionTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Hint banner: tell user how to end interview
  const [showEndHint, setShowEndHint] = useState(false);

  // Confidence score
  const confidence = useConfidenceScore();

  // Get current room name from the LiveKit Room context
  const roomName = room?.name ?? '';

  useEffect(() => {
    if (agentJoined && !prevAgentJoined.current) {
      setShowJoinedNotice(true);
      prevAgentJoined.current = true;
      const timer = setTimeout(() => setShowJoinedNotice(false), JOINED_NOTICE_DURATION_MS);
      // Start session timer
      setSessionSeconds(0);
      sessionTimerRef.current = setInterval(() => setSessionSeconds((s) => s + 1), 1000);
      // Show the end-hint after 5s (not 20s) so user always sees it early
      const hintTimer = setTimeout(() => setShowEndHint(true), 5_000);
      return () => { clearTimeout(timer); clearTimeout(hintTimer); };
    }
    if (!agentJoined) {
      prevAgentJoined.current = false;
      if (sessionTimerRef.current) { clearInterval(sessionTimerRef.current); sessionTimerRef.current = null; }
    }
  }, [agentJoined]);

  // Stop timer when interview ends
  useEffect(() => {
    if (interviewEnded && sessionTimerRef.current) {
      clearInterval(sessionTimerRef.current);
      sessionTimerRef.current = null;
    }
  }, [interviewEnded]);

  function formatTime(seconds: number) {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }


  // Panel-ready banner: trigger when a second remote participant joins
  useEffect(() => {
    if (totalRemote >= 2 && prevTotalRemote.current < 2) {
      setShowPanelReady(true);
      const timer = setTimeout(() => setShowPanelReady(false), 4_000);
      return () => clearTimeout(timer);
    }
    prevTotalRemote.current = totalRemote;
  }, [totalRemote]);

  // Auto-scroll transcript to latest message
  useEffect(() => {
    if (transcriptOpen) {
      transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, transcriptOpen]);

  // Data-channel listener for tool events and interview_ended
  useEffect(() => {
    if (!room) return;

    const handleData = (payload: Uint8Array) => {
      void (async () => {
      try {
        const msg = JSON.parse(new TextDecoder().decode(payload)) as Record<string, unknown>;
        const type = msg.type as string | undefined;

        if (type === 'interview_ended') {
          setInterviewEnded(true);
          // Gracefully disconnect from the room first so the backend receives
          // the participant_disconnected event and can flush any pending saves.
          try { await room.disconnect(); } catch { /* best effort */ }
          setTimeout(() => router.push('/history'), INTERVIEW_ENDED_REDIRECT_MS);
        }

        if (type === 'agent_ready' && msg.role === 'secondary') {
          const identity = String(msg.identity ?? '');
          if (identity) {
            setWaitingAgentIdentities((prev) => new Set([...prev, identity]));
          }
        }

        if (type === 'floor_taken') {
          const identity = String(msg.by ?? '');
          if (identity) {
            setWaitingAgentIdentities((prev) => {
              const next = new Set(prev);
              next.delete(identity);
              return next;
            });
          }
        }
      } catch {
        // Ignore non-JSON / unrelated messages
      }
      })();
    };

    room.on(RoomEvent.DataReceived, handleData);
    return () => {
      room.off(RoomEvent.DataReceived, handleData);
    };
  }, [room, router]);

  const controls: ControlBarControls = {
    leave: true,
    microphone: true,
    chat: appConfig.supportsChatInput,
    camera: false,
    screenShare: false,
  };

  /** Admin: mute a participant by calling the admin API */
  const handleMuteParticipant = useCallback(
    async (identity: string) => {
      // We need the participant's audio track SID
      const participant = humanParticipants.find((p) => p.identity === identity);
      if (!participant) return;
      const audioPublication = Array.from(participant.trackPublications.values()).find(
        (t) => t.kind === 'audio',
      );
      if (!audioPublication) return;

      try {
        const res = await fetch(`/api/admin/rooms/${encodeURIComponent(roomName)}/mute-participant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            participantIdentity: identity,
            trackSid: audioPublication.trackSid,
            muted: !audioPublication.isMuted,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          setActionError(err.error ?? 'Failed to mute participant');
        }
      } catch {
        setActionError('Network error while muting participant');
      }
    },
    [humanParticipants, roomName],
  );

  /** Admin: remove (kick) a participant */
  const handleKickParticipant = useCallback(
    async (identity: string) => {
      if (!confirm(`Remove participant "${identity}" from the room?`)) return;
      try {
        const res = await fetch(`/api/admin/rooms/${encodeURIComponent(roomName)}/remove-participant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ participantIdentity: identity }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          setActionError(err.error ?? 'Failed to remove participant');
        }
      } catch {
        setActionError('Network error while removing participant');
      }
    },
    [roomName],
  );

  const localName = localParticipant?.name || localParticipant?.identity || 'You';
  const modeLabel = sessionModeLabel(agentParticipants.length, humanParticipants.length);

  return (
    <section
      className="bg-background relative z-10 flex h-full w-full flex-col overflow-hidden"
      {...props}
    >
      {/* Interview-ended full-screen overlay */}
      <AnimatePresence>
        {interviewEnded && (
          <motion.div
            key="interview-ended"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-zinc-950/95 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.1, type: 'spring', stiffness: 200 }}
              className="flex h-20 w-20 items-center justify-center rounded-full bg-green-500/20 ring-2 ring-green-500/40"
            >
              <CheckCircle2 className="h-10 w-10 text-green-400" />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="text-center"
            >
              <h2 className="text-white text-2xl font-bold">Interview Complete!</h2>
              <p className="text-zinc-400 mt-2 text-sm">Your results have been saved.</p>
            </motion.div>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="flex items-center gap-2 text-zinc-500 text-xs"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Redirecting to your history…
            </motion.div>
            {/* Progress bar */}
            <motion.div
              className="absolute bottom-0 left-0 h-0.5 bg-green-500/60"
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: INTERVIEW_ENDED_REDIRECT_MS / 1000, ease: 'linear' }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Agent-joined toast */}
      <AnimatePresence>
        {showJoinedNotice && (
          <motion.div
            key="joined-notice"
            initial={{ opacity: 0, y: -48 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -48 }}
            transition={{ duration: 0.35 }}
            className="absolute top-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-green-500 px-6 py-2 text-sm font-semibold text-white shadow-xl"
          >
            🎙️ AI Interviewer has joined
          </motion.div>
        )}
      </AnimatePresence>

      {/* Panel-ready banner */}
      <AnimatePresence>
        {showPanelReady && (
          <motion.div
            key="panel-ready"
            initial={{ opacity: 0, y: -48 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -48 }}
            transition={{ duration: 0.35 }}
            className="absolute top-16 left-1/2 z-50 -translate-x-1/2 flex items-center gap-2 rounded-full bg-blue-600 px-6 py-2 text-sm font-semibold text-white shadow-xl"
          >
            <Users className="h-4 w-4" />
            Panel is ready — you may begin
          </motion.div>
        )}
      </AnimatePresence>

      {/* Action error toast */}
      <AnimatePresence>
        {actionError && (
          <motion.div
            key="action-error"
            initial={{ opacity: 0, y: -48 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -48 }}
            transition={{ duration: 0.35 }}
            className="absolute top-4 left-1/2 z-50 -translate-x-1/2 flex items-center gap-2 rounded-full bg-red-500 px-6 py-2 text-sm font-semibold text-white shadow-xl"
          >
            {actionError}
            <button onClick={() => setActionError(null)} className="ml-2 hover:opacity-75">✕</button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="border-border bg-card flex h-14 shrink-0 items-center justify-between border-b px-6">
        <div className="flex items-center gap-2.5">
          <div className="from-primary to-primary/60 flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br">
            <span className="text-sm font-bold text-white">V</span>
          </div>
          <div>
            <p className="text-foreground text-sm font-semibold leading-tight">VeriHire Interview</p>
            <p className="text-muted-foreground text-xs leading-tight">
              {modeLabel} · {participantCount} participant{participantCount !== 1 ? 's' : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Connection status */}
          <div className="flex items-center gap-1.5">
            <div
              className={cn(
                'h-2 w-2 rounded-full transition-colors',
                agentJoined
                  ? 'bg-green-500'
                  : isRoomJoinMode
                    ? 'bg-muted-foreground/40'
                    : 'animate-pulse bg-yellow-400',
              )}
            />
            <span className="text-muted-foreground text-xs">
              {agentJoined ? 'Agent connected' : isRoomJoinMode ? 'No agent' : 'Waiting for agent…'}
            </span>
          </div>

          {/* Session timer — always visible once agent connects */}
          {agentJoined && (
            <div className="flex items-center gap-1 rounded-lg bg-violet-500/15 border border-violet-500/20 px-2.5 py-1 text-xs font-mono font-semibold text-violet-300">
              ⏱ {formatTime(sessionSeconds)}
            </div>
          )}

          {/* Admin toggle */}
          {isAdmin && (
            <button
              onClick={() => setAdminPanelOpen((p) => !p)}
              className={cn(
                'flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors',
                adminPanelOpen
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
              )}
            >
              <ShieldIcon className="h-3.5 w-3.5" />
              Admin
            </button>
          )}

          {/* Confidence score pill — visible on all sizes */}
          {agentJoined && (
            <div className={cn('flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold bg-muted', confidence.color)}>
              {confidence.label} ({confidence.score})
            </div>
          )}

          {/* CC toggle */}
          <button
            onClick={() => setCcEnabled((p) => !p)}
            title="Toggle closed captions"
            className={cn(
              'flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors',
              ccEnabled
                ? 'bg-primary text-primary-foreground'
                : 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
            )}
          >
            <Subtitles className="h-3.5 w-3.5" />
            CC
          </button>

          {/* Transcript toggle — with question count badge */}
          <button
            onClick={() => setTranscriptOpen((p) => !p)}
            title="Toggle transcript"
            className={cn(
              'relative flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors',
              transcriptOpen
                ? 'bg-primary text-primary-foreground'
                : 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
            )}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Transcript
            {messages.length > 0 && (
              <span className="ml-0.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-violet-500 px-1 text-[10px] font-bold text-white">
                {messages.filter(m => m.from && 'isAgent' in m.from && (m.from as { isAgent?: boolean }).isAgent).length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ── Main content ────────────────────────────────────────────────── */}

      {/* End-interview hint banner (shown after 20s) */}
      <AnimatePresence>
        {showEndHint && agentJoined && !interviewEnded && (
          <motion.div
            key="end-hint"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3 }}
            className="shrink-0 bg-gradient-to-r from-violet-500/10 to-blue-500/10 border-b border-violet-500/20 px-6 py-2 flex items-center justify-between gap-4"
          >
            <p className="text-xs text-foreground/80">
              💡 <strong>When you’re done:</strong> say <span className="font-mono bg-foreground/10 px-1.5 py-0.5 rounded">&ldquo;end the interview&rdquo;</span> or <span className="font-mono bg-foreground/10 px-1.5 py-0.5 rounded">&ldquo;score me&rdquo;</span> — your results will be saved automatically.
            </p>
            <button onClick={() => setShowEndHint(false)} className="shrink-0 text-muted-foreground hover:text-foreground text-xs">dismiss ✕</button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-1 overflow-hidden">
        {/* Participant grid */}
        <div
          className={cn(
            'flex flex-1 flex-col gap-4 overflow-y-auto p-5',
            adminPanelOpen ? 'md:pr-3' : '',
          )}
        >
          {/* ── Panel mode (3+ participants): compact spotlight grid ── */}
          {participantCount >= 3 ? (
            <div className="flex flex-col gap-4 h-full">
              {/* Local candidate — full width at top */}
              <div className="group">
                <ParticipantTile
                  identity={localParticipant?.identity ?? 'you'}
                  name={localName}
                  label="Candidate"
                  isMicOn={isMicrophoneEnabled}
                />
              </div>
              {/* All remote participants row */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {humanParticipants.map((p) => {
                  const audioPublication = Array.from(p.trackPublications.values()).find((t) => t.kind === 'audio');
                  const isAdminObserver = p.identity.startsWith('admin-');
                  return (
                    <div key={p.identity} className="group relative">
                      <ParticipantTile
                        identity={p.identity}
                        name={p.name || p.identity}
                        label={isAdminObserver ? 'Admin Observer' : 'Interviewer'}
                        isMicOn={!audioPublication?.isMuted}
                      />
                      {isAdmin && (
                        <div className="absolute top-2 right-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                          <button onClick={() => handleMuteParticipant(p.identity)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-yellow-500/20 text-yellow-500 hover:bg-yellow-500/30"
                            title={audioPublication?.isMuted ? 'Unmute' : 'Mute'}>
                            {audioPublication?.isMuted ? <MicIcon className="h-3.5 w-3.5" /> : <MicOffIcon className="h-3.5 w-3.5" />}
                          </button>
                          <button onClick={() => handleKickParticipant(p.identity)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-500/20 text-red-500 hover:bg-red-500/30"
                            title="Remove participant">
                            <UserXIcon className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
                {agentParticipants.map((p, idx) => {
                  const isWaiting = waitingAgentIdentities.has(p.identity);
                  return (
                    <div key={p.identity} className="flex flex-col gap-1">
                      <ParticipantTile
                        identity={p.identity}
                        name={agentDisplayName(p.name, idx, agentParticipants.length)}
                        label={agentStateLabel(agentState, isWaiting)}
                        isAgent isWaiting={isWaiting}
                        agentState={isWaiting ? undefined : agentState}
                        agentAudioTrack={agentAudioTrack}
                        isSpeaking={agentState === 'speaking'}
                      />
                      <ToolActivityPanel compact />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* ── 1-on-1 mode: unified hero split-screen ── */
            <div className="grid h-full grid-cols-1 gap-4 sm:grid-cols-2">

              {/* LEFT: AI Interviewer (hero position) */}
              <div className="flex flex-col gap-3">
                {agentJoined ? (
                  agentParticipants.map((p, idx) => {
                    const isWaiting = waitingAgentIdentities.has(p.identity);
                    return (
                      <div key={p.identity} className="flex flex-1 flex-col gap-3">
                        <ParticipantTile
                          identity={p.identity}
                          name={agentDisplayName(p.name, idx, agentParticipants.length)}
                          label={agentStateLabel(agentState, isWaiting)}
                          isAgent isWaiting={isWaiting}
                          agentState={isWaiting ? undefined : agentState}
                          agentAudioTrack={agentAudioTrack}
                          isSpeaking={!isWaiting && agentState === 'speaking'}
                        />
                        <ToolActivityPanel compact />
                      </div>
                    );
                  })
                ) : (
                  /* Waiting / joining state */
                  <div className="relative flex flex-1 flex-col items-center justify-center gap-4 overflow-hidden rounded-3xl border border-violet-500/15 bg-gradient-to-br from-[#1a0e2e] to-[#0d1117] min-h-[220px]">
                    <div className="pointer-events-none absolute -top-10 -right-10 h-40 w-40 rounded-full bg-violet-900/10 blur-3xl" />
                    {/* Pulsing loading rings */}
                    <div className="relative flex items-center justify-center">
                      <span className="absolute h-28 w-28 animate-ping rounded-full bg-violet-600/10" />
                      <span className="absolute h-20 w-20 animate-pulse rounded-full bg-violet-600/15" />
                      <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-violet-700/60 to-blue-800/60 ring-1 ring-violet-500/30">
                        <Loader2 className="h-7 w-7 animate-spin text-violet-300" />
                      </div>
                    </div>
                    <div className="text-center">
                      <p className="text-sm font-semibold text-white">AI Interviewer</p>
                      <p className="mt-0.5 text-xs text-violet-400">
                        {isRoomJoinMode ? 'No agent in this room' : 'Joining session…'}
                      </p>
                    </div>
                    <div className="h-0.5 w-full bg-transparent" />
                  </div>
                )}
              </div>

              {/* RIGHT: Candidate */}
              <div className="flex flex-col gap-3">
                <ParticipantTile
                  identity={localParticipant?.identity ?? 'you'}
                  name={localName}
                  label="Candidate"
                  isMicOn={isMicrophoneEnabled}
                />
                {/* Remote human co-interviewers (rare but supported) */}
                {humanParticipants.map((p) => {
                  const audioPublication = Array.from(p.trackPublications.values()).find((t) => t.kind === 'audio');
                  const isAdminObserver = p.identity.startsWith('admin-');
                  return (
                    <div key={p.identity} className="group relative">
                      <ParticipantTile
                        identity={p.identity}
                        name={p.name || p.identity}
                        label={isAdminObserver ? 'Admin Observer' : 'Interviewer'}
                        isMicOn={!audioPublication?.isMuted}
                      />
                      {isAdmin && (
                        <div className="absolute top-2 right-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                          <button onClick={() => handleMuteParticipant(p.identity)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-yellow-500/20 text-yellow-500 hover:bg-yellow-500/30"
                            title={audioPublication?.isMuted ? 'Unmute' : 'Mute'}>
                            {audioPublication?.isMuted ? <MicIcon className="h-3.5 w-3.5" /> : <MicOffIcon className="h-3.5 w-3.5" />}
                          </button>
                          <button onClick={() => handleKickParticipant(p.identity)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-500/20 text-red-500 hover:bg-red-500/30"
                            title="Remove participant">
                            <UserXIcon className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

            </div>
          )}
        </div>

        {/* ── Admin Panel (right sidebar) ─────────────────────────────── */}

        <AnimatePresence>
          {adminPanelOpen && isAdmin && (
            <motion.aside
              key="admin-panel"
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 300, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="border-border bg-card hidden shrink-0 overflow-hidden border-l md:flex md:flex-col"
            >
              <div className="flex items-center gap-2 border-b border-border px-4 py-3">
                <ShieldIcon className="text-primary h-4 w-4" />
                <p className="text-foreground text-sm font-semibold">Admin Controls</p>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <p className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
                  Participants ({humanParticipants.length + 1})
                </p>

                {/* Local participant row */}
                <div className="flex items-center justify-between rounded-lg bg-secondary/50 px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="bg-primary/20 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-primary">
                      {nameInitials(localName)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-foreground truncate text-xs font-medium">{localName}</p>
                      <p className="text-muted-foreground text-xs">You (Admin)</p>
                    </div>
                  </div>
                  <div className={cn('h-2 w-2 rounded-full shrink-0', isMicrophoneEnabled ? 'bg-green-500' : 'bg-red-400')} />
                </div>

                {/* Remote participants rows */}
                {humanParticipants.map((p) => {
                  const audioPublication = Array.from(p.trackPublications.values()).find(
                    (t) => t.kind === 'audio',
                  );
                  const micOn = !audioPublication?.isMuted;
                  const isAdminObserver = p.identity.startsWith('admin-');
                  return (
                    <div key={p.identity} className="flex items-center justify-between rounded-lg bg-secondary/50 px-3 py-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="bg-muted flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-muted-foreground">
                          {nameInitials(p.name || p.identity)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-foreground truncate text-xs font-medium">{p.name || p.identity}</p>
                          <p className="text-muted-foreground text-xs">{isAdminObserver ? 'Admin Observer' : 'Interviewer'}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <div className={cn('h-2 w-2 rounded-full', micOn ? 'bg-green-500' : 'bg-red-400')} />
                        <button
                          onClick={() => handleMuteParticipant(p.identity)}
                          className="flex h-6 w-6 items-center justify-center rounded bg-yellow-500/20 text-yellow-500 hover:bg-yellow-500/30 transition-colors"
                          title={micOn ? 'Mute' : 'Unmute'}
                        >
                          {micOn ? (
                            <MicOffIcon className="h-3 w-3" />
                          ) : (
                            <MicIcon className="h-3 w-3" />
                          )}
                        </button>
                        <button
                          onClick={() => handleKickParticipant(p.identity)}
                          className="flex h-6 w-6 items-center justify-center rounded bg-red-500/20 text-red-500 hover:bg-red-500/30 transition-colors"
                          title="Remove"
                        >
                          <UserXIcon className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* AI agent rows */}
                {agentParticipants.map((p, idx) => {
                  const isWaiting = waitingAgentIdentities.has(p.identity);
                  return (
                    <div key={p.identity} className="flex items-center justify-between rounded-lg bg-secondary/50 px-3 py-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="from-primary to-primary/60 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xs text-white">
                          AI
                        </div>
                        <div className="min-w-0">
                          <p className="text-foreground truncate text-xs font-medium">
                            {agentDisplayName(p.name, idx, agentParticipants.length)}
                          </p>
                          <p className="text-muted-foreground text-xs">{agentStateLabel(agentState, isWaiting)}</p>
                        </div>
                      </div>
                      <div className={cn('h-2 w-2 rounded-full shrink-0', isWaiting ? 'bg-yellow-400' : agentState === 'speaking' ? 'bg-primary animate-pulse' : 'bg-green-500')} />
                    </div>
                  );
                })}

                {/* Tool activity for admins */}
                {agentJoined && (
                  <div className="mt-2 border-t border-border pt-3">
                    <ToolActivityPanel />
                  </div>
                )}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* ── Live Transcript Drawer ───────────────────────────────────────── */}
      <AnimatePresence>
        {transcriptOpen && (
          <motion.div
            key="transcript-drawer"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 220, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="border-border bg-card/95 backdrop-blur-sm shrink-0 overflow-hidden border-t"
          >
            <div className="flex h-full flex-col px-4 py-3">
              <p className="text-muted-foreground mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
                <MessageSquare className="h-3.5 w-3.5" />
                Live Transcript
                {messages.length > 0 && (
                  <span className="ml-auto rounded-full bg-primary/15 text-primary px-2 py-0.5 text-[10px] font-bold normal-case">
                    {messages.filter(m => m.from && 'isAgent' in m.from && (m.from as { isAgent?: boolean }).isAgent).length} Q
                  </span>
                )}
              </p>
              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {messages.length === 0 ? (
                  <p className="text-muted-foreground text-xs">Transcript will appear here once the interview begins…</p>
                ) : (
                  messages.map((msg) => {
                    const isAgent = msg.from && 'isAgent' in msg.from && (msg.from as { isAgent?: boolean }).isAgent;
                    return (
                      <div key={msg.id} className={cn('flex gap-2 text-sm', isAgent ? 'justify-start' : 'justify-end')}>
                        <div className={cn('max-w-[75%] rounded-xl px-3 py-1.5', isAgent ? 'bg-muted text-foreground' : 'bg-primary/15 text-foreground')}>
                          <span className="block text-xs font-semibold mb-0.5 text-muted-foreground">
                            {isAgent ? 'AI Interviewer' : 'You'}
                          </span>
                          {msg.message}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={transcriptEndRef} />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Closed Captions overlay ──────────────────────────────────────── */}
      <AnimatePresence>
        {ccEnabled && messages.length > 0 && (
          <motion.div
            key="captions"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-none absolute bottom-24 left-1/2 z-40 w-full max-w-2xl -translate-x-1/2 px-4"
          >
            <div className="rounded-xl bg-black/70 px-4 py-2 text-center text-sm font-medium text-white backdrop-blur-sm">
              {messages[messages.length - 1]?.message ?? ''}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Control bar ─────────────────────────────────────────────────── */}
      <div className="from-background via-background shrink-0 bg-gradient-to-t to-transparent p-4">
        <div className="mx-auto max-w-xl">
          {appConfig.isPreConnectBufferEnabled && (
            <PreConnectMessage messages={messages} className="pb-3" />
          )}
          <AgentControlBar controls={controls} />
        </div>
      </div>
    </section>
  );
};
