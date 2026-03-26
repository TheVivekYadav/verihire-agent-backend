'use client';

import { useEffect, useState } from 'react';
import { Flower2, Leaf, Moon, Sun } from 'lucide-react';
import { THEME_MEDIA_QUERY, THEME_STORAGE_KEY, cn } from '@/lib/utils';

const THEME_SCRIPT = `
  (function () {
    var d = document.documentElement;
    var t = localStorage.getItem("${THEME_STORAGE_KEY}") || "light";
    d.classList.remove("dark", "light");
    d.removeAttribute("data-theme");
    if (t === "dark") {
      d.classList.add("dark");
    } else if (t === "peach") {
      d.setAttribute("data-theme", "peach");
    } else if (t === "emerald") {
      d.classList.add("dark");
      d.setAttribute("data-theme", "emerald");
    } else if (t === "system") {
      d.classList.add(window.matchMedia("${THEME_MEDIA_QUERY}").matches ? "dark" : "light");
    } else {
      d.classList.add("light");
    }
  })();
`
  .trim()
  .replace(/\n/g, '')
  .replace(/\s+/g, ' ');

export type ThemeMode = 'light' | 'dark' | 'peach' | 'emerald';

const VALID_THEMES: ThemeMode[] = ['light', 'peach', 'dark', 'emerald'];

function applyTheme(t: ThemeMode) {
  const d = document.documentElement;
  d.classList.remove('dark', 'light');
  d.removeAttribute('data-theme');
  localStorage.setItem(THEME_STORAGE_KEY, t);
  if (t === 'dark') d.classList.add('dark');
  else if (t === 'peach') d.setAttribute('data-theme', 'peach');
  else if (t === 'emerald') {
    d.classList.add('dark');
    d.setAttribute('data-theme', 'emerald');
  } else {
    d.classList.add('light');
  }
}

interface ThemeToggleProps {
  className?: string;
  compact?: boolean;
}

const THEMES: { id: ThemeMode; label: string; Icon: React.ElementType }[] = [
  { id: 'light', label: 'Light', Icon: Sun },
  { id: 'peach', label: 'Peach', Icon: Flower2 },
  { id: 'dark', label: 'Dark', Icon: Moon },
  { id: 'emerald', label: 'Emerald', Icon: Leaf },
];

export function ApplyThemeScript() {
  return <script id="theme-script">{THEME_SCRIPT}</script>;
}

export function ThemeToggle({ className, compact = false }: ThemeToggleProps) {
  const [theme, setTheme] = useState<ThemeMode>('light');

  useEffect(() => {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored && VALID_THEMES.includes(stored as ThemeMode)) {
      setTheme(stored as ThemeMode);
    }
  }, []);

  function handleChange(t: ThemeMode) {
    applyTheme(t);
    setTheme(t);
  }

  if (compact) {
    const idx = THEMES.findIndex((t) => t.id === theme);
    const current = THEMES[idx] ?? THEMES[0];
    const next = THEMES[(idx + 1) % THEMES.length];
    const CurrIcon = current.Icon;
    return (
      <button
        type="button"
        onClick={() => handleChange(next.id)}
        title={`Theme: ${current.label} → ${next.label}`}
        className={cn(
          'flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
          'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
          className,
        )}
      >
        <CurrIcon size={15} />
      </button>
    );
  }

  return (
    <div
      className={cn(
        'flex items-center gap-0.5 rounded-lg border border-sidebar-border bg-sidebar-accent/30 p-1',
        className,
      )}
    >
      {THEMES.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => handleChange(id)}
          title={label}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-md transition-colors',
            theme === id
              ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-sm'
              : 'text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-foreground',
          )}
        >
          <Icon size={13} />
        </button>
      ))}
    </div>
  );
}

