'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Bot,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Cpu,
  Database,
  FileText,
  Grid2x2,
  LayoutDashboard,
  Settings,
  Sparkles,
  Tag,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './theme-toggle';

/* -------------------------------------------------------------------------- */
/*  Data                                                                        */
/* -------------------------------------------------------------------------- */

const CONFIGURE_ITEMS = [
  { href: '/admin/interview-types', Icon: Tag, label: 'Interview Types' },
  { href: '/admin/agents', Icon: Bot, label: 'Voice Agents' },
  { href: '/admin/tools', Icon: Wrench, label: 'Tools' },
  { href: '/admin/knowledge-base', Icon: BookOpen, label: 'Knowledge Base' },
] as const;

const DSA_ITEMS = [
  { href: '/admin/dsa/problems', Icon: Code2, label: 'Problems' },
  { href: '/admin/dsa/attempts', Icon: FileText, label: 'Attempts' },
  { href: '/admin/dsa/config', Icon: Settings, label: 'Config' },
] as const;

const DL_ITEMS = [
  { href: '/admin/dl/circuits', Icon: Cpu, label: 'Circuits' },
  { href: '/admin/dl/sessions', Icon: FileText, label: 'Sessions' },
  { href: '/admin/dl/config', Icon: Settings, label: 'Config' },
] as const;

const MONITOR_ITEMS = [
  { href: '/admin/interviews', Icon: FileText, label: 'Interviews' },
  { href: '/admin/users', Icon: Users, label: 'Users' },
  { href: '/admin/activity', Icon: Activity, label: 'Activity' },
  { href: '/admin/database', Icon: Database, label: 'Database' },
  { href: '/admin/rooms', Icon: Grid2x2, label: 'Rooms' },
] as const;

/* -------------------------------------------------------------------------- */
/*  NavLink                                                                     */
/* -------------------------------------------------------------------------- */

function NavLink({
  href,
  Icon,
  label,
  collapsed,
  onClick,
}: {
  href: string;
  Icon: React.ElementType;
  label: string;
  collapsed: boolean;
  onClick?: () => void;
}) {
  const pathname = usePathname();
  const active = pathname.startsWith(href);

  return (
    <Link
      href={href}
      onClick={onClick}
      title={collapsed ? label : undefined}
      className={cn(
        'flex items-center rounded-lg text-sm font-medium transition-colors',
        collapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2',
        active
          ? 'bg-sidebar-primary/15 text-sidebar-primary font-semibold'
          : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
      )}
    >
      <Icon size={17} className="shrink-0" />
      {!collapsed && <span>{label}</span>}
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/*  NavGroup (collapsible section)                                              */
/* -------------------------------------------------------------------------- */

function NavGroup({
  label,
  icon: Icon,
  items,
  collapsed,
  onItemClick,
}: {
  label: string;
  icon: React.ElementType;
  items: readonly { href: string; Icon: React.ElementType; label: string }[];
  collapsed: boolean;
  onItemClick?: () => void;
}) {
  const pathname = usePathname();
  const hasActive = items.some((item) => pathname.startsWith(item.href));
  const [open, setOpen] = useState(hasActive);

  useEffect(() => {
    if (hasActive) setOpen(true);
  }, [hasActive]);

  if (collapsed) {
    return (
      <>
        {items.map(({ href, Icon: ItemIcon, label: itemLabel }) => (
          <NavLink
            key={href}
            href={href}
            Icon={ItemIcon}
            label={itemLabel}
            collapsed
            onClick={onItemClick}
          />
        ))}
      </>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
          hasActive
            ? 'text-sidebar-foreground'
            : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        )}
      >
        <Icon size={17} className="shrink-0" />
        <span className="flex-1 text-left">{label}</span>
        <ChevronDown
          size={13}
          className={cn('text-sidebar-foreground/40 transition-transform duration-200', open && 'rotate-180')}
        />
      </button>

      {open && (
        <div className="mt-0.5 ml-4 flex flex-col gap-0.5 border-l border-sidebar-border pl-3">
          {items.map(({ href, Icon: ItemIcon, label: itemLabel }) => (
            <NavLink
              key={href}
              href={href}
              Icon={ItemIcon}
              label={itemLabel}
              collapsed={false}
              onClick={onItemClick}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  AdminSidebar                                                                */
/* -------------------------------------------------------------------------- */

interface AdminSidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
}

export function AdminSidebar({
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
}: AdminSidebarProps) {
  const pathname = usePathname();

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
          <Link href="/admin" onClick={onCloseMobile} className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-red-500 to-red-600 shadow-sm">
              <span className="text-sm font-bold text-white">A</span>
            </div>
            {!collapsed && (
              <span className="text-sidebar-foreground truncate text-base font-semibold tracking-tight">
                VeriHire Admin
              </span>
            )}
          </Link>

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
          {/* Dashboard */}
          {!collapsed && (
            <div className="mb-1 px-2">
              <span className="text-sidebar-foreground/40 text-[10px] font-semibold uppercase tracking-widest">
                Overview
              </span>
            </div>
          )}
          <NavLink href="/admin" Icon={LayoutDashboard} label="Dashboard" collapsed={collapsed} onClick={onCloseMobile} />
          <NavLink href="/admin/agent-requests" Icon={Sparkles} label="Agent Requests" collapsed={collapsed} onClick={onCloseMobile} />

          {!collapsed && (
            <div className="mb-1 mt-4 px-2">
              <span className="text-sidebar-foreground/40 text-[10px] font-semibold uppercase tracking-widest">
                Manage
              </span>
            </div>
          )}
          {collapsed && <div className="my-1 border-t border-sidebar-border/60" />}

          <NavGroup
            label="Configure"
            icon={Settings}
            items={CONFIGURE_ITEMS}
            collapsed={collapsed}
            onItemClick={onCloseMobile}
          />
          <NavGroup
            label="DSA Practice"
            icon={Code2}
            items={DSA_ITEMS}
            collapsed={collapsed}
            onItemClick={onCloseMobile}
          />
          <NavGroup
            label="DL Practice"
            icon={Cpu}
            items={DL_ITEMS}
            collapsed={collapsed}
            onItemClick={onCloseMobile}
          />
          <NavGroup
            label="Monitor"
            icon={Activity}
            items={MONITOR_ITEMS}
            collapsed={collapsed}
            onItemClick={onCloseMobile}
          />

          {/* Back to app */}
          <div className={cn('mt-auto pt-2', !collapsed && 'border-t border-sidebar-border/60')}>
            {collapsed && <div className="my-1 border-t border-sidebar-border/60" />}
            <Link
              href="/"
              onClick={onCloseMobile}
              title={collapsed ? 'Back to App' : undefined}
              className={cn(
                'flex items-center rounded-lg text-sm font-medium transition-colors',
                collapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2',
                'text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
              )}
            >
              <ArrowLeft size={17} className="shrink-0" />
              {!collapsed && <span>Back to App</span>}
            </Link>
          </div>
        </nav>

        {/* Footer */}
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
