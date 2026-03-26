'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserButton } from '@clerk/nextjs';
import { Home, Mic, User, Shield, Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './theme-toggle';

interface NavLinkProps {
  href: string;
  exact?: boolean;
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}

function NavLink({ href, exact = false, icon, children, onClick, className }: NavLinkProps) {
  const pathname = usePathname();
  const isActive = exact ? pathname === href : pathname.startsWith(href);

  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
        isActive
          ? 'bg-accent text-accent-foreground'
          : 'text-muted-foreground hover:bg-accent/60 hover:text-accent-foreground',
        className,
      )}
    >
      {icon}
      {children}
    </Link>
  );
}

interface AppHeaderProps {
  companyName: string;
  isAdmin: boolean;
}

export function AppHeader({ companyName, isAdmin }: AppHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const close = () => setMobileOpen(false);

  return (
    <header className="border-border/50 bg-background/80 fixed top-0 left-0 z-50 w-full border-b backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
        {/* Brand */}
        <Link href="/" className="flex shrink-0 items-center gap-2.5" onClick={close}>
          <div className="from-primary to-primary/60 flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br">
            <span className="text-sm font-bold text-white">V</span>
          </div>
          <span className="text-foreground text-lg font-semibold tracking-tight">{companyName}</span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-0.5 sm:flex">
          <NavLink href="/" exact icon={<Home size={14} />}>
            Dashboard
          </NavLink>
          <NavLink href="/interview" icon={<Mic size={14} />}>
            Interview
          </NavLink>
          <NavLink href="/profile" icon={<User size={14} />}>
            Profile
          </NavLink>
          {isAdmin && (
            <NavLink
              href="/admin"
              icon={<Shield size={14} />}
              className="text-destructive! hover:bg-destructive/10! hover:text-destructive!"
            >
              Admin
            </NavLink>
          )}
        </nav>

        {/* Right: theme toggle + user + mobile burger */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <UserButton />
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="text-muted-foreground hover:bg-accent hover:text-accent-foreground flex items-center justify-center rounded-md p-1.5 transition-colors sm:hidden"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile nav */}
      {mobileOpen && (
        <div className="border-border/50 bg-background/95 border-t backdrop-blur-sm sm:hidden">
          <nav className="mx-auto flex max-w-7xl flex-col gap-0.5 px-4 py-3">
            <NavLink href="/" exact icon={<Home size={14} />} onClick={close}>
              Dashboard
            </NavLink>
            <NavLink href="/interview" icon={<Mic size={14} />} onClick={close}>
              Interview
            </NavLink>
            <NavLink href="/profile" icon={<User size={14} />} onClick={close}>
              Profile
            </NavLink>
            {isAdmin && (
              <NavLink
                href="/admin"
                icon={<Shield size={14} />}
                onClick={close}
                className="text-destructive! hover:bg-destructive/10! hover:text-destructive!"
              >
                Admin
              </NavLink>
            )}
            <div className="border-border/50 mt-2 border-t pt-3">
              <ThemeToggle />
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
