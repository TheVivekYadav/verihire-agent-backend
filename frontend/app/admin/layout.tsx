import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth, currentUser } from '@clerk/nextjs/server';
import { AdminLayout } from '@/components/app/admin-layout';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export default async function AdminLayoutPage({ children }: AdminLayoutProps) {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const user = await currentUser();
  const role = user?.publicMetadata?.role;
  if (role !== 'admin') redirect('/');

  const hdrs = await headers();
  void hdrs; // ensure headers() is called for dynamic rendering

  return <AdminLayout>{children}</AdminLayout>;
}
