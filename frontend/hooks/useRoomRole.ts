import { useLocalParticipant } from '@livekit/components-react';
import { useMemo } from 'react';

export type ParticipantRole = 'candidate' | 'interviewer' | 'observer';

/**
 * Reads the current user's room role from their LiveKit participant metadata.
 * The metadata is set server-side when the access token is generated and takes
 * the form `{ "role": "candidate" | "interviewer" | "observer" }`.
 */
export function useRoomRole(): { role: ParticipantRole; isInterviewer: boolean } {
  const { localParticipant } = useLocalParticipant();

  const role = useMemo<ParticipantRole>(() => {
    if (!localParticipant?.metadata) return 'candidate';
    try {
      const meta = JSON.parse(localParticipant.metadata) as { role?: string };
      if (
        meta.role === 'interviewer' ||
        meta.role === 'observer' ||
        meta.role === 'candidate'
      ) {
        return meta.role as ParticipantRole;
      }
    } catch {
      // malformed metadata — treat as candidate
    }
    return 'candidate';
  }, [localParticipant?.metadata]);

  return { role, isInterviewer: role === 'interviewer' };
}
