'use client';

import type { AppConfig } from '@/app-config';
import { PreConnectMessage } from '@/components/app/preconnect-message';
import { useSession } from '@/components/app/session-provider';
import {
  AgentControlBar,
  type ControlBarControls,
} from '@/components/livekit/agent-control-bar/agent-control-bar';
import { RoomControlPanel } from '@/components/interview/room-control-panel';
import { useChatMessages } from '@/hooks/useChatMessages';
import { useConnectionTimeout } from '@/hooks/useConnectionTimout';
import { useDebugMode } from '@/hooks/useDebug';
import { useRoomRole } from '@/hooks/useRoomRole';
import { cn } from '@/lib/utils';
import {
  BarVisualizer,
  useLocalParticipant,
  useRemoteParticipants,
  useVoiceAssistant,
} from '@livekit/components-react';
import { SlidersHorizontal } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useRef, useState } from 'react';

const IN_DEVELOPMENT = process.env.NODE_ENV !== 'production';

/** How long the "Agent has joined" toast is shown (ms). */
const JOINED_NOTICE_DURATION_MS = 4_000;

function agentStateLabel(state: string): string {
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

interface SessionViewProps {
  appConfig: AppConfig;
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
  const { isMicrophoneEnabled } = useLocalParticipant();
  const { role, isInterviewer } = useRoomRole();

  const agentJoined = remoteParticipants.some((p) => p.isAgent);
  const humanParticipants = remoteParticipants.filter((p) => !p.isAgent);
  const participantCount = 1 + humanParticipants.length;
  const showMultiParticipantLayout = participantCount > 2;
  const [showJoinedNotice, setShowJoinedNotice] = useState(false);
  const [showControlPanel, setShowControlPanel] = useState(false);
  const prevAgentJoined = useRef(false);

  useEffect(() => {
    if (agentJoined && !prevAgentJoined.current) {
      setShowJoinedNotice(true);
      prevAgentJoined.current = true;
      const timer = setTimeout(() => setShowJoinedNotice(false), JOINED_NOTICE_DURATION_MS);
      return () => clearTimeout(timer);
    }
    if (!agentJoined) {
      prevAgentJoined.current = false;
    }
  }, [agentJoined]);

  const controls: ControlBarControls = {
    leave: true,
    microphone: true,
    chat: appConfig.supportsChatInput,
    camera: false,
    screenShare: false,
  };

  return (
    <section
      className="bg-background relative z-10 flex h-full w-full flex-col overflow-hidden"
      {...props}
    >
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

      {/* Header */}
      <div className="border-border bg-card flex h-12 shrink-0 items-center justify-between border-b px-6">
        <div className="flex items-center gap-2">
          <div className="from-primary to-primary/60 flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br">
            <span className="text-xs font-bold text-white">V</span>
          </div>
          <span className="text-foreground text-sm font-semibold">VeriHire Interview</span>
          {/* Role badge */}
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-xs font-semibold',
              role === 'interviewer'
                ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
                : role === 'observer'
                  ? 'bg-muted text-muted-foreground'
                  : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
            )}
          >
            {role === 'interviewer' ? '🎙 Interviewer' : role === 'observer' ? '👁 Observer' : '👤 Candidate'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div
            className={cn(
              'h-2.5 w-2.5 rounded-full transition-colors',
              agentJoined
                ? 'bg-green-500'
                : isRoomJoinMode
                  ? 'bg-muted-foreground/40'
                  : 'animate-pulse bg-yellow-400'
            )}
          />
          <span className="text-muted-foreground text-xs">
            {agentJoined ? 'Agent connected' : isRoomJoinMode ? 'No agent joined' : 'Waiting for agent…'}
          </span>
          <span className="text-muted-foreground text-xs">• {participantCount} participant{participantCount !== 1 ? 's' : ''}</span>

          {/* Room control panel toggle — interviewers only */}
          {isInterviewer && (
            <button
              onClick={() => setShowControlPanel((v) => !v)}
              title="Room Controls"
              className={cn(
                'flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
                showControlPanel
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border text-muted-foreground hover:border-primary/40 hover:text-foreground',
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Controls
            </button>
          )}
        </div>
      </div>

      {humanParticipants.length > 0 && (
        <div className="border-border bg-card/40 border-b px-6 py-2">
          <p className="text-muted-foreground text-xs">
            In this room with you: {humanParticipants.map((p) => p.name || p.identity).join(', ')}
          </p>
        </div>
      )}

      {/* Main area: session content + optional control panel */}
      <div className="flex min-h-0 flex-1 gap-4 overflow-hidden p-4">
        {/* Session content */}
        <div className={cn('flex min-h-0 flex-1 flex-col gap-6', showMultiParticipantLayout ? 'overflow-y-auto' : 'grid grid-cols-1 gap-6 md:grid-cols-2 content-start')}>
          {showMultiParticipantLayout ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div className="border-border bg-card flex min-h-40 flex-col items-center justify-center gap-3 rounded-2xl border p-5">
                <div className="bg-muted flex h-16 w-16 items-center justify-center rounded-full text-3xl">👤</div>
                <p className="text-foreground text-sm font-semibold">You</p>
                <p className="text-muted-foreground text-xs">{isMicrophoneEnabled ? 'Mic on' : 'Mic off'}</p>
              </div>

              {humanParticipants.map((p) => (
                <div key={p.identity} className="border-border bg-card flex min-h-40 flex-col items-center justify-center gap-3 rounded-2xl border p-5">
                  <div className="bg-muted flex h-16 w-16 items-center justify-center rounded-full text-3xl">🧑</div>
                  <p className="text-foreground text-sm font-semibold truncate max-w-full">{p.name || p.identity}</p>
                  <p className="text-muted-foreground text-xs">Participant</p>
                </div>
              ))}

              <div className="border-border bg-card flex min-h-40 flex-col items-center justify-center gap-3 rounded-2xl border p-5">
                <div className="bg-muted flex h-16 w-16 items-center justify-center rounded-full text-3xl">🤖</div>
                <p className="text-foreground text-sm font-semibold">AI Interviewer</p>
                <p className="text-muted-foreground text-xs">
                  {agentJoined ? agentStateLabel(agentState) : isRoomJoinMode ? 'No agent in this room' : 'Waiting for agent…'}
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* User panel */}
              <div className="border-border bg-card flex flex-col items-center justify-center gap-5 rounded-2xl border p-8">
                <div className="relative">
                  <div className="bg-muted flex h-28 w-28 items-center justify-center rounded-full text-5xl shadow-inner">
                    👤
                  </div>
                  {/* Mic status badge */}
                  <div
                    className={cn(
                      'border-background absolute -right-1 -bottom-1 flex h-8 w-8 items-center justify-center rounded-full border-2 text-base shadow',
                      isMicrophoneEnabled ? 'bg-green-500' : 'bg-red-500'
                    )}
                  >
                    {isMicrophoneEnabled ? '🎙️' : '🔇'}
                  </div>
                </div>
                <div className="text-center">
                  <p className="text-foreground font-semibold">You</p>
                  <p className="text-muted-foreground text-xs">
                    {isMicrophoneEnabled ? 'Microphone on' : 'Microphone off'}
                  </p>
                </div>
              </div>

              {/* Agent panel */}
              <div
                className={cn(
                  'border-border bg-card flex flex-col items-center justify-center gap-5 rounded-2xl border p-8 transition-all duration-500',
                  agentState === 'speaking' && 'border-primary/40 shadow-primary/10 shadow-lg'
                )}
              >
                {agentJoined ? (
                  <>
                    <div className="relative flex items-center justify-center">
                      {/* Animated ring — intentionally larger than the h-28 w-28 avatar below */}
                      {agentState === 'speaking' && (
                        <span className="bg-primary/20 absolute h-36 w-36 animate-ping rounded-full" />
                      )}
                      <div
                        className={cn(
                          'from-primary to-primary/60 relative flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br shadow-lg transition-transform duration-300',
                          agentState === 'speaking' && 'scale-105'
                        )}
                      >
                        <BarVisualizer
                          barCount={5}
                          state={agentState}
                          options={{ minHeight: 6 }}
                          trackRef={agentAudioTrack}
                          className="flex h-14 items-center justify-center gap-1"
                        >
                          <span className="h-2 w-2 rounded-full bg-white/90 transition-all duration-200 data-[lk-highlighted=true]:h-7" />
                        </BarVisualizer>
                      </div>
                    </div>
                    <div className="text-center">
                      <p className="text-foreground font-semibold">AI Interviewer</p>
                      <p
                        className={cn(
                          'text-xs font-medium transition-colors',
                          agentState === 'speaking' ? 'text-primary' : 'text-muted-foreground'
                        )}
                      >
                        {agentStateLabel(agentState)}
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-5 opacity-40">
                    <div className="border-border flex h-28 w-28 items-center justify-center rounded-full border-2 border-dashed text-5xl">
                      🤖
                    </div>
                    <div className="text-center">
                      <p className="text-foreground font-semibold">AI Interviewer</p>
                      <p className="text-muted-foreground text-xs">
                        {isRoomJoinMode ? 'No agent in this room' : 'Joining session…'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Room Control Panel — interviewers only, slide-in */}
        <AnimatePresence>
          {isInterviewer && showControlPanel && (
            <motion.div
              key="control-panel"
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ duration: 0.25 }}
              className="hidden shrink-0 md:block"
            >
              <RoomControlPanel onClose={() => setShowControlPanel(false)} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Control bar */}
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
