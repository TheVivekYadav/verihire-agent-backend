'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Loader2, Users, Mic, Shield, AlertTriangle, Sparkles, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// ─── Types ────────────────────────────────────────────────
interface RoomInfo {
  name: string;
  numParticipants: number;
  creationTime: number;
  isPublic: boolean;
  topic: string | null;
  hostName: string | null;
  maxParticipants: number;
}

type Phase = 'loading' | 'lobby' | 'joining' | 'error' | 'private';

function elapsed(ms: number) {
  const mins = Math.floor((Date.now() - ms) / 60000);
  if (mins < 1) return 'Just started';
  if (mins === 1) return '1 min ago';
  if (mins < 60) return `${mins} mins ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

// ─── Join Lobby Page ──────────────────────────────────────
export default function JoinRoomPage() {
  const params = useParams();
  const router = useRouter();
  const roomName = typeof params.roomName === 'string' ? params.roomName : Array.isArray(params.roomName) ? params.roomName[0] : '';

  const [phase, setPhase] = useState<Phase>('loading');
  const [roomInfo, setRoomInfo] = useState<RoomInfo | null>(null);
  const [guestName, setGuestName] = useState('');
  const [error, setError] = useState('');

  // Fetch room info
  useEffect(() => {
    if (!roomName) return;
    fetch(`/api/rooms/${encodeURIComponent(roomName)}/info`)
      .then(r => r.json())
      .then((data: RoomInfo & { error?: string }) => {
        if (data.error) { setError(data.error); setPhase('error'); return; }
        if (!data.isPublic) { setPhase('private'); return; }
        setRoomInfo(data);
        setPhase('lobby');
      })
      .catch(() => { setError('Could not reach the server. Please check your connection.'); setPhase('error'); });
  }, [roomName]);

  const handleJoin = useCallback(async () => {
    if (!guestName.trim()) return;
    setPhase('joining');

    try {
      const res = await fetch('/api/connection-details', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomName, guestName: guestName.trim() }),
      });

      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || 'Failed to join room');
      }

      const { serverUrl, participantToken } = await res.json();
      // Encode connection details as URL params to pass to the interview page
      const params = new URLSearchParams({
        lk_token: participantToken,
        lk_server: serverUrl,
        room: roomName,
        ...(roomInfo?.topic ? { topic: roomInfo.topic } : {}),
      });
      router.push(`/interview?${params.toString()}`);
    } catch (err) {
      setError((err as Error).message ?? 'Something went wrong');
      setPhase('lobby');
    }
  }, [guestName, roomName, roomInfo, router]);

  return (
    <div className="min-h-screen bg-[#070b10] flex flex-col items-center justify-center p-6">
      {/* Ambient glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 h-80 w-80 rounded-full bg-violet-600/10 blur-3xl" />
        <div className="absolute -bottom-20 -right-20 h-64 w-64 rounded-full bg-blue-600/8 blur-3xl" />
      </div>

      <AnimatePresence mode="wait">

        {/* ── Loading ── */}
        {phase === 'loading' && (
          <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex flex-col items-center gap-4 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500/10 ring-1 ring-violet-500/30">
              <Loader2 className="h-7 w-7 animate-spin text-violet-400" />
            </div>
            <p className="text-zinc-400 text-sm">Checking room…</p>
          </motion.div>
        )}

        {/* ── Private room ── */}
        {phase === 'private' && (
          <motion.div key="private" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
            className="max-w-sm text-center space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 ring-1 ring-amber-500/30">
              <Shield className="h-7 w-7 text-amber-400" />
            </div>
            <h1 className="text-white text-xl font-bold">Private Room</h1>
            <p className="text-zinc-400 text-sm">This interview room is not open for public access. You need a valid invite link from the host.</p>
          </motion.div>
        )}

        {/* ── Error ── */}
        {phase === 'error' && (
          <motion.div key="error" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
            className="max-w-sm text-center space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/10 ring-1 ring-red-500/30">
              <AlertTriangle className="h-7 w-7 text-red-400" />
            </div>
            <h1 className="text-white text-xl font-bold">Room Not Found</h1>
            <p className="text-zinc-400 text-sm">{error || 'This room is no longer active or does not exist.'}</p>
            <a href="/" className="inline-block rounded-xl bg-violet-600 px-6 py-2 text-sm font-semibold text-white hover:bg-violet-700">
              Return Home
            </a>
          </motion.div>
        )}

        {/* ── Lobby ── */}
        {(phase === 'lobby' || phase === 'joining') && roomInfo && (
          <motion.div key="lobby" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-md space-y-6">

            {/* VeriHire branding */}
            <div className="flex items-center justify-center gap-2 mb-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-blue-600">
                <span className="text-sm font-extrabold text-white">V</span>
              </div>
              <span className="text-zinc-400 text-sm font-semibold tracking-wide">VeriHire</span>
            </div>

            {/* Room card */}
            <div className="relative overflow-hidden rounded-3xl border border-violet-500/20 bg-gradient-to-br from-[#1a0e2e] to-[#0d1117] p-8">
              <div className="pointer-events-none absolute -top-10 -right-10 h-40 w-40 rounded-full bg-violet-600/12 blur-3xl" />

              {/* Live badge */}
              <div className="flex items-center gap-2 mb-6">
                <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/25 px-3 py-1 text-xs font-semibold text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live Now
                </span>
                <span className="flex items-center gap-1 text-xs text-zinc-500">
                  <Clock className="h-3 w-3" />
                  {elapsed(roomInfo.creationTime)}
                </span>
              </div>

              {/* Topic / title */}
              <h1 className="text-white text-2xl font-extrabold mb-1 capitalize">
                {roomInfo.topic ?? 'Interview Session'}
              </h1>
              {roomInfo.hostName && (
                <p className="text-zinc-400 text-sm mb-6">Hosted by <span className="text-zinc-200 font-medium">{roomInfo.hostName}</span></p>
              )}

              {/* Stats row */}
              <div className="flex gap-4 mb-8">
                <div className="flex items-center gap-1.5 rounded-xl bg-white/5 px-3 py-2">
                  <Users className="h-4 w-4 text-violet-400" />
                  <span className="text-sm text-zinc-300 font-medium">{roomInfo.numParticipants} joined</span>
                </div>
                <div className="flex items-center gap-1.5 rounded-xl bg-white/5 px-3 py-2">
                  <Sparkles className="h-4 w-4 text-blue-400" />
                  <span className="text-sm text-zinc-300 font-medium">AI Interviewer</span>
                </div>
                <div className="flex items-center gap-1.5 rounded-xl bg-white/5 px-3 py-2">
                  <Mic className="h-4 w-4 text-emerald-400" />
                  <span className="text-sm text-zinc-300 font-medium">Voice</span>
                </div>
              </div>

              {/* Name input */}
              <div className="space-y-3">
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wide">
                  Your Name
                </label>
                <input
                  type="text"
                  value={guestName}
                  onChange={e => setGuestName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && guestName.trim() && phase === 'lobby' && handleJoin()}
                  placeholder="e.g. Vivek Yadav"
                  disabled={phase === 'joining'}
                  className="w-full rounded-xl border border-zinc-700/60 bg-zinc-900/60 px-4 py-3 text-white placeholder-zinc-600 text-sm outline-none focus:border-violet-500/60 focus:ring-2 focus:ring-violet-500/20 transition-all disabled:opacity-50"
                  autoFocus
                />
                {error && phase === 'lobby' && (
                  <p className="text-red-400 text-xs">{error}</p>
                )}
              </div>
            </div>

            {/* Join button */}
            <button
              onClick={handleJoin}
              disabled={!guestName.trim() || phase === 'joining'}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-blue-600 px-6 py-4 text-base font-bold text-white shadow-lg shadow-violet-900/40 hover:from-violet-500 hover:to-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
            >
              {phase === 'joining' ? (
                <><Loader2 className="h-5 w-5 animate-spin" /> Joining…</>
              ) : (
                <><Mic className="h-5 w-5" /> Join Interview</>
              )}
            </button>

            <p className="text-center text-xs text-zinc-600">
              By joining you agree to be recorded for evaluation purposes.
            </p>
          </motion.div>
        )}

      </AnimatePresence>
    </div>
  );
}
