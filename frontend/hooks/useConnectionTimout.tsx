import { toastAlert } from '@/components/livekit/alert-toast';
import { type AgentState, useRoomContext, useVoiceAssistant } from '@livekit/components-react';
import { useEffect } from 'react';

function isAgentAvailable(agentState: AgentState) {
  return agentState == 'listening' || agentState == 'thinking' || agentState == 'speaking';
}

export function useConnectionTimeout(timout = 20_000, options?: { enabled?: boolean }) {
  const room = useRoomContext();
  const { state: agentState } = useVoiceAssistant();
  const enabled = options?.enabled ?? true;

  useEffect(() => {
    if (!enabled) return;

    const timeout = setTimeout(() => {
      if (!isAgentAvailable(agentState)) {
        const reason =
          agentState === 'connecting'
            ? 'Agent did not join the room. '
            : 'Agent connected but did not complete initializing. ';

        toastAlert({
          title: 'Session ended',
          description: (
            <p className="w-full">
              {reason}
              <a
                target="_blank"
                rel="noopener noreferrer"
                href="https://docs.livekit.io/agents/start/voice-ai/"
                className="whitespace-nowrap underline"
              >
                See quickstart guide
              </a>
              .
            </p>
          ),
        });

        room.disconnect();
      }
    }, timout);

    return () => clearTimeout(timeout);
  }, [agentState, room, timout, enabled]);
}
