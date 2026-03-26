'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserButton } from '@clerk/nextjs';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Bot,
  ChevronDown,
  Database,
  FileText,
  LayoutDashboard,
  Menu,
  Settings,
  Tag,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './theme-toggle';

interface NavLinkProps {
  href: string;
  exact?: boolean;
  icon?: React.ReactNode;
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

interface DropdownItem {
  href: string;
  icon: React.ReactNode;
  label: string;
}

interface DropdownMenuProps {
  label: string;
  icon: React.ReactNode;
  items: DropdownItem[];
}

function DropdownMenu({ label, icon, items }: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const isActive = items.some((item) => pathname.startsWith(item.href));

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
          isActive
            ? 'bg-accent text-accent-foreground'
            : 'text-muted-foreground hover:bg-accent/60 hover:text-accent-foreground',
        )}
      >
        {icon}
        {label}
        <ChevronDown
          size={12}
          className={cn('ml-0.5 transition-transform duration-150', open && 'rotate-180')}
        />
      </button>
      {open && (
        <div className="border-border bg-popover absolute top-full left-0 z-50 mt-1.5 min-w-44 overflow-hidden rounded-lg border p-1 shadow-md">
          {items.map((item) => (
            <NavLink key={item.href} href={item.href} icon={item.icon} onClick={() => setOpen(false)}>
              {item.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const close = () => setMobileOpen(false);

  const configItems: DropdownItem[] = [
    { href: '/admin/interview-types', icon: <Tag size={14} />, label: 'Interview Types' },
    { href: '/admin/agents', icon: <Bot size={14} />, label: 'Voice Agents' },
    { href: '/admin/tools', icon: <Wrench size={14} />, label: 'Tools' },
    { href: '/admin/knowledge-base', icon: <BookOpen size={14} />, label: 'Knowledge Base' },
  ];

  const monitorItems: DropdownItem[] = [
    { href: '/admin/interviews', icon: <FileText size={14} />, label: 'Interviews' },
    { href: '/admin/users', icon: <Users size={14} />, label: 'Users' },
    { href: '/admin/activity', icon: <Activity size={14} />, label: 'Activity' },
    { href: '/admin/database', icon: <Database size={14} />, label: 'Database' },
    { href: '/admin/rooms', icon: <LayoutDashboard size={14} />, label: 'Rooms' },
  ];

  return (
    <header className="border-border/50 bg-background/80 fixed top-0 left-0 z-50 w-full border-b backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
        {/* Brand */}
        <Link href="/admin" className="flex shrink-0 items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-red-500 to-red-600">
            <span className="text-sm font-bold text-white">A</span>
          </div>
          <span className="text-foreground text-lg font-semibold tracking-tight">VeriHire Admin</span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-0.5 sm:flex">
          <NavLink href="/admin" exact icon={<LayoutDashboard size={14} />}>
            Dashboard
          </NavLink>
          <DropdownMenu label="Configure" icon={<Settings size={14} />} items={configItems} />
          <DropdownMenu label="Monitor" icon={<Activity size={14} />} items={monitorItems} />
          <Link
            href="/"
            className="text-muted-foreground hover:text-foreground border-border/60 ml-1 flex items-center gap-1.5 border-l pl-3 text-sm font-medium transition-colors"
          >
            <ArrowLeft size={14} />
            Back to App
          </Link>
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
            <NavLink href="/admin" exact icon={<LayoutDashboard size={14} />} onClick={close}>
              Dashboard
            </NavLink>

            <p className="text-muted-foreground mt-2 mb-0.5 px-3 text-xs font-semibold uppercase tracking-wider">
              Configure
            </p>
            {configItems.map((item) => (
              <NavLink key={item.href} href={item.href} icon={item.icon} onClick={close}>
                {item.label}
              </NavLink>
            ))}

            <p className="text-muted-foreground mt-2 mb-0.5 px-3 text-xs font-semibold uppercase tracking-wider">
              Monitor
            </p>
            {monitorItems.map((item) => (
              <NavLink key={item.href} href={item.href} icon={item.icon} onClick={close}>
                {item.label}
              </NavLink>
            ))}

            <div className="border-border/50 mt-2 border-t pt-3">
              <NavLink href="/" icon={<ArrowLeft size={14} />} onClick={close}>
                Back to App
              </NavLink>
              <div className="mt-2">
                <ThemeToggle />
              </div>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
