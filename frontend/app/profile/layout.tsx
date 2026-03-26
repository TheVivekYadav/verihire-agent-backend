import { headers } from 'next/headers';
import { currentUser } from '@clerk/nextjs/server';
import { AppLayout } from '@/components/app/app-layout';
import { getAppConfig } from '@/lib/utils';

interface ProfileLayoutProps {
  children: React.ReactNode;
}

export default async function ProfileLayout({ children }: ProfileLayoutProps) {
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
