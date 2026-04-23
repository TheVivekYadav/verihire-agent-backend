'use client';

import { Bot, Lightbulb, HelpCircle, Zap } from 'lucide-react';
import type { AiMessage } from './types';

const ICONS = {
  insight:  <Lightbulb className="h-3.5 w-3.5 text-yellow-400" />,
  question: <HelpCircle className="h-3.5 w-3.5 text-blue-400" />,
  hint:     <Zap className="h-3.5 w-3.5 text-emerald-400" />,
  system:   <Bot className="h-3.5 w-3.5 text-white/40" />,
};

const BUBBLE_COLORS = {
  insight:  'bg-yellow-500/10 border-yellow-500/20',
  question: 'bg-blue-500/10 border-blue-500/20',
  hint:     'bg-emerald-500/10 border-emerald-500/20',
  system:   'bg-white/5 border-white/10',
};

interface Props {
  messages: AiMessage[];
  observing: boolean;
  onStartSession: () => void;
  starting: boolean;
}

export function AiObserver({ messages, observing, onStartSession, starting }: Props) {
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
        <div>
          <p className="text-xs font-semibold text-white">AI Assistant</p>
          <p className="text-[10px] text-emerald-400/70">
            {observing ? 'Observing...' : 'Ready'}
          </p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {messages.length === 0 && (
          <p className="text-center text-[11px] text-white/30 pt-8">
            Start building your circuit.<br/>The AI will observe and comment.
          </p>
        )}
        {messages.map(m => (
          <div
            key={m.ts}
            className={`flex gap-2 rounded-xl border p-2.5 text-[11px] leading-relaxed text-white/80 ${BUBBLE_COLORS[m.type]}`}
          >
            <span className="mt-0.5 shrink-0">{ICONS[m.type]}</span>
            <p>{m.text}</p>
          </div>
        ))}
        {observing && (
          <div className="flex gap-1.5 px-2 py-1">
            {[0, 1, 2].map(i => (
              <span key={i} className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-bounce"
                style={{ animationDelay: `${i * 150}ms` }} />
            ))}
          </div>
        )}
      </div>

      {/* Start interview CTA */}
      <div className="border-t border-white/10 p-3">
        <button
          onClick={onStartSession}
          disabled={starting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-3 py-2.5 text-xs font-bold text-black transition hover:bg-emerald-400 disabled:opacity-60"
        >
          <Zap className="h-3.5 w-3.5" />
          {starting ? 'Starting...' : 'Start Interview'}
        </button>
      </div>
    </div>
  );
}
