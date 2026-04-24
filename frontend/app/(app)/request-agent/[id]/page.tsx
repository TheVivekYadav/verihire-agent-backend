import { AgentBuildTracker } from '@/components/app/agent-build-tracker';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function RequestStatusPage({ params }: Props) {
  const { id } = await params;
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight">Agent Build Status</h1>
        <p className="mt-1 text-sm text-muted-foreground">Live progress — updates automatically every 2 seconds</p>
      </div>
      <AgentBuildTracker requestId={id} />
    </div>
  );
}
