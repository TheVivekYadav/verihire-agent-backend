import { headers } from 'next/headers';
import { currentUser } from '@clerk/nextjs/server';
import { AppHeader } from '@/components/app/app-header';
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
    <>
      <AppHeader companyName={companyName} isAdmin={isAdmin} />
      <main className="pt-14">{children}</main>
    </>
  );
}
