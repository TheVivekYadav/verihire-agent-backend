import { headers } from 'next/headers';
import { App } from '@/components/app/app';
import { getAppConfig } from '@/lib/utils';

type PageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function InterviewPage({ searchParams }: PageProps) {
  const hdrs = await headers();
  const appConfig = await getAppConfig(hdrs);
  
  const resolvedSearchParams = await searchParams;
  const lk_token = typeof resolvedSearchParams.lk_token === 'string' ? resolvedSearchParams.lk_token : undefined;
  const lk_server = typeof resolvedSearchParams.lk_server === 'string' ? resolvedSearchParams.lk_server : undefined;
  const topic = typeof resolvedSearchParams.topic === 'string' ? resolvedSearchParams.topic : undefined;
  const roomName = typeof resolvedSearchParams.room === 'string' ? resolvedSearchParams.room : undefined;

  const options = {
    existingToken: lk_token,
    existingUrl: lk_server,
    topic,
    roomName,
  };

  return <App appConfig={appConfig} options={options} />;
}
