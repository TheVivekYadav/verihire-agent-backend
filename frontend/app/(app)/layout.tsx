import Link from 'next/link';
import { headers } from 'next/headers';
import { currentUser } from '@clerk/nextjs/server';
import { UserButton } from '@clerk/nextjs';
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
      <header className="border-border/50 bg-background/80 fixed top-0 left-0 z-50 w-full border-b backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-3">
            <div className="from-primary to-primary/60 flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br">
              <span className="text-lg font-bold text-white">V</span>
            </div>
            <span className="text-foreground text-xl font-bold tracking-tight">{companyName}</span>
          </Link>

          {/* Nav links */}
          <nav className="hidden items-center gap-1 sm:flex">
            <NavLink href="/">Dashboard</NavLink>
            <NavLink href="/interview">Interview</NavLink>
            <NavLink href="/profile">Profile</NavLink>
            {isAdmin && (
              <Link
                href="/admin"
                className="rounded-md px-3 py-1.5 text-sm font-medium text-red-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
              >
                Admin
              </Link>
            )}
          </nav>

          {/* User */}
          <UserButton />
        </div>
      </header>

      <main className="pt-14">{children}</main>
    </>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
    >
      {children}
    </Link>
  );
}

