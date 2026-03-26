import { headers } from 'next/headers';
import { currentUser } from '@clerk/nextjs/server';
import { AppLayout } from '@/components/app/app-layout';
import { getAppConfig } from '@/lib/utils';

interface LayoutProps {
  children: React.ReactNode;
}

export default async function Layout({ children }: LayoutProps) {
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
