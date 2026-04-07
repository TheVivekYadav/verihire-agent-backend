import { App } from '@/components/app/app';
import { getAppConfig } from '@/lib/utils';
import { headers } from 'next/headers';

type PageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function InterviewPage({ searchParams }: PageProps) {
  const hdrs = await headers();
  const baseAppConfig = await getAppConfig(hdrs);

  const resolvedSearchParams = await searchParams;
  const lk_token = typeof resolvedSearchParams.lk_token === 'string' ? resolvedSearchParams.lk_token : undefined;
  const lk_server = typeof resolvedSearchParams.lk_server === 'string' ? resolvedSearchParams.lk_server : undefined;
  const topic = typeof resolvedSearchParams.topic === 'string' ? resolvedSearchParams.topic : undefined;
  const roomName = typeof resolvedSearchParams.room === 'string' ? resolvedSearchParams.room : undefined;
  const agentConfigId = typeof resolvedSearchParams.agentConfigId === 'string' ? resolvedSearchParams.agentConfigId : undefined;
  const interviewTypeId = typeof resolvedSearchParams.interviewTypeId === 'string' ? resolvedSearchParams.interviewTypeId : undefined;

  // Merge runtime URL params into the app config so ViewController and useRoom
  // can forward agentConfigId and interviewTypeId to the LiveKit token request.
  const appConfig = {
    ...baseAppConfig,
    ...(topic ? { interviewMode: topic } : {}),
    ...(agentConfigId ? { initialAgentConfigId: agentConfigId } : {}),
    ...(interviewTypeId ? { interviewTypeId } : {}),
  };

  const options = {
    existingToken: lk_token,
    existingUrl: lk_server,
    topic,
    roomName,
  };

  return <App appConfig={appConfig} options={options} />;
}
