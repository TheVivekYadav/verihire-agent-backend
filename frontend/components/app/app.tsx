'use client';

import type { AppConfig } from '@/app-config';
import { SessionProvider } from '@/components/app/session-provider';
import { ViewController } from '@/components/app/view-controller';
import { Toaster } from '@/components/livekit/toaster';
import { RoomAudioRenderer, StartAudio } from '@livekit/components-react';

interface AppProps {
  appConfig: AppConfig;
  options?: {
    existingToken?: string;
    existingUrl?: string;
    topic?: string;
    roomName?: string;
  };
}

export function App({ appConfig, options }: AppProps) {
  return (
    <SessionProvider appConfig={appConfig} options={options}>
      <main className="grid h-svh grid-cols-1 place-content-center">
        <ViewController />
      </main>
      {/* Fixed overlay so the browser audio-unlock prompt is always visible */}
      <div className="pointer-events-none fixed inset-0 z-[200] flex items-center justify-center">
        <StartAudio
          label="🔊 Click to Enable Audio"
          className="bg-primary hover:bg-primary/90 pointer-events-auto animate-pulse rounded-2xl px-8 py-4 font-bold text-white shadow-2xl hover:animate-none focus:outline-none"
        />
      </div>
      <RoomAudioRenderer />
      <Toaster />
    </SessionProvider>
  );
}
