import Link from 'next/link';
import { headers } from 'next/headers';
import { auth, currentUser } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { UserButton } from '@clerk/nextjs';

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
      <header className="border-border/50 bg-background/80 fixed top-0 left-0 z-50 w-full border-b backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
          <Link href="/admin" className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-red-500 to-red-600">
              <span className="text-lg font-bold text-white">A</span>
            </div>
            <span className="text-foreground text-xl font-bold tracking-tight">VeriHire Admin</span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex">
            <AdminNavLink href="/admin">Dashboard</AdminNavLink>
            <AdminNavLink href="/admin/agents">Agents</AdminNavLink>
            <AdminNavLink href="/admin/interview-types">Interview Types</AdminNavLink>
            <AdminNavLink href="/admin/knowledge-base">Knowledge Base</AdminNavLink>
            <AdminNavLink href="/admin/interviews">Interviews</AdminNavLink>
            <AdminNavLink href="/admin/users">Users</AdminNavLink>
            <AdminNavLink href="/admin/activity">Activity</AdminNavLink>
            <AdminNavLink href="/admin/database">Database</AdminNavLink>
            <AdminNavLink href="/admin/rooms">Rooms</AdminNavLink>
            <AdminNavLink href="/">← App</AdminNavLink>
          </nav>

          <UserButton />
        </div>
      </header>

      <main className="pt-14 min-h-screen bg-background">{children}</main>
    </>
  );
}

function AdminNavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
    >
      {children}
    </Link>
  );
}
