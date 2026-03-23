'use client';

import { APP_CONFIG_DEFAULTS, type AppConfig } from '@/app-config';
import { useRoom } from '@/hooks/useRoom';
import { RoomContext } from '@livekit/components-react';
import { createContext, useContext, useMemo } from 'react';

const SessionContext = createContext<{
  appConfig: AppConfig;
  isSessionActive: boolean;
  isRoomJoinMode: boolean;
  startSession: (agentConfigId?: string, topic?: string) => void;
  endSession: () => void;
}>({
  appConfig: APP_CONFIG_DEFAULTS,
  isSessionActive: false,
  isRoomJoinMode: false,
  startSession: () => { },
  endSession: () => { },
});

interface SessionProviderProps {
  appConfig: AppConfig;
  children: React.ReactNode;
  options?: {
    existingToken?: string;
    existingUrl?: string;
    topic?: string;
    roomName?: string;
  };
}

export const SessionProvider = ({ appConfig, children, options }: SessionProviderProps) => {
  const { room, isSessionActive, isRoomJoinMode, startSession, endSession } = useRoom(appConfig, options);
  const contextValue = useMemo(
    () => ({ appConfig, isSessionActive, isRoomJoinMode, startSession, endSession }),
    [appConfig, isSessionActive, isRoomJoinMode, startSession, endSession]
  );

  return (
    <RoomContext.Provider value={room}>
      <SessionContext.Provider value={contextValue}>{children}</SessionContext.Provider>
    </RoomContext.Provider>
  );
};

export function useSession() {
  return useContext(SessionContext);
}
