'use client';

import { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import { UserButton } from '@clerk/nextjs';
import { cn } from '@/lib/utils';
import { AppSidebar } from './app-sidebar';

interface AppLayoutProps {
  children: React.ReactNode;
  companyName: string;
  isAdmin: boolean;
}

export function AppLayout({ children, companyName, isAdmin }: AppLayoutProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('sidebar-collapsed');
    if (stored === 'true') setCollapsed(true);
  }, []);

  function toggleCollapse() {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem('sidebar-collapsed', String(next));
  }

  const sidebarWidth = collapsed ? 'md:ml-16' : 'md:ml-60';

  return (
    <div className="flex min-h-screen">
      <AppSidebar
        companyName={companyName}
        isAdmin={isAdmin}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggleCollapse={toggleCollapse}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* Content area — offset by sidebar width */}
      <div className={cn('flex min-h-screen flex-1 flex-col transition-[margin] duration-300', sidebarWidth)}>
        {/* Sticky top bar */}
        <header className="border-border/50 bg-background/80 sticky top-0 z-30 flex h-12 items-center justify-between border-b px-4 backdrop-blur-sm">
          {/* Mobile: hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="text-muted-foreground hover:text-foreground flex items-center justify-center rounded-md p-1.5 transition-colors md:hidden"
            aria-label="Open sidebar"
          >
            <Menu size={18} />
          </button>

          {/* Brand label on mobile */}
          <span className="text-foreground text-sm font-semibold md:hidden">{companyName}</span>

          {/* Desktop spacer */}
          <div className="hidden flex-1 md:block" />

          <UserButton />
        </header>

        {/* Page content */}
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
