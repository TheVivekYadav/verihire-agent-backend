'use client';

import type { AppConfig } from '@/app-config';
import { DSASessionView } from '@/components/app/dsa-session-view';
import { useSession } from '@/components/app/session-provider';
import { SessionView } from '@/components/app/session-view';
import { useRoomContext } from '@livekit/components-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

const MotionSessionView = motion.create(SessionView);
const MotionDSASessionView = motion.create(DSASessionView);
const DEFAULT_AGENT_CONFIG_ID = 'agent_interview_sys123';

const VIEW_MOTION_PROPS = {
  variants: {
    visible: {
      opacity: 1,
    },
    hidden: {
      opacity: 0,
    },
  },
  initial: 'hidden',
  animate: 'visible',
  exit: 'hidden',
  transition: {
    duration: 0.5,
    ease: 'linear' as const,
  },
};

export function ViewController() {
  const room = useRoomContext();
  const isSessionActiveRef = useRef(false);
  const hasAutoStartedRef = useRef(false);
  const { appConfig, isSessionActive, startSession } = useSession();
  const [selectedMode, setSelectedMode] = useState<AppConfig['interviewMode']>(
    appConfig.interviewMode ?? 'general'
  );
  // Use the agentConfigId from the URL params (forwarded via appConfig) when
  // available so that custom interview types get their configured agent.
  const [selectedAgentConfigId] = useState<string | undefined>(
    appConfig.initialAgentConfigId ?? DEFAULT_AGENT_CONFIG_ID
  );

  // animation handler holds a reference to stale isSessionActive value
  isSessionActiveRef.current = isSessionActive;

  // disconnect room after animation completes
  const handleAnimationComplete = () => {
    if (!isSessionActiveRef.current && room.state !== 'disconnected') {
      room.disconnect();
    }
  };

  const handleStartCall = (mode: AppConfig['interviewMode'], agentConfigId?: string) => {
    setSelectedMode(mode);
    startSession(agentConfigId, mode);
  };

  useEffect(() => {
    if (hasAutoStartedRef.current) return;
    hasAutoStartedRef.current = true;
    handleStartCall(selectedMode, selectedAgentConfigId);
  }, [selectedMode, selectedAgentConfigId]);

  const activeConfig: AppConfig = { ...appConfig, interviewMode: selectedMode };
  const isDSAMode = selectedMode === 'dsa';

  return (
    <AnimatePresence mode="wait">
      {/* DSA Session view */}
      {isSessionActive && isDSAMode && (
        <MotionDSASessionView
          key="dsa-session-view"
          {...VIEW_MOTION_PROPS}
          appConfig={activeConfig}
          onAnimationComplete={handleAnimationComplete}
        />
      )}
      {/* General Session view */}
      {isSessionActive && !isDSAMode && (
        <MotionSessionView
          key="session-view"
          {...VIEW_MOTION_PROPS}
          appConfig={activeConfig}
          onAnimationComplete={handleAnimationComplete}
        />
      )}
    </AnimatePresence>
  );
}
