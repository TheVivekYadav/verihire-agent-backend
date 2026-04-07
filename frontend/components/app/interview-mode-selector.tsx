'use client';

import { AppConfig } from '@/app-config';
import { useEffect, useState } from 'react';

interface InterviewTypeOption {
  value: string;
  label: string;
  agentConfigId?: string;
}

// Built-in hardcoded options (always available even without a backend).
// Intentionally no hardcoded agentConfigId — the backend token endpoint will
// fall back to DEFAULT_AGENT_CONFIG_ID (env) so changing the env var changes
// ALL built-in types at once.  Admins can override per-type via the admin
// panel by creating a matching custom interview type with an agentConfigId.
const BUILTIN_OPTIONS: InterviewTypeOption[] = [
  { value: 'general', label: 'General Interview' },
  { value: 'dsa', label: 'Data Structures & Algorithms' },
  { value: 'dbms', label: 'Database Management Systems' },
  { value: 'os', label: 'Operating Systems' },
  { value: 'cn', label: 'Computer Networks' },
  { value: 'system-design', label: 'System Design' },
];

interface InterviewModeSelectorProps {
  mode: AppConfig['interviewMode'];
  onModeChange: (mode: AppConfig['interviewMode'], agentConfigId?: string) => void;
}

export function InterviewModeSelector({ mode, onModeChange }: InterviewModeSelectorProps) {
  const [options, setOptions] = useState<InterviewTypeOption[]>(BUILTIN_OPTIONS);

  // Fetch admin-created interview types and merge with built-ins
  useEffect(() => {
    fetch('/api/interview-types')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data) => {
        if (!data?.interviewTypes) return;
        const customOptions: InterviewTypeOption[] = (
          data.interviewTypes as { id: string; name: string; agentConfigId?: string }[]
        ).map((t) => ({ value: t.id, label: t.name, agentConfigId: t.agentConfigId }));
        setOptions([...BUILTIN_OPTIONS, ...customOptions]);
      })
      .catch((err) => {
        console.warn('[InterviewModeSelector] Could not load custom interview types:', err);
        // Keep built-in options on error
      });
  }, []);

  const handleChange = (value: string) => {
    const selected = options.find((o) => o.value === value);
    onModeChange(value as AppConfig['interviewMode'], selected?.agentConfigId);
  };

  return (
    <div className="w-full max-w-xs">
      <label className="text-muted-foreground mb-2 block text-sm font-medium">
        Select Interview Topic
      </label>
      <select
        value={mode}
        onChange={(e) => handleChange(e.target.value)}
        className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus:ring-ring flex h-10 w-full items-center justify-between rounded-md border px-3 py-2 text-sm focus:ring-2 focus:ring-offset-2 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
