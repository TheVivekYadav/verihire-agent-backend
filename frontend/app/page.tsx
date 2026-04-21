import { ArrowRight, BrainCircuit, FileText, Mic, Sparkles, TrendingUp } from 'lucide-react';
import Link from 'next/link';

export default function LandingPage() {
    return (
        <div className="flex min-h-screen flex-col bg-background text-foreground">
            {/* Navigation Bar */}
            <header className="sticky top-0 z-50 w-full border-b border-border/50 bg-background/80 backdrop-blur-md">
                <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
                    <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                            <Sparkles className="h-5 w-5 text-primary" />
                        </div>
                        <span className="text-xl font-bold tracking-tight">VeriHire</span>
                    </div>
                    <nav className="flex items-center gap-6">
                        <Link href="/admin" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                            Admin Dashboard
                        </Link>
                        <Link href="/sign-in" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                            Sign In
                        </Link>
                        <Link
                            href="/sign-up"
                            className="rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition-all hover:bg-primary/90 hover:shadow"
                        >
                            Get Started
                        </Link>
                    </nav>
                </div>
            </header>

            <main className="flex-1">
                {/* Hero Section */}
                <section className="relative overflow-hidden py-24 sm:py-32 lg:pb-40">
                    {/* Background Grid Pattern */}
                    <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]"></div>

                    <div className="relative mx-auto max-w-7xl px-6 text-center">
                        <div className="mx-auto max-w-3xl space-y-8">
                            <div className="inline-flex items-center rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-sm font-medium text-primary">
                                <Sparkles className="mr-2 h-4 w-4" />
                                Introducing AI-Powered Voice Interviews
                            </div>
                            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
                                Master your technical interviews with <span className="text-primary">AI</span>
                            </h1>
                            <p className="mx-auto max-w-2xl text-lg text-muted-foreground sm:text-xl">
                                Experience realistic, real-time voice interviews driven by advanced AI. Get personalized questions based on your resume and actionable scorecards to land your dream job faster.
                            </p>
                            <div className="flex flex-col items-center justify-center gap-4 pt-4 sm:flex-row">
                                <Link
                                    href="/sign-up"
                                    className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-8 py-4 text-base font-semibold text-primary-foreground shadow-lg transition-transform hover:scale-105 hover:bg-primary/90 sm:w-auto"
                                >
                                    Start Practicing Now <ArrowRight className="h-5 w-5" />
                                </Link>
                                <Link
                                    href="/admin/interviews"
                                    className="flex w-full items-center justify-center gap-2 rounded-full border border-border bg-card px-8 py-4 text-base font-semibold shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground sm:w-auto"
                                >
                                    View Public Sessions
                                </Link>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Features Section */}
                <section className="border-t border-border bg-muted/30 py-24 sm:py-32">
                    <div className="mx-auto max-w-7xl px-6">
                        <div className="mb-16 text-center">
                            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Everything you need to succeed</h2>
                            <p className="mt-4 text-lg text-muted-foreground">Powered by ultra-low latency WebRTC, OpenAI, and dynamic context retrieval.</p>
                        </div>
                        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
                            <FeatureCard
                                icon={<Mic className="h-7 w-7 text-blue-500" />}
                                title="Live Voice Agents"
                                description="Converse naturally with an AI interviewer. It listens, reasons, and responds in real-time."
                            />
                            <FeatureCard
                                icon={<BrainCircuit className="h-7 w-7 text-emerald-500" />}
                                title="Deep Context"
                                description="Questions are tailored directly to your uploaded resume and linked GitHub projects."
                            />
                            <FeatureCard
                                icon={<FileText className="h-7 w-7 text-amber-500" />}
                                title="Actionable Scorecards"
                                description="Receive comprehensive feedback, scores, and question-by-question analysis after every session."
                            />
                            <FeatureCard
                                icon={<TrendingUp className="h-7 w-7 text-violet-500" />}
                                title="Continuous Memory"
                                description="Our vector DB remembers your past sessions, tracking your growth and adjusting difficulty over time."
                            />
                        </div>
                    </div>
                </section>

                {/* How It Works Section */}
                <section className="py-24 sm:py-32">
                    <div className="mx-auto max-w-7xl px-6">
                        <div className="mb-16 text-center">
                            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">How VeriHire Works</h2>
                        </div>
                        <div className="grid gap-12 md:grid-cols-3">
                            <StepCard
                                number="01"
                                title="Build Your Profile"
                                description="Upload your resume or connect GitHub. Our AI automatically extracts your tech stack, skills, and experience into a knowledge graph."
                            />
                            <StepCard
                                number="02"
                                title="Join the Live Room"
                                description="Enter a WebRTC-powered voice session where our AI agent conducts a realistic, multi-turn technical interview."
                            />
                            <StepCard
                                number="03"
                                title="Review & Improve"
                                description="Get an instant scorecard detailing your strengths, potential red flags, and specific areas for improvement."
                            />
                        </div>
                    </div>
                </section>
            </main>

            {/* Footer */}
            <footer className="border-t border-border bg-card py-12">
                <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-6 sm:flex-row">
                    <div className="flex items-center gap-2">
                        <Sparkles className="h-5 w-5 text-primary" />
                        <span className="text-lg font-semibold tracking-tight">VeriHire</span>
                    </div>
                    <p className="text-sm text-muted-foreground text-center">
                        © {new Date().getFullYear()} VeriHire Platform. Built for the modern software engineer.
                    </p>
                    <div className="flex gap-6">
                        <Link href="https://github.com" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">GitHub</Link>
                        <Link href="/admin" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">Admin Portal</Link>
                    </div>
                </div>
            </footer>
        </div>
    );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
    return (
        <div className="group relative overflow-hidden rounded-2xl border border-border bg-card p-8 transition-all hover:shadow-md hover:border-primary/20">
            <div className="mb-5 inline-flex rounded-xl bg-muted p-3 transition-colors group-hover:bg-primary/10">
                {icon}
            </div>
            <h3 className="mb-3 text-xl font-bold tracking-tight">{title}</h3>
            <p className="text-muted-foreground leading-relaxed">{description}</p>
        </div>
    );
}

function StepCard({ number, title, description }: { number: string, title: string, description: string }) {
    return (
        <div className="relative flex flex-col items-center text-center">
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-2xl font-bold text-primary ring-8 ring-background">
                {number}
            </div>
            <h3 className="mb-3 text-xl font-bold tracking-tight">{title}</h3>
            <p className="text-muted-foreground leading-relaxed">{description}</p>
        </div>
    );
}