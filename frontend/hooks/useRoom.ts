import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Room, RoomEvent, TokenSource } from 'livekit-client';
import { AppConfig } from '@/app-config';
import { toastAlert } from '@/components/livekit/alert-toast';

export function useRoom(appConfig: AppConfig, options?: { existingToken?: string; existingUrl?: string; topic?: string }) {
  const aborted = useRef(false);
  const room = useMemo(() => new Room(), []);
  const [isSessionActive, setIsSessionActive] = useState(false);

  useEffect(() => {
    function onDisconnected() {
      setIsSessionActive(false);
    }

    function onMediaDevicesError(error: Error) {
      toastAlert({
        title: 'Encountered an error with your media devices',
        description: `${error.name}: ${error.message}`,
      });
    }

    room.on(RoomEvent.Disconnected, onDisconnected);
    room.on(RoomEvent.MediaDevicesError, onMediaDevicesError);

    return () => {
      room.off(RoomEvent.Disconnected, onDisconnected);
      room.off(RoomEvent.MediaDevicesError, onMediaDevicesError);
    };
  }, [room]);

  useEffect(() => {
    return () => {
      aborted.current = true;
      room.disconnect();
    };
  }, [room]);

  const tokenSource = useMemo(
    () =>
      TokenSource.custom(async () => {
        const url = new URL(
          process.env.NEXT_PUBLIC_CONN_DETAILS_ENDPOINT ?? '/api/connection-details',
          window.location.origin
        );

        try {
          const res = await fetch(url.toString(), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Sandbox-Id': appConfig.sandboxId ?? '',
            },
            body: JSON.stringify({
              topic: options?.topic,
              room_config: appConfig.agentName
                ? {
                    agents: [{ agent_name: appConfig.agentName }],
                  }
                : undefined,
            }),
          });
          if (!res.ok) {
            const errorText = await res.text().catch(() => res.statusText);

            if (
              res.status === 403 &&
              (errorText.includes('Subscription') || errorText.includes('subscription'))
            ) {
              throw new Error(
                'PAYMENT_REQUIRED: This feature requires a paid subscription. Please upgrade to continue.'
              );
            }

            throw new Error(`Failed to fetch connection details: ${res.status} ${errorText}`);
          }
          return await res.json();
        } catch (error) {
          console.error('Error fetching connection details:', error);
          throw error instanceof Error ? error : new Error('Error fetching connection details!');
        }
      }),
    [appConfig]
  );

  const startSession = useCallback(() => {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      toastAlert({
        title: 'Microphone access is not available',
        description:
          'Your browser requires a secure connection (HTTPS) to access the microphone. Please reload the page over HTTPS and try again.',
      });
      return;
    }

    setIsSessionActive(true);

    if (room.state === 'disconnected') {
      const { isPreConnectBufferEnabled } = appConfig;
      Promise.all([
        room.localParticipant.setMicrophoneEnabled(true, undefined, {
          preConnectBuffer: isPreConnectBufferEnabled,
        }),
        options?.existingToken && options?.existingUrl
          ? room.connect(options.existingUrl, options.existingToken)
          : tokenSource
              .fetch({ agentName: appConfig.agentName })
              .then((connectionDetails) =>
                room.connect(connectionDetails.serverUrl, connectionDetails.participantToken)
              ),
      ]).catch((error) => {
        if (aborted.current) {
          // Once the effect has cleaned up after itself, drop any errors
          //
          // These errors are likely caused by this effect rerunning rapidly,
          // resulting in a previous run `disconnect` running in parallel with
          // a current run `connect`
          return;
        }

        setIsSessionActive(false);

        if (error.message.includes('PAYMENT_REQUIRED:')) {
          toastAlert({
            title: 'Subscription Required',
            description: 'This feature requires a paid subscription. Please upgrade to continue.',
          });
        } else {
          toastAlert({
            title: 'There was an error connecting to the agent',
            description: `${error.name}: ${error.message}`,
          });
        }
      });
    }
  }, [room, appConfig, tokenSource]);

  const endSession = useCallback(() => {
    setIsSessionActive(false);
  }, []);

  return { room, isSessionActive, startSession, endSession };
}
