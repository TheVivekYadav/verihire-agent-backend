'use client';

import { Users, ExternalLink, Copy, Wifi } from 'lucide-react';
import { useState } from 'react';

interface PublicRoom {
  name: string;
  numParticipants: number;
  creationTime: string;
  topic?: string;
}

interface LiveRoomsSectionProps {
  rooms: PublicRoom[];
  loading: boolean;
}

function elapsed(iso: string) {
  const ms = new Date(iso).getTime();
  if (isNaN(ms)) return '';
  const mins = Math.round((Date.now() - ms) / 60000);
  if (mins < 1) return 'Just started';
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

function copyInviteLink(roomName: string) {
  const url = `${window.location.origin}/join/${encodeURIComponent(roomName)}`;
  navigator.clipboard.writeText(url).catch(() => {});
  return url;
}

export function LiveRoomsSection({ rooms, loading }: LiveRoomsSectionProps) {
  const [copied, setCopied] = useState<string | null>(null);

  if (loading) return (
    <div className="space-y-2">
      {[0, 1].map(i => (
        <div key={i} className="h-20 rounded-2xl bg-muted/30 animate-pulse" />
      ))}
    </div>
  );

  if (rooms.length === 0) return (
    <div className="rounded-2xl border border-dashed border-border bg-muted/20 py-8 text-center">
      <Wifi className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
      <p className="text-muted-foreground text-sm">No live sessions right now</p>
      <p className="text-muted-foreground/60 text-xs mt-0.5">Sessions appear here when admins create rooms</p>
    </div>
  );

  return (
    <div className="space-y-3">
      {rooms.map(room => (
        <div key={room.name}
          className="group relative flex items-center gap-4 rounded-2xl border border-border bg-card p-4 hover:border-violet-500/30 hover:shadow-lg hover:shadow-violet-500/5 transition-all duration-300">

          {/* Live pulse dot */}
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/20 to-blue-600/20 ring-1 ring-violet-500/20">
            <span className="absolute h-8 w-8 rounded-xl bg-violet-500/10 animate-ping opacity-50" />
            <Wifi className="h-4 w-4 text-violet-400" />
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-foreground text-sm font-semibold truncate capitalize">
                {room.topic ?? room.name}
              </p>
              <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-500 border border-emerald-500/20">
                LIVE
              </span>
            </div>
            <div className="flex items-center gap-3 mt-0.5">
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Users className="h-3 w-3" />{room.numParticipants} participant{room.numParticipants !== 1 ? 's' : ''}
              </span>
              {room.creationTime && (
                <span className="text-xs text-muted-foreground">{elapsed(room.creationTime)}</span>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={() => {
                copyInviteLink(room.name);
                setCopied(room.name);
                setTimeout(() => setCopied(null), 2000);
              }}
              title="Copy invite link"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              {copied === room.name
                ? <span className="text-[10px] font-bold text-emerald-500">✓</span>
                : <Copy className="h-3.5 w-3.5" />}
            </button>
            <a
              href={`/join/${encodeURIComponent(room.name)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-lg bg-violet-500/15 border border-violet-500/20 px-3 py-1.5 text-xs font-semibold text-violet-400 hover:bg-violet-500/25 transition-colors"
            >
              <ExternalLink className="h-3 w-3" /> Join
            </a>
          </div>
        </div>
      ))}

      <p className="text-center text-xs text-muted-foreground/50 pt-1">
        Share the invite link with candidates — no account needed to join
      </p>
    </div>
  );
}
