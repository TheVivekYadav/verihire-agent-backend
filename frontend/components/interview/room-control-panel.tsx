'use client';

import type { ParticipantRole } from '@/hooks/useRoomRole';
import { cn } from '@/lib/utils';
import {
  useLocalParticipant,
  useRemoteParticipants,
  useRoomContext,
} from '@livekit/components-react';
import { Track } from 'livekit-client';
import {
  Crown,
  Mic,
  MicOff,
  ShieldCheck,
  User,
  UserMinus,
  UserRoundCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseRole(metadata?: string): ParticipantRole {
  if (!metadata) return 'candidate';
  try {
    const m = JSON.parse(metadata) as { role?: string };
    if (m.role === 'interviewer' || m.role === 'observer' || m.role === 'candidate') {
      return m.role as ParticipantRole;
    }
  } catch {
    // fall through
  }
  return 'candidate';
}

const ROLE_LABELS: Record<ParticipantRole, string> = {
  interviewer: 'Interviewer',
  candidate: 'Candidate',
  observer: 'Observer',
};

const ROLE_CLASSES: Record<ParticipantRole, string> = {
  interviewer:
    'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  candidate:
    'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  observer:
    'bg-muted text-muted-foreground',
};

// ─── Types ────────────────────────────────────────────────────────────────────

interface ActionState {
  [identity: string]: { muting?: boolean; removing?: boolean; promoting?: boolean };
}

// ─── ParticipantRow ───────────────────────────────────────────────────────────

interface ParticipantRowProps {
  identity: string;
  name: string;
  role: ParticipantRole;
  isSelf?: boolean;
  isAgent?: boolean;
  isMuted: boolean;
  actionState: ActionState[string];
  onMute: (identity: string, muted: boolean) => void;
  onRemove: (identity: string) => void;
  onPromote: (identity: string, role: ParticipantRole) => void;
}

function ParticipantRow({
  identity,
  name,
  role,
  isSelf,
  isAgent,
  isMuted,
  actionState = {},
  onMute,
  onRemove,
  onPromote,
}: ParticipantRowProps) {
  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const displayName = name || identity;

  return (
    <div className="border-border group flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:bg-accent/20">
      {/* Avatar */}
      <div
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base',
          isAgent
            ? 'from-primary to-primary/60 bg-gradient-to-br text-white'
            : 'bg-muted text-muted-foreground',
        )}
      >
        {isAgent ? '🤖' : isSelf ? '👤' : '🧑'}
      </div>

      {/* Name + role badge */}
      <div className="min-w-0 flex-1">
        <p className="text-foreground truncate text-sm font-semibold">
          {displayName}
          {isSelf && (
            <span className="text-muted-foreground ml-1 text-xs font-normal">(You)</span>
          )}
        </p>
        <span
          className={cn(
            'mt-0.5 inline-block rounded-full px-2 py-0.5 text-xs font-medium',
            isAgent ? 'bg-muted text-muted-foreground' : ROLE_CLASSES[role],
          )}
        >
          {isAgent ? 'AI Agent' : ROLE_LABELS[role]}
        </span>
      </div>

      {/* Controls — hidden for agents and self */}
      {!isSelf && !isAgent && (
        <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          {/* Mute / Unmute */}
          <button
            disabled={actionState.muting}
            onClick={() => onMute(identity, !isMuted)}
            title={isMuted ? 'Unmute' : 'Mute'}
            className={cn(
              'flex h-7 w-7 items-center justify-center rounded-lg transition-colors',
              isMuted
                ? 'bg-destructive/10 text-destructive hover:bg-destructive/20'
                : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground',
              actionState.muting && 'opacity-50',
            )}
          >
            {isMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          </button>

          {/* Promote / role menu */}
          <div className="relative">
            <button
              disabled={actionState.promoting}
              onClick={() => setShowRoleMenu((v) => !v)}
              title="Change role"
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-lg bg-muted text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
                actionState.promoting && 'opacity-50',
              )}
            >
              <Crown className="h-3.5 w-3.5" />
            </button>

            {showRoleMenu && (
              <div className="border-border bg-popover text-popover-foreground absolute right-0 top-9 z-50 min-w-[140px] rounded-xl border shadow-xl">
                {(['candidate', 'interviewer', 'observer'] as ParticipantRole[])
                  .filter((r) => r !== role)
                  .map((r) => (
                    <button
                      key={r}
                      onClick={() => {
                        setShowRoleMenu(false);
                        onPromote(identity, r);
                      }}
                      className="hover:bg-accent flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors first:rounded-t-xl last:rounded-b-xl"
                    >
                      {r === 'interviewer' ? (
                        <ShieldCheck className="h-3.5 w-3.5 text-blue-500" />
                      ) : r === 'observer' ? (
                        <UserRoundCheck className="h-3.5 w-3.5 text-muted-foreground" />
                      ) : (
                        <User className="h-3.5 w-3.5 text-amber-500" />
                      )}
                      Make {ROLE_LABELS[r]}
                    </button>
                  ))}
              </div>
            )}
          </div>

          {/* Remove / kick */}
          <button
            disabled={actionState.removing}
            onClick={() => onRemove(identity)}
            title="Remove from room"
            className={cn(
              'flex h-7 w-7 items-center justify-center rounded-lg bg-destructive/10 text-destructive transition-colors hover:bg-destructive/20',
              actionState.removing && 'opacity-50',
            )}
          >
            <UserMinus className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

interface RoomControlPanelProps {
  onClose: () => void;
}

export function RoomControlPanel({ onClose }: RoomControlPanelProps) {
  const room = useRoomContext();
  const roomName = room.name;
  const { localParticipant } = useLocalParticipant();
  const remoteParticipants = useRemoteParticipants();

  const [actionState, setActionState] = useState<ActionState>({});
  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // ── helper: show transient feedback ────────────────────────────────────────
  const showFeedback = (message: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 3000);
  };

  const setAction = (identity: string, action: keyof ActionState[string], value: boolean) => {
    setActionState((prev) => ({
      ...prev,
      [identity]: { ...prev[identity], [action]: value },
    }));
  };

  // ── Mute action ─────────────────────────────────────────────────────────────
  const handleMute = async (identity: string, muted: boolean) => {
    setAction(identity, 'muting', true);
    try {
      const res = await fetch('/api/livekit/room/mute-participant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomName, participantIdentity: identity, muted }),
      });
      if (!res.ok) throw new Error(await res.text());
      showFeedback(muted ? 'Participant muted' : 'Participant unmuted');
    } catch {
      showFeedback('Failed to update mic state', 'error');
    } finally {
      setAction(identity, 'muting', false);
    }
  };

  // ── Remove action ────────────────────────────────────────────────────────────
  const handleRemove = async (identity: string) => {
    if (!confirm(`Remove this participant from the room?`)) return;
    setAction(identity, 'removing', true);
    try {
      const res = await fetch('/api/livekit/room/remove-participant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomName, participantIdentity: identity }),
      });
      if (!res.ok) throw new Error(await res.text());
      showFeedback('Participant removed');
    } catch {
      showFeedback('Failed to remove participant', 'error');
    } finally {
      setAction(identity, 'removing', false);
    }
  };

  // ── Promote action ───────────────────────────────────────────────────────────
  const handlePromote = async (identity: string, role: ParticipantRole) => {
    setAction(identity, 'promoting', true);
    try {
      const res = await fetch('/api/livekit/room/update-participant-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomName, participantIdentity: identity, role }),
      });
      if (!res.ok) throw new Error(await res.text());
      showFeedback(`Role updated to ${ROLE_LABELS[role]}`);
    } catch {
      showFeedback('Failed to update role', 'error');
    } finally {
      setAction(identity, 'promoting', false);
    }
  };

  // ── Participant lists ────────────────────────────────────────────────────────
  const localRole = parseRole(localParticipant?.metadata);
  const localIsMuted = !localParticipant?.isMicrophoneEnabled;
  const agentParticipants = remoteParticipants.filter((p) => p.isAgent);
  const humanParticipants = remoteParticipants.filter((p) => !p.isAgent);

  const totalCount = 1 + humanParticipants.length + agentParticipants.length;

  return (
    <div className="border-border bg-card flex h-full w-72 shrink-0 flex-col rounded-2xl border shadow-xl">
      {/* Header */}
      <div className="border-border flex items-center justify-between border-b px-4 py-3">
        <div>
          <h3 className="text-foreground text-sm font-semibold">Room Controls</h3>
          <p className="text-muted-foreground text-xs">{totalCount} participant{totalCount !== 1 ? 's' : ''}</p>
        </div>
        <button
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground rounded-lg p-1 transition-colors"
          title="Close panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Feedback toast */}
      {feedback && (
        <div
          className={cn(
            'mx-3 mt-3 rounded-lg px-3 py-2 text-xs font-medium',
            feedback.type === 'success'
              ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
              : 'bg-destructive/10 text-destructive',
          )}
        >
          {feedback.message}
        </div>
      )}

      {/* Participant list */}
      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {/* Local (you) */}
        <ParticipantRow
          identity={localParticipant?.identity ?? ''}
          name={localParticipant?.name ?? localParticipant?.identity ?? 'You'}
          role={localRole}
          isSelf
          isMuted={localIsMuted}
          actionState={{}}
          onMute={() => {}}
          onRemove={() => {}}
          onPromote={() => {}}
        />

        {/* Human remote participants */}
        {humanParticipants.map((p) => {
          const role = parseRole(p.metadata);
          const micPub = p.getTrackPublication(Track.Source.Microphone);
          const isMuted = !micPub || micPub.isMuted;
          return (
            <ParticipantRow
              key={p.identity}
              identity={p.identity}
              name={p.name ?? p.identity}
              role={role}
              isMuted={isMuted}
              actionState={actionState[p.identity] ?? {}}
              onMute={handleMute}
              onRemove={handleRemove}
              onPromote={handlePromote}
            />
          );
        })}

        {/* Agent participants */}
        {agentParticipants.map((p) => {
          const agentRole = parseRole(p.metadata);
          return (
            <ParticipantRow
              key={p.identity}
              identity={p.identity}
              name={p.name ?? 'AI Interviewer'}
              role={agentRole}
              isAgent
              isMuted={false}
              actionState={{}}
              onMute={() => {}}
              onRemove={() => {}}
              onPromote={() => {}}
            />
          );
        })}

        {humanParticipants.length === 0 && agentParticipants.length === 0 && (
          <p className="text-muted-foreground py-6 text-center text-xs">
            No other participants yet
          </p>
        )}
      </div>

      {/* Footer — legend */}
      <div className="border-border border-t px-4 py-3">
        <p className="text-muted-foreground mb-2 text-xs font-medium uppercase tracking-wider">
          Role legend
        </p>
        <div className="space-y-1">
          {(['interviewer', 'candidate', 'observer'] as ParticipantRole[]).map((r) => (
            <div key={r} className="flex items-center gap-2">
              <span className={cn('inline-block rounded-full px-2 py-0.5 text-xs font-medium', ROLE_CLASSES[r])}>
                {ROLE_LABELS[r]}
              </span>
              <span className="text-muted-foreground text-xs">
                {r === 'interviewer'
                  ? 'Conducts interview, has controls'
                  : r === 'candidate'
                    ? 'Being interviewed'
                    : 'Silent observer'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
