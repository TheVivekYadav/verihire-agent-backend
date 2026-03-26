'use client';

import { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import { UserButton } from '@clerk/nextjs';
import { cn } from '@/lib/utils';
import { AdminSidebar } from './admin-sidebar';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('admin-sidebar-collapsed');
    if (stored === 'true') setCollapsed(true);
  }, []);

  function toggleCollapse() {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem('admin-sidebar-collapsed', String(next));
  }

  const sidebarWidth = collapsed ? 'md:ml-16' : 'md:ml-60';

  return (
    <div className="flex min-h-screen">
      <AdminSidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggleCollapse={toggleCollapse}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* Content area */}
      <div className={cn('flex min-h-screen flex-1 flex-col transition-[margin] duration-300', sidebarWidth)}>
        {/* Sticky top bar */}
        <header className="border-border/50 bg-background/80 sticky top-0 z-30 flex h-12 items-center justify-between border-b px-4 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="text-muted-foreground hover:text-foreground flex items-center justify-center rounded-md p-1.5 transition-colors md:hidden"
            aria-label="Open sidebar"
          >
            <Menu size={18} />
          </button>

          <span className="text-foreground text-sm font-semibold md:hidden">VeriHire Admin</span>
          <div className="hidden flex-1 md:block" />

          <UserButton />
        </header>

        {/* Page content */}
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
