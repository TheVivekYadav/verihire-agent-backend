'use client';

import { useEffect, useState } from 'react';
import { RefreshCw, Users, Video, Copy, Check, AlertCircle, Link as LinkIcon, Mic, UserCircle } from 'lucide-react';

interface RoomInfo {
  name: string;
  numParticipants: number;
  creationTime: string;
  metadata?: string;
}

interface ParsedRoom extends RoomInfo {
  agentKind: 'interview' | 'profile' | 'unknown';
  userId: string;
  topic?: string;
}

interface InviteResult {
  token: string;
  serverUrl: string;
  roomName: string;
  expiresIn: string;
}

/** Parse a LiveKit room name into structured metadata for observability.
 *
 * Supported formats (mirrors vivek/pipeline.py):
 *   <userId>-interview-<topic>[-<timestamp>]
 *   <userId>-profile
 */
function parseRoomName(name: string): Pick<ParsedRoom, 'agentKind' | 'userId' | 'topic'> {
  const interviewMatch = name.match(/^(.+?)-interview-([^-]+)(?:-\d+)?$/);
  if (interviewMatch) {
    return { agentKind: 'interview', userId: interviewMatch[1], topic: interviewMatch[2] };
  }
  const profileMatch = name.match(/^(.+)-profile$/);
  if (profileMatch) {
    return { agentKind: 'profile', userId: profileMatch[1] };
  }
  const fallbackUserId = name.includes('-') ? name.split('-')[0] : name;
  return { agentKind: 'unknown', userId: fallbackUserId };
}

export default function RoomsPage() {
  const [rooms, setRooms] = useState<ParsedRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inviteLoading, setInviteLoading] = useState<string | null>(null);
  const [inviteResult, setInviteResult] = useState<InviteResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [participantIdentity, setParticipantIdentity] = useState('');
  const [participantName, setParticipantName] = useState('');
  const [selectedRoom, setSelectedRoom] = useState<string | null>(null);

  const fetchRooms = () => {
    setLoading(true);
    setError(null);
    fetch('/api/admin/rooms')
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else
          setRooms(
            (data.rooms ?? []).map((r: RoomInfo) => ({
              ...r,
              ...parseRoomName(r.name),
            }))
          );
      })
      .catch(() => setError('Failed to load rooms'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchRooms();
    const interval = setInterval(fetchRooms, 15000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const generateInvite = async (roomName: string) => {
    const identity = participantIdentity.trim();
    if (!identity) {
      alert('Please enter a participant identity (e.g. admin-observer)');
      return;
    }
    setInviteLoading(roomName);
    setInviteResult(null);
    try {
      const r = await fetch(`/api/admin/rooms?roomName=${encodeURIComponent(roomName)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          participantIdentity: identity,
          participantName: participantName.trim() || identity,
        }),
      });
      const data = (await r.json()) as InviteResult & { error?: string };
      if (data.error) setError(data.error);
      else setInviteResult(data);
    } catch {
      setError('Failed to generate invite link');
    } finally {
      setInviteLoading(null);
    }
  };

  const copyToken = async () => {
    if (!inviteResult) return;
    await navigator.clipboard.writeText(inviteResult.token);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Active Rooms</h1>
          <p className="mt-1 text-muted-foreground">
            View live interview rooms and generate invite tokens for observers or agents.
          </p>
        </div>
        <button
          onClick={fetchRooms}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-6 flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Invite form */}
      <div className="mb-6 rounded-xl border border-border bg-card p-6">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-foreground">
          <LinkIcon className="h-5 w-5 text-primary" />
          Generate Room Invite Token
        </h2>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Participant Identity *
            </label>
            <input
              value={participantIdentity}
              onChange={(e) => setParticipantIdentity(e.target.value)}
              placeholder="e.g. admin-observer"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Display Name (optional)
            </label>
            <input
              value={participantName}
              onChange={(e) => setParticipantName(e.target.value)}
              placeholder="e.g. Admin Observer"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Select Room
            </label>
            <select
              value={selectedRoom ?? ''}
              onChange={(e) => setSelectedRoom(e.target.value || null)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              <option value="">Choose a room…</option>
              {rooms.map((r) => (
                <option key={r.name} value={r.name}>
                  {r.name} ({r.numParticipants} participants)
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={() => selectedRoom && generateInvite(selectedRoom)}
            disabled={!selectedRoom || !participantIdentity.trim() || inviteLoading !== null}
            className="shrink-0 rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            {inviteLoading ? 'Generating…' : 'Generate Token'}
          </button>
        </div>

        {inviteResult && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950">
            <p className="mb-2 text-sm font-medium text-emerald-700 dark:text-emerald-300">
              Token generated! Expires in {inviteResult.expiresIn}. Room: {inviteResult.roomName}
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded bg-background px-3 py-2 text-xs font-mono text-foreground border border-border">
                {inviteResult.token}
              </code>
              <button
                onClick={copyToken}
                className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-accent"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              LiveKit Server: <span className="font-mono">{inviteResult.serverUrl}</span>
            </p>
          </div>
        )}
      </div>

      {/* Rooms list */}
      {loading && rooms.length === 0 ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground">
          <RefreshCw className="mr-2 h-5 w-5 animate-spin" />
          Loading rooms…
        </div>
      ) : rooms.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <Video className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">No active rooms at the moment.</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Rooms appear here when users start interview sessions.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => (
            <div
              key={room.name}
              className="rounded-xl border border-border bg-card p-5"
            >
              <div className="mb-3 flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-foreground" title={room.name}>
                    {room.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Created {new Date(room.creationTime).toLocaleString()}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  Live
                </span>
              </div>

              {/* Parsed room metadata */}
              <div className="mb-3 space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <UserCircle className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate font-mono" title={room.userId}>
                    {room.userId}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Mic className="h-3.5 w-3.5 shrink-0" />
                  <span className="capitalize">
                    {room.agentKind === 'interview'
                      ? `Interview · ${room.topic ?? 'general'}`
                      : room.agentKind === 'profile'
                      ? 'Profile builder'
                      : 'Unknown agent'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Users className="h-4 w-4" />
                {room.numParticipants} participant{room.numParticipants !== 1 ? 's' : ''}
              </div>
              {room.metadata && (
                <p className="mt-2 truncate text-xs text-muted-foreground">{room.metadata}</p>
              )}
              <button
                onClick={() => {
                  setSelectedRoom(room.name);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="mt-3 w-full rounded-lg border border-border py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent"
              >
                Select for invite
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

