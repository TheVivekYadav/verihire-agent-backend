'use client';

import { ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';

interface DsaSubmission {
  id: string;
  submittedAt: string;
  pseudoCode: string;
  aiFeedback: string;
  isHintRequest: boolean;
  aiModel: string;
}

interface DsaConversation {
  id: string;
  attemptId: string;
  userId: string;
  problemId: string;
  submissions: DsaSubmission[];
  createdAt: string;
  updatedAt: string;
}

export default function AdminDsaConversationPage() {
  const params = useParams();
  const attemptId = params?.attemptId as string;

  const [conversation, setConversation] = useState<DsaConversation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!attemptId) return;
    fetch(`/api/admin/dsa/conversations/${attemptId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else setConversation(data.conversation);
      })
      .catch(() => setError('Failed to load conversation'))
      .finally(() => setLoading(false));
  }, [attemptId]);

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <div className="mb-8 flex items-center gap-4">
        <Link href="/admin/dsa/attempts" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-foreground text-2xl font-bold">Conversation</h1>
          <p className="text-muted-foreground mt-0.5 font-mono text-xs">{attemptId}</p>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="text-muted-foreground h-8 w-8 animate-spin" />
        </div>
      ) : !conversation ? (
        <div className="border-border bg-card rounded-xl border border-dashed p-12 text-center">
          <p className="text-muted-foreground">Conversation not found.</p>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="border-border bg-card mb-4 rounded-xl border p-4 text-xs">
            <p className="text-muted-foreground">
              <span className="font-medium">User:</span>{' '}
              <span className="font-mono">{conversation.userId}</span>
            </p>
            <p className="text-muted-foreground mt-1">
              <span className="font-medium">Problem:</span>{' '}
              <span className="font-mono">{conversation.problemId}</span>
            </p>
            <p className="text-muted-foreground mt-1">
              <span className="font-medium">Submissions:</span>{' '}
              {conversation.submissions.length}
            </p>
          </div>

          {conversation.submissions.length === 0 ? (
            <div className="border-border bg-card rounded-xl border border-dashed p-8 text-center">
              <p className="text-muted-foreground">No submissions yet.</p>
            </div>
          ) : (
            conversation.submissions.map((s, idx) => (
              <div key={s.id} className="border-border bg-card rounded-xl border p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-muted-foreground text-xs font-medium">
                    #{idx + 1} ·{' '}
                    {s.isHintRequest ? (
                      <span className="text-amber-600 dark:text-amber-400">Hint Request</span>
                    ) : (
                      <span className="text-blue-600 dark:text-blue-400">Pseudo-code Submission</span>
                    )}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {new Date(s.submittedAt).toLocaleString()}
                  </span>
                </div>

                {s.pseudoCode && (
                  <div className="mb-3">
                    <p className="text-muted-foreground mb-1 text-xs font-medium uppercase tracking-wide">
                      User
                    </p>
                    <pre className="bg-muted overflow-auto whitespace-pre-wrap rounded-lg p-3 text-sm">
                      {s.pseudoCode}
                    </pre>
                  </div>
                )}

                <div>
                  <p className="text-muted-foreground mb-1 text-xs font-medium uppercase tracking-wide">
                    AI ({s.aiModel})
                  </p>
                  <div className="bg-primary/5 rounded-lg p-3 text-sm whitespace-pre-wrap">
                    {s.aiFeedback}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
