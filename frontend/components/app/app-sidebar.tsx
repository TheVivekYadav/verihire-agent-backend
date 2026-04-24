'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, Bot, ChevronLeft, ChevronRight, ClipboardList, Cpu, Github, Home, Mic, Shield, Sparkles, User, X } from 'lucide-react';

import { cn } from '@/lib/utils';
import { ThemeToggle } from './theme-toggle';
// { href: '/interview', label: 'Interview', Icon: Mic, exact: false },

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', Icon: Home, exact: true },
  { href: '/projects', label: 'Projects', Icon: Github, exact: false, beta: true },
  { href: '/dsa', label: 'DSA Practice', Icon: BookOpen, exact: false, beta: true },
  { href: '/dl', label: 'Digital Logic', Icon: Cpu, exact: false, beta: true },
  { href: '/profile', label: 'Profile', Icon: User, exact: false },
  { href: '/history', label: 'History', Icon: ClipboardList, exact: false },
  { href: '/request-agent', label: 'Request Agent', Icon: Sparkles, exact: false },
] as const;

interface AppSidebarProps {
  companyName: string;
  isAdmin: boolean;
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
}

export function AppSidebar({
  companyName,
  isAdmin,
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
}: AppSidebarProps) {
  const pathname = usePathname();

  function isActive(href: string, exact: boolean) {
    return exact ? pathname === href : pathname.startsWith(href);
  }

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] md:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed top-0 left-0 z-50 flex h-screen flex-col',
          'bg-sidebar border-r border-sidebar-border shadow-lg',
          'transition-[width,transform] duration-300 ease-in-out',
          collapsed ? 'w-16' : 'w-60',
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
        )}
      >
        {/* Brand header */}
        <div
          className={cn(
            'flex h-14 shrink-0 items-center border-b border-sidebar-border',
            collapsed ? 'justify-center px-3' : 'px-4',
          )}
        >
          <Link href="/" onClick={onCloseMobile} className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="from-primary to-primary/60 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br shadow-sm">
              <span className="text-sm font-bold text-white">V</span>
            </div>
            {!collapsed && (
              <span className="text-sidebar-foreground truncate text-base font-semibold tracking-tight">
                {companyName}
              </span>
            )}
          </Link>

          {/* Desktop collapse toggle (shows when expanded) */}
          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              className="ml-1 hidden shrink-0 items-center justify-center rounded-md p-1.5 text-sidebar-foreground/50 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground md:flex"
            >
              <ChevronLeft size={15} />
            </button>
          )}

          {/* Mobile close */}
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="ml-1 flex shrink-0 items-center justify-center rounded-md p-1.5 text-sidebar-foreground/50 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground md:hidden"
          >
            <X size={15} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-2 pt-3">
          <div className={cn('mb-1 px-2', collapsed && 'hidden')}>
            <span className="text-sidebar-foreground/40 text-[10px] font-semibold uppercase tracking-widest">
              Navigation
            </span>
          </div>

          {NAV_ITEMS.map(({ href, label, Icon, exact, ...rest }) => {
            const beta = (rest as any).beta;
            return (
              <Link
                key={href}
                href={href}
                onClick={onCloseMobile}
                title={collapsed ? label : undefined}
                className={cn(
                  'flex items-center rounded-lg text-sm font-medium transition-colors',
                  collapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2',
                  isActive(href, exact)
                    ? 'bg-sidebar-primary/15 text-sidebar-primary font-semibold'
                    : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                )}
              >
                <Icon size={17} className="shrink-0" />
                {!collapsed && (
                  <div className="flex flex-1 items-center justify-between min-w-0">
                    <span className="truncate">{label}</span>
                    {beta && (
                      <span className="ml-auto rounded-full bg-primary/10 px-1.5 py-0.5 text-[8px] font-bold text-primary border border-primary/20 leading-none">
                        BETA
                      </span>
                    )}
                  </div>
                )}
              </Link>
            );
          })}

          {isAdmin && (
            <>
              {!collapsed && (
                <div className="mb-1 mt-4 px-2">
                  <span className="text-sidebar-foreground/40 text-[10px] font-semibold uppercase tracking-widest">
                    Admin
                  </span>
                </div>
              )}
              <Link
                href="/admin"
                onClick={onCloseMobile}
                title={collapsed ? 'Admin Panel' : undefined}
                className={cn(
                  'flex items-center rounded-lg text-sm font-medium transition-colors',
                  collapsed ? 'justify-center p-2.5 mt-2' : 'gap-3 px-3 py-2',
                  pathname.startsWith('/admin')
                    ? 'bg-destructive/15 text-destructive'
                    : 'text-destructive/60 hover:bg-destructive/10 hover:text-destructive',
                )}
              >
                <Shield size={17} className="shrink-0" />
                {!collapsed && <span>Admin Panel</span>}
              </Link>
            </>
          )}
        </nav>

        {/* Footer: theme toggle + expand button */}
        <div className="shrink-0 border-t border-sidebar-border p-3">
          {collapsed ? (
            <div className="flex flex-col items-center gap-2">
              <ThemeToggle compact />
              <button
                type="button"
                onClick={onToggleCollapse}
                title="Expand sidebar"
                className="hidden w-full items-center justify-center rounded-lg p-2 text-sidebar-foreground/50 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground md:flex"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          ) : (
            <ThemeToggle className="w-full justify-center" />
          )}
        </div>
      </aside>
    </>
  );
}
