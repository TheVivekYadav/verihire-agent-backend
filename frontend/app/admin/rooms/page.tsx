'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, Check, Copy, Link as LinkIcon, RefreshCw, Users, Video } from 'lucide-react';

interface RoomInfo {
  name: string;
  numParticipants: number;
  creationTime: string;
  metadata?: string;
}

interface InviteResult {
  token: string;
  serverUrl: string;
  roomName: string;
  expiresIn: string;
}

export default function RoomsPage() {
  const [rooms, setRooms] = useState<RoomInfo[]>([]);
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
        else setRooms(data.rooms ?? []);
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
          <h1 className="text-foreground text-3xl font-bold">Active Rooms</h1>
          <p className="text-muted-foreground mt-1">
            View live interview rooms and generate invite tokens for observers or agents.
          </p>
        </div>
        <button
          onClick={fetchRooms}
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
          {error}
        </div>
      )}

      {/* Invite form */}
      <div className="border-border bg-card mb-6 rounded-xl border p-6">
        <h2 className="text-foreground mb-4 flex items-center gap-2 text-lg font-semibold">
          <LinkIcon className="text-primary h-5 w-5" />
          Generate Room Invite Token
        </h2>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="text-muted-foreground mb-1 block text-xs font-medium">
              Participant Identity *
            </label>
            <input
              value={participantIdentity}
              onChange={(e) => setParticipantIdentity(e.target.value)}
              placeholder="e.g. admin-observer"
              className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary/50 w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
            />
          </div>
          <div className="flex-1">
            <label className="text-muted-foreground mb-1 block text-xs font-medium">
              Display Name (optional)
            </label>
            <input
              value={participantName}
              onChange={(e) => setParticipantName(e.target.value)}
              placeholder="e.g. Admin Observer"
              className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary/50 w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
            />
          </div>
          <div className="flex-1">
            <label className="text-muted-foreground mb-1 block text-xs font-medium">
              Select Room
            </label>
            <select
              value={selectedRoom ?? ''}
              onChange={(e) => setSelectedRoom(e.target.value || null)}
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
          <button
            onClick={() => selectedRoom && generateInvite(selectedRoom)}
            disabled={!selectedRoom || !participantIdentity.trim() || inviteLoading !== null}
            className="bg-primary text-primary-foreground hover:bg-primary/90 shrink-0 rounded-lg px-5 py-2 text-sm font-medium transition-colors disabled:opacity-50"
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
              <code className="bg-background text-foreground border-border flex-1 truncate rounded border px-3 py-2 font-mono text-xs">
                {inviteResult.token}
              </code>
              <button
                onClick={copyToken}
                className="border-border bg-background text-foreground hover:bg-accent flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="text-muted-foreground mt-2 text-xs">
              LiveKit Server: <span className="font-mono">{inviteResult.serverUrl}</span>
            </p>
          </div>
        )}
      </div>

      {/* Rooms list */}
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
            Rooms appear here when users start interview sessions.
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
              {room.metadata && (
                <p className="text-muted-foreground mt-2 truncate text-xs">{room.metadata}</p>
              )}
              <button
                onClick={() => {
                  setSelectedRoom(room.name);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="border-border text-muted-foreground hover:bg-accent mt-3 w-full rounded-lg border py-1.5 text-xs font-medium transition-colors"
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
