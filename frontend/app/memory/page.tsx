'use client';

import { Brain } from 'lucide-react';
import { MemoryPanel } from '@/components/dashboard/memory-panel';

export default function MemoryPage() {
  return (
    <div className="bg-background min-h-screen px-6 py-8">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center gap-3">
          <Brain className="text-violet-500 h-6 w-6" />
          <h1 className="text-foreground text-2xl font-bold">AI Memory</h1>
        </div>
        <p className="text-muted-foreground mb-8 text-sm">
          These are the memories the AI has built about you across your interview sessions. They are
          used to personalise future interviews and help the agent understand your strengths and
          weaknesses. You can delete any memory you don&apos;t want the AI to keep.
        </p>
        <MemoryPanel compact={false} />
      </div>
    </div>
  );
}
