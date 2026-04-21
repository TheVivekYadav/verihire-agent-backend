'use client';

import {
  AlertCircle,
  Bot,
  Check,
  Copy,
  Link as LinkIcon,
  LogIn,
  Plus,
  RefreshCw,
  Rocket,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';

interface RoomInfo {
  name: string;
  numParticipants: number;
  creationTime: string;
  metadata?: string;
}

interface VoiceAgent {
  id: string;
  name: string;
  agentType: 'interview' | 'profile';
  isActive: boolean;
}

interface InterviewType {
  id: string;
  name: string;
  agentConfigId?: string;
}

interface InviteResult {
  token: string;
  serverUrl: string;
  roomName: string;
  expiresIn: string;
}

interface DispatchResult {
  dispatchId: string;
  roomName: string;
  agentName: string;
}

export default function RoomsPage() {
  const [rooms, setRooms] = useState<RoomInfo[]>([]);
  const [agents, setAgents] = useState<VoiceAgent[]>([]);
  const [interviewTypes, setInterviewTypes] = useState<InterviewType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Create room state
  const [createLoading, setCreateLoading] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomAgent, setNewRoomAgent] = useState('');
  const [newRoomCandidateUserId, setNewRoomCandidateUserId] = useState('');
  const [newRoomTopic, setNewRoomTopic] = useState('');
  const [newRoomInterviewTypeId, setNewRoomInterviewTypeId] = useState('');
  const [newRoomEmptyTimeout, setNewRoomEmptyTimeout] = useState(300);
  const [newRoomPublicJoin, setNewRoomPublicJoin] = useState(false);

  // Invite state
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteResult, setInviteResult] = useState<InviteResult | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedPublicUrl, setCopiedPublicUrl] = useState(false);
  const [participantIdentity, setParticipantIdentity] = useState('');
  const [participantName, setParticipantName] = useState('');
  const [selectedRoomInvite, setSelectedRoomInvite] = useState<string>('');

  // Dispatch state
  const [dispatchLoading, setDispatchLoading] = useState(false);
  const [dispatchResult, setDispatchResult] = useState<DispatchResult | null>(null);
  const [selectedRoomDispatch, setSelectedRoomDispatch] = useState<string>('');
  const [selectedAgentConfigId, setSelectedAgentConfigId] = useState<string>('');
  const [dispatchCandidateUserId, setDispatchCandidateUserId] = useState('');
  const [dispatchTopic, setDispatchTopic] = useState('');
  const [dispatchInterviewTypeId, setDispatchInterviewTypeId] = useState('');

  const isPublicJoinRoom = (roomName: string): boolean => {
    const room = rooms.find((r) => r.name === roomName);
    if (!room?.metadata) return false;
    try {
      const parsed = JSON.parse(room.metadata);
      return parsed?.publicJoin === true;
    } catch {
      return false;
    }
  };

  const getRoomMetadata = (roomName: string): Record<string, unknown> => {
    const room = rooms.find((r) => r.name === roomName);
    if (!room?.metadata) return {};
    try {
      const parsed = JSON.parse(room.metadata);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  };

  const metadataText = (metadata: Record<string, unknown>, key: string): string => {
    const value = metadata[key];
    return typeof value === 'string' ? value : '';
  };

  const selectRoomForDispatch = (roomName: string) => {
    setSelectedRoomDispatch(roomName);
    const metadata = getRoomMetadata(roomName);
    setDispatchCandidateUserId(
      metadataText(metadata, 'candidateUserId') || metadataText(metadata, 'userId')
    );
    setDispatchTopic(metadataText(metadata, 'topic'));
    setDispatchInterviewTypeId(metadataText(metadata, 'interviewTypeId'));
    const metadataAgentConfigId = metadataText(metadata, 'agentConfigId');
    if (metadataAgentConfigId) setSelectedAgentConfigId(metadataAgentConfigId);
  };

  const fetchRooms = () => {
    setLoading(true);
    setError(null);
    fetch('/api/admin/rooms')
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else setRooms(data.rooms ?? []);
      })
      .catch(() => setError('Failed to load rooms'))
      .finally(() => setLoading(false));
  };

  const fetchAgents = () => {
    fetch('/api/admin/agents')
      .then((r) => r.json())
      .then((data) => setAgents((data.agents ?? []).filter((a: VoiceAgent) => a.isActive)))
      .catch(() => { });
  };

  const fetchInterviewTypes = () => {
    fetch('/api/admin/interview-types')
      .then((r) => r.json())
      .then((data) => setInterviewTypes(data.interviewTypes ?? []))
      .catch(() => { });
  };

  const getAgentConfigForType = (interviewTypeId: string): string => {
    return interviewTypes.find((t) => t.id === interviewTypeId)?.agentConfigId ?? '';
  };

  const buildInterviewMetadata = (
    candidateUserId: string,
    topic: string,
    interviewTypeId: string,
    agentConfigId: string,
    extra: Record<string, unknown> = {}
  ) => ({
    ...extra,
    candidateUserId: candidateUserId.trim(),
    userId: candidateUserId.trim(),
    topic: topic.trim(),
    ...(interviewTypeId.trim() && { interviewTypeId: interviewTypeId.trim() }),
    ...(agentConfigId.trim() && { agentConfigId: agentConfigId.trim() }),
  });

  useEffect(() => {
    fetchRooms();
    fetchAgents();
    fetchInterviewTypes();
    const interval = setInterval(fetchRooms, 15000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const createRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newRoomName.trim();
    if (!name) {
      setError('Room name is required');
      return;
    }
    if (!newRoomCandidateUserId.trim() || !newRoomTopic.trim()) {
      setError('Candidate user ID and topic are required');
      return;
    }
    setCreateLoading(true);
    setError(null);
    try {
      const resolvedAgentConfigId = newRoomAgent.trim() || getAgentConfigForType(newRoomInterviewTypeId);
      const roomMetadata = buildInterviewMetadata(
        newRoomCandidateUserId,
        newRoomTopic,
        newRoomInterviewTypeId,
        resolvedAgentConfigId,
        { publicJoin: newRoomPublicJoin }
      );

      const r = await fetch('/api/admin/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          emptyTimeout: newRoomEmptyTimeout,
          metadata: JSON.stringify(roomMetadata),
        }),
      });
      const data = (await r.json()) as { room?: RoomInfo; error?: string };
      if (data.error) {
        setError(data.error);
      } else {
        setSuccess(`Room "${name}" created successfully!`);
        setNewRoomName('');
        setNewRoomAgent('');
        setNewRoomCandidateUserId('');
        setNewRoomTopic('');
        setNewRoomInterviewTypeId('');
        setNewRoomEmptyTimeout(300);
        setNewRoomPublicJoin(false);
        fetchRooms();
        // If an agent was selected, dispatch it into the new room
        if (resolvedAgentConfigId) {
          await fetch('/api/admin/rooms/dispatch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              roomName: name,
              agentName: 'verihire-voice-worker',
              metadata: JSON.stringify({
                dispatchedByAdmin: true,
                ...roomMetadata,
              }),
            }),
          });
        }
        setTimeout(() => setSuccess(null), 5000);
      }
    } catch {
      setError('Failed to create room');
    } finally {
      setCreateLoading(false);
    }
  };

  const generateInvite = async () => {
    const identity = participantIdentity.trim() || `guest-${Date.now()}`;
    if (!selectedRoomInvite) {
      setError('Select a room');
      return;
    }
    setInviteLoading(true);
    setInviteResult(null);
    setError(null);
    try {
      const r = await fetch(
        `/api/admin/rooms/${encodeURIComponent(selectedRoomInvite)}/invite-link`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            participantIdentity: identity,
            participantName: participantName.trim() || identity,
          }),
        }
      );
      const data = (await r.json()) as InviteResult & { error?: string };
      if (data.error) setError(data.error);
      else setInviteResult(data);
    } catch {
      setError('Failed to generate invite token');
    } finally {
      setInviteLoading(false);
    }
  };

  const dispatchAgent = async () => {
    const resolvedAgentConfigId = selectedAgentConfigId.trim() || getAgentConfigForType(dispatchInterviewTypeId);
    if (!selectedRoomDispatch || !resolvedAgentConfigId) {
      setError('Select a room and an agent to dispatch');
      return;
    }
    if (!dispatchCandidateUserId.trim() || !dispatchTopic.trim()) {
      setError('Candidate user ID and topic are required');
      return;
    }
    setDispatchLoading(true);
    setDispatchResult(null);
    setError(null);
    try {
      const selectedDisplayName = agents.find((a) => a.id === resolvedAgentConfigId)?.name || resolvedAgentConfigId;
      const r = await fetch('/api/admin/rooms/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomName: selectedRoomDispatch,
          agentName: 'verihire-voice-worker',
          metadata: JSON.stringify(buildInterviewMetadata(
            dispatchCandidateUserId,
            dispatchTopic,
            dispatchInterviewTypeId,
            resolvedAgentConfigId,
            { dispatchedByAdmin: true }
          )),
        }),
      });
      const data = (await r.json()) as DispatchResult & { error?: string };
      if (data.error) {
        setError(data.error);
      } else {
        setDispatchResult(data);
        setSuccess(`Agent "${selectedDisplayName}" dispatched to room "${selectedRoomDispatch}"!`);
        setTimeout(() => setSuccess(null), 5000);
      }
    } catch {
      setError('Failed to dispatch agent');
    } finally {
      setDispatchLoading(false);
    }
  };

  const destroyRoom = async (roomName: string) => {
    const ok = confirm(`Destroy room "${roomName}"? This will disconnect everyone immediately.`);
    if (!ok) return;

    setError(null);
    try {
      const r = await fetch(`/api/admin/rooms/${encodeURIComponent(roomName)}`, {
        method: 'DELETE',
      });
      const data = (await r.json()) as { error?: string };

      if (!r.ok || data.error) {
        setError(data.error || 'Failed to destroy room');
        return;
      }

      setSuccess(`Room "${roomName}" destroyed. All participants were disconnected.`);

      if (selectedRoomInvite === roomName) setSelectedRoomInvite('');
      if (selectedRoomDispatch === roomName) setSelectedRoomDispatch('');
      if (inviteResult?.roomName === roomName) setInviteResult(null);
      if (dispatchResult?.roomName === roomName) setDispatchResult(null);

      fetchRooms();
      setTimeout(() => setSuccess(null), 5000);
    } catch {
      setError('Failed to destroy room');
    }
  };

  const joinAsAdmin = async (roomName: string) => {
    try {
      const r = await fetch(`/api/admin/rooms/${encodeURIComponent(roomName)}/join`, {
        method: 'POST',
      });
      const data = (await r.json()) as { token?: string; serverUrl?: string; error?: string };
      if (!r.ok || data.error) {
        setError(data.error || 'Failed to generate admin join token');
        return;
      }
      // Open the room in a new tab using embedded token params
      const url = new URL('/interview', window.location.origin);
      url.searchParams.set('lk_server', data.serverUrl ?? '');
      url.searchParams.set('lk_token', data.token ?? '');
      window.open(url.toString(), '_blank');
    } catch {
      setError('Failed to join room');
    }
  };

  const copyToken = async () => {
    if (!inviteResult) return;
    await navigator.clipboard.writeText(inviteResult.token);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2000);
  };

  const copyRoomUrl = async () => {
    if (!inviteResult) return;
    // Build a shareable URL pointing to the interview page with the token embedded
    const url = new URL('/interview', window.location.origin);
    url.searchParams.set('lk_server', inviteResult.serverUrl);
    url.searchParams.set('lk_token', inviteResult.token);
    await navigator.clipboard.writeText(url.toString());
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const copyPublicRoomUrl = async () => {
    const room = selectedRoomInvite || selectedRoomDispatch;
    if (!room) {
      setError('Select a room first');
      return;
    }
    if (!isPublicJoinRoom(room)) {
      setError('Public join is disabled for this room');
      return;
    }
    const url = new URL('/interview', window.location.origin);
    url.searchParams.set('room', room);
    await navigator.clipboard.writeText(url.toString());
    setCopiedPublicUrl(true);
    setTimeout(() => setCopiedPublicUrl(false), 2000);
  };

  const copyPublicRoomUrlForRoom = async (roomName: string) => {
    if (!isPublicJoinRoom(roomName)) {
      setError('Public join is disabled for this room');
      return;
    }
    const url = new URL('/interview', window.location.origin);
    url.searchParams.set('room', roomName);
    await navigator.clipboard.writeText(url.toString());
    setSelectedRoomInvite(roomName);
    selectRoomForDispatch(roomName);
    setCopiedPublicUrl(true);
    setSuccess(`Public join URL copied for room "${roomName}"`);
    setTimeout(() => {
      setCopiedPublicUrl(false);
      setSuccess(null);
    }, 2000);
  };

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-foreground text-3xl font-bold">Rooms</h1>
          <p className="text-muted-foreground mt-1">
            Create and manage interview rooms. Assign agents, generate invite links, and monitor
            live sessions.
          </p>
        </div>
        <button
          onClick={() => {
            fetchRooms();
            fetchAgents();
            fetchInterviewTypes();
          }}
          disabled={loading}
          className="border-border bg-card text-foreground hover:bg-accent flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-6 flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button onClick={() => setError(null)} className="ml-auto shrink-0 text-red-500" aria-label="Dismiss error">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {success && (
        <div className="mb-6 flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 dark:border-green-800 dark:bg-green-950 dark:text-green-400">
          <Check className="h-4 w-4 shrink-0" />
          <span className="flex-1">{success}</span>
          <button onClick={() => setSuccess(null)} className="ml-auto shrink-0 text-green-500" aria-label="Dismiss success message">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* ── Create Room Panel ─────────────────────────────────── */}
      <div className="border-border bg-card mb-6 rounded-xl border p-6">
        <h2 className="text-foreground mb-4 flex items-center gap-2 text-lg font-semibold">
          <Plus className="text-primary h-5 w-5" />
          Create Room
        </h2>
        <p className="text-muted-foreground mb-4 text-sm">
          Create a new LiveKit room. Optionally assign a voice agent that will join automatically.
          Share an invite link so users can join directly.
        </p>
        <form onSubmit={createRoom} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-muted-foreground mb-1 block text-xs font-medium">
                Room Name *
              </label>
              <input
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                placeholder="e.g. interview-room-01"
                required
                className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary/50 w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-muted-foreground mb-1 block text-xs font-medium">
                Candidate User ID *
              </label>
              <input
                value={newRoomCandidateUserId}
                onChange={(e) => setNewRoomCandidateUserId(e.target.value)}
                placeholder="e.g. user_2abc123 or HR2"
                required
                className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary/50 w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-muted-foreground mb-1 block text-xs font-medium">
                Interview Type
              </label>
              <select
                value={newRoomInterviewTypeId}
                onChange={(e) => {
                  const value = e.target.value;
                  const selectedType = interviewTypes.find((t) => t.id === value);
                  setNewRoomInterviewTypeId(value);
                  if (selectedType) {
                    setNewRoomTopic(selectedType.name);
                    if (selectedType.agentConfigId) setNewRoomAgent(selectedType.agentConfigId);
                  }
                }}
                className="border-border bg-background text-foreground focus:ring-primary/50 w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
              >
                <option value="">No interview type</option>
                {interviewTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-muted-foreground mb-1 block text-xs font-medium">
                Topic *
              </label>
              <input
                value={newRoomTopic}
                onChange={(e) => setNewRoomTopic(e.target.value)}
                placeholder="e.g. HR, JavaScript, System Design"
                required
                className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary/50 w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-muted-foreground mb-1 block text-xs font-medium">
                Assign Agent (optional)
              </label>
              <div className="flex gap-2">
                <select
                  value={newRoomAgent}
                  onChange={(e) => setNewRoomAgent(e.target.value)}
                  className="border-border bg-background text-foreground focus:ring-primary/50 flex-1 rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
                >
                  <option value="">No custom agent</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.agentType})
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-muted-foreground mt-1 text-xs">
                Selected agent configuration will determine the assistant's instructions and voice.
              </p>
            </div>
          </div>
          <div className="sm:max-w-xs">
            <label className="text-muted-foreground mb-1 block text-xs font-medium">
              Empty Timeout (seconds)
            </label>
            <input
              type="number"
              min={60}
              max={3600}
              value={newRoomEmptyTimeout}
              onChange={(e) => setNewRoomEmptyTimeout(Number(e.target.value))}
              className="border-border bg-background text-foreground focus:ring-primary/50 w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
            />
            <p className="text-muted-foreground mt-1 text-xs">
              Room is automatically closed this many seconds after the last participant leaves.
            </p>
          </div>
          <div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={newRoomPublicJoin}
                onChange={(e) => setNewRoomPublicJoin(e.target.checked)}
              />
              <span className="text-foreground">Enable public join link for this room</span>
            </label>
            <p className="text-muted-foreground mt-1 text-xs">
              When enabled, anyone with <span className="font-mono">/interview?room=&lt;roomName&gt;</span>{' '}
              can join.
            </p>
          </div>
          <button
            type="submit"
            disabled={
              !newRoomName.trim()
              || !newRoomCandidateUserId.trim()
              || !newRoomTopic.trim()
              || createLoading
            }
            className="bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {createLoading ? 'Creating…' : 'Create Room'}
          </button>
        </form>
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        {/* ── Invite Link Panel ─────────────────────────────── */}
        <div className="border-border bg-card rounded-xl border p-6">
          <h2 className="text-foreground mb-4 flex items-center gap-2 text-lg font-semibold">
            <LinkIcon className="text-primary h-5 w-5" />
            Generate Room Invite Link
          </h2>
          <p className="text-muted-foreground mb-4 text-sm">
            Create a token so a friend, observer, or evaluator can join an existing room. Share the
            token or the ready-to-use room URL.
          </p>

          <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-950">
            <p className="mb-2 text-xs font-medium text-blue-700 dark:text-blue-300">
              One-click public join link (auto token per visitor)
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={copyPublicRoomUrl}
                disabled={(() => {
                  const room = selectedRoomInvite || selectedRoomDispatch;
                  return !room || !isPublicJoinRoom(room);
                })()}
                className="border-border bg-background text-foreground hover:bg-accent flex shrink-0 items-center gap-1 rounded border px-2 py-1.5 text-xs transition-colors disabled:opacity-50"
              >
                {copiedPublicUrl ? (
                  <Check className="h-3 w-3 text-emerald-500" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedPublicUrl ? 'Copied' : 'Copy Public URL'}
              </button>
              <span className="text-muted-foreground text-xs">
                Uses <span className="font-mono">/interview?room=&lt;roomName&gt;</span>
              </span>
            </div>
            <p className="text-muted-foreground mt-2 text-xs">
              Choose a room with public join enabled to copy this link.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-muted-foreground mb-1 block text-xs font-medium">Room *</label>
              <select
                value={selectedRoomInvite}
                onChange={(e) => setSelectedRoomInvite(e.target.value)}
                className="border-border bg-background text-foreground focus:ring-primary/50 w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
              >
                <option value="">Choose a room…</option>
                {rooms.map((r) => (
                  <option key={r.name} value={r.name}>
                    {r.name} ({r.numParticipants} participants)
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-muted-foreground mb-1 block text-xs font-medium">
                  Participant Identity (optional)
                </label>
                <input
                  value={participantIdentity}
                  onChange={(e) => setParticipantIdentity(e.target.value)}
                  placeholder="e.g. evaluator-01"
                  className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary/50 w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-muted-foreground mb-1 block text-xs font-medium">
                  Display Name
                </label>
                <input
                  value={participantName}
                  onChange={(e) => setParticipantName(e.target.value)}
                  placeholder="e.g. HR Evaluator"
                  className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary/50 w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
                />
              </div>
            </div>
            <button
              onClick={generateInvite}
              disabled={!selectedRoomInvite || inviteLoading}
              className="bg-primary text-primary-foreground hover:bg-primary/90 w-full rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50"
            >
              {inviteLoading ? 'Generating…' : 'Generate Invite Token'}
            </button>
          </div>

          {inviteResult && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950">
              <p className="mb-3 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                ✓ Token ready — Room:{' '}
                <span className="font-mono text-xs">{inviteResult.roomName}</span>
              </p>

              {/* Raw JWT token */}
              <div className="mb-2">
                <p className="text-muted-foreground mb-1 text-xs font-medium">JWT Token</p>
                <div className="flex items-center gap-2">
                  <code className="bg-background text-foreground border-border flex-1 truncate rounded border px-2 py-1.5 font-mono text-xs">
                    {inviteResult.token}
                  </code>
                  <button
                    onClick={copyToken}
                    className="border-border bg-background text-foreground hover:bg-accent flex shrink-0 items-center gap-1 rounded border px-2 py-1.5 text-xs transition-colors"
                  >
                    {copiedToken ? (
                      <Check className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copiedToken ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              {/* Shareable room URL */}
              <div>
                <p className="text-muted-foreground mb-1 text-xs font-medium">Shareable Room URL</p>
                <div className="flex items-center gap-2">
                  <code className="bg-background text-foreground border-border flex-1 truncate rounded border px-2 py-1.5 font-mono text-xs">
                    {typeof window !== 'undefined'
                      ? `${window.location.origin}/interview?lk_server=${encodeURIComponent(inviteResult.serverUrl)}&lk_token=…`
                      : '/interview?lk_server=…&lk_token=…'}
                  </code>
                  <button
                    onClick={copyRoomUrl}
                    className="border-border bg-background text-foreground hover:bg-accent flex shrink-0 items-center gap-1 rounded border px-2 py-1.5 text-xs transition-colors"
                  >
                    {copiedUrl ? (
                      <Check className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copiedUrl ? 'Copied' : 'Copy URL'}
                  </button>
                </div>
                <p className="text-muted-foreground mt-1 text-xs">
                  Send this URL to the invitee — they can join directly in their browser.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ── Dispatch Agent Panel ───────────────────────────── */}
        <div className="border-border bg-card rounded-xl border p-6">
          <h2 className="text-foreground mb-4 flex items-center gap-2 text-lg font-semibold">
            <Rocket className="h-5 w-5 text-violet-500" />
            Dispatch Agent to Room
          </h2>
          <p className="text-muted-foreground mb-4 text-sm">
            Add an agent worker to an already-running room. You can dispatch multiple agents to the
            same room (e.g. an interviewer + an evaluator).
          </p>

          <div className="space-y-3">
            <div>
              <label className="text-muted-foreground mb-1 block text-xs font-medium">Room *</label>
              <select
                value={selectedRoomDispatch}
                onChange={(e) => selectRoomForDispatch(e.target.value)}
                className="border-border bg-background text-foreground focus:ring-primary/50 w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
              >
                <option value="">Choose a room…</option>
                {rooms.map((r) => (
                  <option key={r.name} value={r.name}>
                    {r.name} ({r.numParticipants} participants)
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-muted-foreground mb-1 block text-xs font-medium">
                  Candidate User ID *
                </label>
                <input
                  value={dispatchCandidateUserId}
                  onChange={(e) => setDispatchCandidateUserId(e.target.value)}
                  placeholder="e.g. user_2abc123 or HR2"
                  className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary/50 w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-muted-foreground mb-1 block text-xs font-medium">
                  Topic *
                </label>
                <input
                  value={dispatchTopic}
                  onChange={(e) => setDispatchTopic(e.target.value)}
                  placeholder="e.g. HR"
                  className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary/50 w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="text-muted-foreground mb-1 block text-xs font-medium">
                Interview Type
              </label>
              <select
                value={dispatchInterviewTypeId}
                onChange={(e) => {
                  const value = e.target.value;
                  const selectedType = interviewTypes.find((t) => t.id === value);
                  setDispatchInterviewTypeId(value);
                  if (selectedType) {
                    setDispatchTopic(selectedType.name);
                    if (selectedType.agentConfigId) setSelectedAgentConfigId(selectedType.agentConfigId);
                  }
                }}
                className="border-border bg-background text-foreground focus:ring-primary/50 w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
              >
                <option value="">No interview type</option>
                {interviewTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-muted-foreground mb-1 block text-xs font-medium">
                Agent (LiveKit worker name) *
              </label>
              <div className="flex gap-2">
                <select
                  value={selectedAgentConfigId}
                  onChange={(e) => setSelectedAgentConfigId(e.target.value)}
                  className="border-border bg-background text-foreground focus:ring-primary/50 flex-1 rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
                >
                  <option value="">Choose an agent config…</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.agentType})
                    </option>
                  ))}
                  {agents.length === 0 && (
                    <option disabled value="">
                      No active agents — create one first
                    </option>
                  )}
                </select>
              </div>
              <p className="text-muted-foreground mt-1 text-xs">
                The selected configuration is sent to the backend worker.
              </p>
            </div>
            <button
              onClick={dispatchAgent}
              disabled={
                !selectedRoomDispatch
                || !(selectedAgentConfigId.trim() || getAgentConfigForType(dispatchInterviewTypeId))
                || !dispatchCandidateUserId.trim()
                || !dispatchTopic.trim()
                || dispatchLoading
              }
              className="w-full rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-violet-700 disabled:opacity-50"
            >
              {dispatchLoading ? 'Dispatching…' : 'Dispatch Agent'}
            </button>
          </div>

          {dispatchResult && (
            <div className="mt-4 rounded-lg border border-violet-200 bg-violet-50 p-4 dark:border-violet-800 dark:bg-violet-950">
              <p className="text-sm font-medium text-violet-700 dark:text-violet-300">
                ✓ Agent dispatched successfully
              </p>
              <div className="text-muted-foreground mt-2 space-y-0.5 text-xs font-mono">
                <p>Dispatch ID: {dispatchResult.dispatchId}</p>
                <p>Room: {dispatchResult.roomName}</p>
                <p>Agent: {dispatchResult.agentName}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Rooms list ───────────────────────────────────────── */}
      {loading && rooms.length === 0 ? (
        <div className="text-muted-foreground flex items-center justify-center py-20">
          <RefreshCw className="mr-2 h-5 w-5 animate-spin" />
          Loading rooms…
        </div>
      ) : rooms.length === 0 ? (
        <div className="border-border bg-card rounded-xl border p-12 text-center">
          <Video className="text-muted-foreground/40 mx-auto mb-3 h-10 w-10" />
          <p className="text-muted-foreground text-sm">No active rooms at the moment.</p>
          <p className="text-muted-foreground mt-1 text-xs">
            Rooms appear here when users start interview or profile sessions.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => (
            <div key={room.name} className="border-border bg-card rounded-xl border p-5">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-foreground truncate font-semibold" title={room.name}>
                    {room.name}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    Created {new Date(room.creationTime).toLocaleString()}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  Live
                </span>
              </div>
              <div className="text-muted-foreground flex items-center gap-2 text-sm">
                <Users className="h-4 w-4" />
                {room.numParticipants} participant{room.numParticipants !== 1 ? 's' : ''}
              </div>
              {isPublicJoinRoom(room.name) && (
                <p className="mt-2 inline-block rounded bg-blue-500/15 px-2 py-0.5 text-xs font-medium text-blue-300">
                  Public join enabled
                </p>
              )}
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => {
                    setSelectedRoomInvite(room.name);
                    selectRoomForDispatch(room.name);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="border-border text-muted-foreground hover:bg-accent flex-1 rounded-lg border py-1.5 text-xs font-medium transition-colors"
                >
                  <LinkIcon className="mr-1 inline h-3 w-3" />
                  Invite
                </button>
                <button
                  onClick={() => {
                    selectRoomForDispatch(room.name);
                    setSelectedRoomInvite(room.name);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="border-border text-muted-foreground hover:bg-accent flex-1 rounded-lg border py-1.5 text-xs font-medium transition-colors"
                >
                  <Bot className="mr-1 inline h-3 w-3" />
                  Dispatch
                </button>
                {isPublicJoinRoom(room.name) && (
                  <button
                    onClick={() => void copyPublicRoomUrlForRoom(room.name)}
                    className="border-border text-muted-foreground hover:bg-accent flex-1 rounded-lg border py-1.5 text-xs font-medium transition-colors"
                  >
                    <Copy className="mr-1 inline h-3 w-3" />
                    Public URL
                  </button>
                )}
                <button
                  onClick={() => void joinAsAdmin(room.name)}
                  className="flex-1 rounded-lg border border-green-500/30 py-1.5 text-xs font-medium text-green-600 transition-colors hover:bg-green-500/10"
                  title="Join this room as an admin observer"
                >
                  <LogIn className="mr-1 inline h-3 w-3" />
                  Join
                </button>
                <button
                  onClick={() => void destroyRoom(room.name)}
                  className="rounded-lg border border-red-500/30 py-1.5 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/10"
                  title="Destroy room and disconnect everyone"
                >
                  <Trash2 className="mr-1 inline h-3 w-3" />
                  End
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
