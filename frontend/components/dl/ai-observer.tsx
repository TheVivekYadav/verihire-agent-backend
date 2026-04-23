'use client';

import { Bot, Lightbulb, HelpCircle, Zap, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AiMessage } from './types';

const ICONS = {
  insight:  <Lightbulb className="h-3.5 w-3.5 text-yellow-400 shrink-0" />,
  question: <HelpCircle className="h-3.5 w-3.5 text-blue-400 shrink-0" />,
  hint:     <Zap className="h-3.5 w-3.5 text-emerald-400 shrink-0" />,
  system:   <Bot className="h-3.5 w-3.5 text-white/40 shrink-0" />,
};

const BUBBLE: Record<string, string> = {
  insight:  'bg-yellow-500/10 border-yellow-500/20',
  question: 'bg-blue-500/10 border-blue-500/20',
  hint:     'bg-emerald-500/10 border-emerald-500/20',
  system:   'bg-white/5 border-white/10',
};

function speak(text: string) {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utt = new SpeechSynthesisUtterance(text);
  utt.rate = 1.05;
  utt.pitch = 1;
  // Prefer a natural-sounding voice if available
  const voices = window.speechSynthesis.getVoices();
  const preferred = voices.find(v =>
    v.lang.startsWith('en') && (v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Natural'))
  ) ?? voices.find(v => v.lang.startsWith('en'));
  if (preferred) utt.voice = preferred;
  window.speechSynthesis.speak(utt);
}

interface Props {
  messages: AiMessage[];
  observing: boolean;
  onStartSession: () => void;
  starting: boolean;
  unlockedHintTs: Set<number>;
  hintsUsed: number;
  maxHints: number;
  onUnlockHint: (ts: number) => void;
}

export function AiObserver({
  messages,
  observing,
  onStartSession,
  starting,
  unlockedHintTs,
  hintsUsed,
  maxHints,
  onUnlockHint,
}: Props) {
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const lastSpokenTs = useRef<number>(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to latest message
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length, observing]);

  // Speak new messages when TTS is on
  useEffect(() => {
    if (!ttsEnabled || messages.length === 0) return;
    const latest = messages[messages.length - 1];
    const isHint = latest.type === 'hint';
    const isUnlocked = !isHint || unlockedHintTs.has(latest.ts);

    if (latest.ts > lastSpokenTs.current && latest.type !== 'system' && isUnlocked) {
      lastSpokenTs.current = latest.ts;
      speak(latest.text);
    }
  }, [messages, ttsEnabled, unlockedHintTs]);

  const toggleTts = () => {
    setTtsEnabled(prev => {
      if (prev) window.speechSynthesis?.cancel();
      return !prev;
    });
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
        <div className="relative">
          <Bot className="h-5 w-5 text-emerald-400" />
          {observing && (
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          )}
        </div>
        <div className="flex-1">
          <p className="text-xs font-semibold text-white">AI Assistant</p>
          <p className="text-[10px] text-emerald-400/70">
            {observing ? 'Thinking…' : 'Observing'}
          </p>
        </div>
        {/* TTS toggle */}
        <button
          onClick={toggleTts}
          title={ttsEnabled ? 'Mute AI voice' : 'Enable AI voice'}
          className={`rounded-lg border p-1.5 transition-all ${
            ttsEnabled
              ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
              : 'border-white/10 text-white/30 hover:border-white/20 hover:text-white/60'
          }`}
        >
          {ttsEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-2 scroll-smooth">
        {messages.length === 0 && (
          <p className="text-center text-[11px] text-white/20 pt-8 leading-relaxed">
            Start building your circuit.<br />
            I&apos;ll observe and comment automatically.
          </p>
        )}
        {messages.map(m => {
          const isHint = m.type === 'hint';
          const isUnlocked = !isHint || unlockedHintTs.has(m.ts);
          const canUnlock = hintsUsed < maxHints;

          return (
            <div
              key={m.ts}
              className={`flex flex-col gap-2 rounded-xl border p-2.5 animate-in fade-in slide-in-from-bottom-1 duration-300 ${BUBBLE[m.type]}`}
            >
              <div className="flex gap-2">
                <span className="mt-0.5">{ICONS[m.type]}</span>
                {isUnlocked ? (
                  <p className="text-[11px] leading-relaxed text-white/80">{m.text}</p>
                ) : (
                  <div className="flex flex-1 flex-col gap-2">
                    <p className="text-[11px] font-medium text-emerald-400/60 italic">
                      Hidden Hint
                    </p>
                    <button
                      onClick={() => onUnlockHint(m.ts)}
                      disabled={!canUnlock}
                      className="flex w-fit items-center gap-1.5 rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-40"
                    >
                      <Zap className="h-3 w-3" />
                      {canUnlock ? `Reveal Hint (${maxHints - hintsUsed} left)` : 'No Hint Credits Left'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {/* Typing indicator */}
        {observing && (
          <div className="flex items-center gap-1.5 px-2 py-2">
            {[0, 1, 2].map(i => (
              <span
                key={i}
                className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-bounce"
                style={{ animationDelay: `${i * 150}ms` }}
              />
            ))}
            <span className="ml-1 text-[10px] text-white/30">AI is thinking…</span>
          </div>
        )}
      </div>

      {/* Start interview CTA */}
      <div className="border-t border-white/10 p-3 space-y-2">
        {ttsEnabled && (
          <p className="text-center text-[10px] text-emerald-400/60">
            🔊 AI voice is active
          </p>
        )}
        <button
          onClick={onStartSession}
          disabled={starting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-3 py-2.5 text-xs font-bold text-black transition hover:bg-emerald-400 disabled:opacity-60"
        >
          <Zap className="h-3.5 w-3.5" />
          {starting ? 'Starting…' : 'Start Interview'}
        </button>
        <p className="px-1 text-center text-[9px] leading-tight text-white/30">
          Ready to be tested? This starts a formal session with the AI Agent.
        </p>
      </div>
    </div>
  );
}
