'use client';

import { AppConfig } from '@/app-config';

interface InterviewModeSelectorProps {
    mode: AppConfig['interviewMode'];
    onModeChange: (mode: AppConfig['interviewMode']) => void;
}

export function InterviewModeSelector({ mode, onModeChange }: InterviewModeSelectorProps) {
    return (
        <div className="w-full max-w-xs">
            <label className="text-muted-foreground mb-2 block text-sm font-medium">
                Select Interview Topic
            </label>
            <select
                value={mode}
                onChange={(e) => onModeChange(e.target.value as AppConfig['interviewMode'])}
                className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus:ring-ring flex h-10 w-full items-center justify-between rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
                <option value="general">General Profile</option>
                <option value="dsa">Data Structures & Algorithms</option>
                <option value="dbms">Database Management Systems</option>
                <option value="os">Operating Systems</option>
                <option value="cn">Computer Networks</option>
                <option value="system-design">System Design</option>
            </select>
        </div>
    );
}
