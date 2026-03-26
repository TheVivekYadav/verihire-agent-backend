import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth, currentUser } from '@clerk/nextjs/server';
import { AdminHeader } from '@/components/app/admin-header';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export default async function AdminLayout({ children }: AdminLayoutProps) {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const user = await currentUser();
  const role = user?.publicMetadata?.role;
  if (role !== 'admin') redirect('/');

  const hdrs = await headers();
  void hdrs; // ensure headers() is called for dynamic rendering

  return (
    <>
      <AdminHeader />
      <main className="bg-background min-h-screen pt-14">{children}</main>
    </>
  );
}
