'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useRoomContext } from '@livekit/components-react';
import type { AppConfig } from '@/app-config';
import { DSASessionView } from '@/components/app/dsa-session-view';
import { useSession } from '@/components/app/session-provider';
import { SessionView } from '@/components/app/session-view';
import { WelcomeView } from '@/components/app/welcome-view';

const MotionWelcomeView = motion.create(WelcomeView);
const MotionSessionView = motion.create(SessionView);
const MotionDSASessionView = motion.create(DSASessionView);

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
  const { appConfig, isSessionActive, startSession } = useSession();
  const [selectedMode, setSelectedMode] = useState<AppConfig['interviewMode']>(
    appConfig.interviewMode ?? 'general'
  );
  const [selectedAgentConfigId, setSelectedAgentConfigId] = useState<string | undefined>(undefined);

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
    setSelectedAgentConfigId(agentConfigId);
    startSession(agentConfigId);
  };

  const activeConfig: AppConfig = { ...appConfig, interviewMode: selectedMode };
  const isDSAMode = selectedMode === 'dsa';

  return (
    <AnimatePresence mode="wait">
      {/* Welcome screen */}
      {!isSessionActive && (
        <MotionWelcomeView
          key="welcome"
          {...VIEW_MOTION_PROPS}
          startButtonText={appConfig.startButtonText}
          initialMode={selectedMode}
          initialAgentConfigId={selectedAgentConfigId}
          onStartCall={handleStartCall}
        />
      )}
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
