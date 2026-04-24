'use client';
import { MessageSquare } from 'lucide-react';

interface QuestionEntry {
  question: string;
  userAnswer?: string;
  rating?: number;
  feedback?: string;
}

function ratingStyle(r: number) {
  return r >= 7 ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
    : r >= 5 ? 'bg-amber-500/10 text-amber-600 border-amber-500/20'
    : 'bg-red-500/10 text-red-600 border-red-500/20';
}

export function TranscriptView({ questions }: { questions: QuestionEntry[] }) {
  if (!questions.length) return null;
  return (
    <div className="border-border bg-card rounded-2xl border p-6 shadow-sm">
      <h2 className="text-foreground mb-5 flex items-center gap-2 font-semibold">
        <MessageSquare className="h-4 w-4 text-primary" />
        Interview Transcript
        <span className="text-muted-foreground text-xs font-normal ml-1">({questions.length} question{questions.length !== 1 ? 's' : ''})</span>
      </h2>

      <div className="relative space-y-6">
        {/* Timeline line */}
        <div className="absolute left-4 top-2 bottom-2 w-px bg-gradient-to-b from-primary/30 to-transparent" />

        {questions.map((q, i) => (
          <div key={i} className="relative pl-10">
            {/* Number bubble */}
            <div className="absolute left-0 flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 border border-primary/20 text-xs font-bold text-primary">
              {i + 1}
            </div>

            {/* AI question bubble */}
            <div className="mb-2 inline-block max-w-[90%] rounded-2xl rounded-tl-sm bg-muted/60 px-4 py-2.5">
              <p className="text-foreground text-sm font-medium">{q.question}</p>
            </div>

            {/* User answer bubble */}
            {q.userAnswer && (
              <div className="mb-2 flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary/10 border border-primary/20 px-4 py-2.5">
                  <p className="text-foreground text-sm">{q.userAnswer}</p>
                </div>
              </div>
            )}

            {/* Rating + feedback row */}
            <div className="flex items-center gap-3 flex-wrap">
              {q.rating != null && (
                <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${ratingStyle(q.rating)}`}>
                  {q.rating}/10
                </span>
              )}
              {q.feedback && (
                <p className="text-muted-foreground text-xs italic">{q.feedback}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
