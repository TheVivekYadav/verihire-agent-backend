'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import type { AppConfig } from '@/app-config';
import { ChatTranscript } from '@/components/app/chat-transcript';
import { PreConnectMessage } from '@/components/app/preconnect-message';
import { AIPanel } from '@/components/interview/ai-panel';
import { CodeEditor } from '@/components/interview/code-editor';
import {
    AgentControlBar,
    type ControlBarControls,
} from '@/components/livekit/agent-control-bar/agent-control-bar';
import { useChatMessages } from '@/hooks/useChatMessages';
import { useConnectionTimeout } from '@/hooks/useConnectionTimout';
import { useDebugMode } from '@/hooks/useDebug';
import { cn } from '@/lib/utils';
import { ScrollArea } from '../livekit/scroll-area/scroll-area';
import {
    Play,
    Terminal as TerminalIcon,
    BookOpen,
    Clock,
    Activity,
    X
} from 'lucide-react';

interface DSASessionViewProps {
    appConfig: AppConfig;
}

type TabType = 'briefing' | 'code' | 'terminal';

// Voice waveform visualizer component
function VoiceWaveform() {
    return (
        <div className="flex items-center gap-1">
            {[...Array(5)].map((_, i) => (
                <motion.div
                    key={i}
                    className="bg-primary w-0.5 rounded-full"
                    animate={{
                        height: [8, 16, 8, 12, 8],
                    }}
                    transition={{
                        duration: 1,
                        repeat: Infinity,
                        delay: i * 0.1,
                        ease: "easeInOut"
                    }}
                />
            ))}
        </div>
    );
}

export const DSASessionView = ({
    appConfig,
    ...props
}: React.ComponentProps<'section'> & DSASessionViewProps) => {
    useConnectionTimeout(200_000);
    useDebugMode({ enabled: process.env.NODE_ENV !== 'production' });

    const messages = useChatMessages();
    const [activeTab, setActiveTab] = useState<TabType>('briefing');
    const [chatOpen, setChatOpen] = useState(false);
    const scrollAreaRef = useRef<HTMLDivElement>(null);

    const controls: ControlBarControls = {
        leave: true,
        microphone: true,
        chat: appConfig.supportsChatInput,
        camera: appConfig.supportsVideoInput,
        screenShare: appConfig.supportsVideoInput,
    };

    useEffect(() => {
        const lastMessage = messages.at(-1);
        const lastMessageIsLocal = lastMessage?.from?.isLocal === true;

        if (scrollAreaRef.current && lastMessageIsLocal) {
            scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
        }
    }, [messages]);

    return (
        <section className="bg-background flex h-screen w-full flex-col overflow-hidden" {...props}>
            {/* Header */}
            <header className="bg-card border-border flex h-14 items-center justify-between border-b px-6">
                <div className="flex items-center gap-4">
                    {/* Logo */}
                    <div className="emerald-glow bg-primary/20 flex h-8 w-8 items-center justify-center rounded-lg">
                        <span className="text-primary text-sm font-bold">V</span>
                    </div>

                    {/* Session Status */}
                    <div className="flex items-center gap-2">
                        <div className="emerald-pulse h-2 w-2 rounded-full bg-emerald-500" />
                        <span className="text-muted-foreground text-sm font-medium">Active Session</span>
                    </div>
                </div>

                {/* Voice Waveform Visualizer */}
                <div className="flex items-center gap-3">
                    <div className="bg-primary/10 flex items-center gap-2 rounded-full border border-primary/20 px-4 py-2">
                        <Activity className="text-primary h-4 w-4" />
                        <VoiceWaveform />
                        <span className="text-primary text-xs font-medium">AI Listening</span>
                    </div>
                </div>

                {/* Timer */}
                <div className="flex items-center gap-4">
                    <div className="bg-muted/50 flex items-center gap-2 rounded-lg px-3 py-1.5">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <span className="font-mono text-sm">00:00:00</span>
                    </div>

                    <button className="hover:bg-destructive/10 text-destructive hover:text-destructive rounded-lg px-4 py-1.5 text-sm font-medium transition-colors">
                        End Session
                    </button>
                </div>
            </header>

            {/* Tab Navigation */}
            <div className="bg-card border-border flex items-center gap-1 border-b px-6">
                <button
                    onClick={() => setActiveTab('briefing')}
                    className={cn(
                        "relative px-4 py-3 text-sm font-medium transition-colors",
                        activeTab === 'briefing'
                            ? "text-primary"
                            : "text-muted-foreground hover:text-foreground"
                    )}
                >
                    <BookOpen className="mb-1 inline-block h-4 w-4" /> Briefing
                    {activeTab === 'briefing' && (
                        <motion.div
                            layoutId="activeTab"
                            className="bg-primary absolute inset-x-0 bottom-0 h-0.5"
                        />
                    )}
                </button>

                <button
                    onClick={() => setActiveTab('code')}
                    className={cn(
                        "relative px-4 py-3 text-sm font-medium transition-colors",
                        activeTab === 'code'
                            ? "text-primary"
                            : "text-muted-foreground hover:text-foreground"
                    )}
                >
                    <Play className="mb-1 inline-block h-4 w-4" /> Code Lab
                    {activeTab === 'code' && (
                        <motion.div
                            layoutId="activeTab"
                            className="bg-primary absolute inset-x-0 bottom-0 h-0.5"
                        />
                    )}
                </button>

                <button
                    onClick={() => setActiveTab('terminal')}
                    className={cn(
                        "relative px-4 py-3 text-sm font-medium transition-colors",
                        activeTab === 'terminal'
                            ? "text-primary"
                            : "text-muted-foreground hover:text-foreground"
                    )}
                >
                    <TerminalIcon className="mb-1 inline-block h-4 w-4" /> Terminal
                    {activeTab === 'terminal' && (
                        <motion.div
                            layoutId="activeTab"
                            className="bg-primary absolute inset-x-0 bottom-0 h-0.5"
                        />
                    )}
                </button>
            </div>

            {/* Tab Content */}
            <div className="relative flex-1 overflow-hidden">
                <AnimatePresence mode="wait">
                    {/* Briefing Tab */}
                    {activeTab === 'briefing' && (
                        <motion.div
                            key="briefing"
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            className="absolute inset-0"
                        >
                            <ScrollArea className="h-full p-12">
                                <div className="mx-auto max-w-3xl">
                                    <motion.div
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.2 }}
                                    >
                                        <h1 className="mb-4 text-3xl font-bold">1. Two Sum</h1>
                                        <div className="mb-6 flex gap-3">
                                            <span className="text-emerald-500 inline-block rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium">
                                                Easy
                                            </span>
                                            <span className="text-muted-foreground bg-muted inline-block rounded-full px-3 py-1 text-xs font-medium">
                                                Array
                                            </span>
                                            <span className="text-muted-foreground bg-muted inline-block rounded-full px-3 py-1 text-xs font-medium">
                                                Hash Table
                                            </span>
                                        </div>

                                        <div className="border-primary/20 bg-card/50 mb-8 rounded-xl border p-6 backdrop-blur-sm">
                                            <h2 className="mb-3 text-lg font-semibold">Problem Statement</h2>
                                            <p className="text-muted-foreground mb-4 leading-relaxed">
                                                Given an array of integers <code className="bg-primary/10 text-primary rounded px-1.5 py-0.5 font-mono text-sm">nums</code> and an integer{' '}
                                                <code className="bg-primary/10 text-primary rounded px-1.5 py-0.5 font-mono text-sm">target</code>, return indices of the two numbers such that they add up to{' '}
                                                <code className="bg-primary/10 text-primary rounded px-1.5 py-0.5 font-mono text-sm">target</code>.
                                            </p>
                                            <p className="text-muted-foreground leading-relaxed">
                                                You may assume that each input would have exactly one solution, and you may not use the same element twice.
                                                You can return the answer in any order.
                                            </p>
                                        </div>

                                        <h3 className="mb-3 text-lg font-semibold">Examples</h3>
                                        <div className="bg-muted/30 mb-4 rounded-lg p-4 font-mono text-sm">
                                            <div className="text-muted-foreground mb-1">Input:</div>
                                            <div className="mb-3">nums = [2,7,11,15], target = 9</div>
                                            <div className="text-muted-foreground mb-1">Output:</div>
                                            <div className="mb-3">[0,1]</div>
                                            <div className="text-muted-foreground mb-1">Explanation:</div>
                                            <div>Because nums[0] + nums[1] == 9, we return [0, 1].</div>
                                        </div>

                                        <button
                                            onClick={() => setActiveTab('code')}
                                            className="bg-primary hover:bg-emerald-bright emerald-glow mt-8 flex items-center gap-2 rounded-lg px-6 py-3 font-semibold text-slate-950 transition-all hover:scale-105"
                                        >
                                            <Play className="h-4 w-4" />
                                            Start Coding
                                        </button>
                                    </motion.div>
                                </div>
                            </ScrollArea>
                        </motion.div>
                    )}

                    {/* Code Lab Tab */}
                    {activeTab === 'code' && (
                        <motion.div
                            key="code"
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            className="absolute inset-0 flex flex-col"
                        >
                            <div className="flex-1 bg-[#1e1e1e]">
                                <CodeEditor />
                            </div>

                            {/* Floating Run Button */}
                            <div className="absolute bottom-6 right-6">
                                <button className="bg-primary emerald-glow hover:bg-emerald-bright group flex items-center gap-2 rounded-full px-6 py-3 font-semibold text-slate-950 shadow-2xl transition-all hover:scale-105">
                                    <Play className="h-5 w-5 fill-current" />
                                    Run Code
                                </button>
                            </div>
                        </motion.div>
                    )}

                    {/* Terminal Tab */}
                    {activeTab === 'terminal' && (
                        <motion.div
                            key="terminal"
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            className="bg-card absolute inset-0 flex flex-col"
                        >
                            <div className="border-border flex items-center justify-between border-b px-6 py-3">
                                <div className="flex items-center gap-4">
                                    <button className="border-b-2 border-primary text-primary px-2 py-1 text-sm font-medium">
                                        Console
                                    </button>
                                    <button className="text-muted-foreground hover:text-foreground px-2 py-1 text-sm font-medium transition-colors">
                                        Test Cases
                                    </button>
                                </div>
                            </div>

                            <ScrollArea ref={scrollAreaRef} className="flex-1 p-6 font-mono text-sm">
                                <ChatTranscript messages={messages} className="space-y-3" />
                            </ScrollArea>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Footer / Control Bar */}
            <div className="bg-card border-border border-t px-6 py-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <div className="flex items-center gap-2">
                            <div className="h-2 w-2 rounded-full bg-emerald-500" />
                            <span>Connected</span>
                        </div>
                    </div>

                    <div className="flex justify-center">
                        <AgentControlBar
                            controls={controls}
                            onChatOpenChange={(open) => {
                                setChatOpen(open);
                                if (open) setActiveTab('terminal');
                            }}
                            className="scale-90"
                        />
                    </div>

                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span>JavaScript</span>
                    </div>
                </div>
            </div>
        </section>
    );
};
