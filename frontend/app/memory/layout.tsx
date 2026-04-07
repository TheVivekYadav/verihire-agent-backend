import { headers } from 'next/headers';
import { currentUser } from '@clerk/nextjs/server';
import { AppLayout } from '@/components/app/app-layout';
import { getAppConfig } from '@/lib/utils';

export default async function MemoryLayout({ children }: { children: React.ReactNode }) {
  const hdrs = await headers();
  const { companyName } = await getAppConfig(hdrs);
  const user = await currentUser();
  const isAdmin = user?.publicMetadata?.role === 'admin';

  return (
    <AppLayout companyName={companyName} isAdmin={isAdmin}>
      {children}
    </AppLayout>
  );
}
