/**
 * DSA Practice Service
 *
 * Orchestrates the full DSA pseudo-code practice workflow:
 * - Problem CRUD (admin)
 * - Attempt lifecycle (start, submit, hint, view-solution, mark-understood)
 * - Conversation history
 * - Admin config management
 * - Code judge integration (Judge0 CE)
 */

import crypto from 'crypto';
import fetch from 'node-fetch';
import {
    DsaAdminConfig,
    DsaAttempt,
    DsaCodeSubmission,
    DsaCodeTestResult,
    DsaConversation,
    DsaProblem,
    mongoDBService,
} from './mongodb.service';
import { dsaAIService } from './dsaAI.service';

// Judge0 language IDs
const LANGUAGE_MAP: Record<string, number> = {
    c:          50,
    cpp:        54,
    java:       62,
    javascript: 63,
    python:     71,
};

const JUDGE0_URL  = process.env.JUDGE0_URL  ?? 'http://judge0-server:2358';
const JUDGE0_TOKEN = process.env.JUDGE0_AUTH_TOKEN ?? 'verihire-judge0-secret';



function todayString(): string {
    return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

export class DsaService {
    // ────────────────────────────────────────────
    // Admin Config
    // ────────────────────────────────────────────

    async getAdminConfig(): Promise<DsaAdminConfig> {
        return mongoDBService.getDsaAdminConfig();
    }

    async updateAdminConfig(
        adminId: string,
        data: Partial<Omit<DsaAdminConfig, 'updatedAt'>>
    ): Promise<DsaAdminConfig> {
        return mongoDBService.updateDsaAdminConfig(data, adminId);
    }

    // ────────────────────────────────────────────
    // Problem Management (admin)
    // ────────────────────────────────────────────

    async createProblem(
        adminId: string,
        data: Omit<DsaProblem, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
    ): Promise<DsaProblem> {
        const now = new Date();
        const problem: DsaProblem = {
            ...data,
            id: crypto.randomUUID(),
            createdBy: adminId,
            createdAt: now,
            updatedAt: now,
        };
        await mongoDBService.createDsaProblem(problem);
        return problem;
    }

    async updateProblem(
        id: string,
        data: Partial<Omit<DsaProblem, 'id' | 'createdBy' | 'createdAt'>>
    ): Promise<DsaProblem | null> {
        return mongoDBService.updateDsaProblem(id, data);
    }

    async deleteProblem(id: string): Promise<boolean> {
        return mongoDBService.deleteDsaProblem(id);
    }

    async listProblems(filters?: { difficulty?: string; category?: string }): Promise<DsaProblem[]> {
        return mongoDBService.listDsaProblems(filters);
    }

    /**
     * Return a problem for a user.
     * The `solution` and `solutionExplanation` fields are stripped unless the
     * user has an attempt whose trial has expired AND they have not been blocked.
     */
    async getProblemForUser(
        problemId: string,
        userId: string
    ): Promise<(Omit<DsaProblem, 'solution' | 'solutionExplanation'> & { solution?: string; solutionExplanation?: string }) | null> {
        const problem = await mongoDBService.getDsaProblemById(problemId);
        if (!problem) return null;

        // Check if solution should be revealed
        const attempt = await mongoDBService.getLatestAttemptForUser(userId, problemId);
        const solutionUnlocked =
            attempt !== null &&
            !attempt.isBlocked &&
            new Date() >= attempt.trialEndsAt;

        const { solution, solutionExplanation, ...safeFields } = problem;
        if (solutionUnlocked) {
            return { ...safeFields, solution, solutionExplanation };
        }
        return safeFields;
    }

    /**
     * Return a full list of problems enriched with the user's attempt status.
     */
    async listProblemsForUser(
        userId: string,
        filters?: { difficulty?: string; category?: string }
    ): Promise<
        Array<
            Omit<DsaProblem, 'solution' | 'solutionExplanation'> & {
                attemptStatus: 'not_started' | 'in_trial' | 'trial_expired' | 'solution_viewed' | 'blocked';
                daysRemaining: number | null;
                hintsUsedToday: number;
                maxHintsPerDay: number;
            }
        >
    > {
        const [problems, config] = await Promise.all([
            mongoDBService.listDsaProblems(filters),
            mongoDBService.getDsaAdminConfig(),
        ]);

        const userAttempts = await mongoDBService.getUserDsaAttempts(userId);
        const attemptByProblem = new Map<string, DsaAttempt>();
        for (const a of userAttempts) {
            const existing = attemptByProblem.get(a.problemId);
            // Keep the latest attempt per problem
            if (!existing || a.createdAt > existing.createdAt) {
                attemptByProblem.set(a.problemId, a);
            }
        }

        const now = new Date();
        return problems.map((p) => {
            const { solution: _s, solutionExplanation: _se, ...safeFields } = p;
            void _s;
            void _se;

            const attempt = attemptByProblem.get(p.id);
            if (!attempt) {
                return {
                    ...safeFields,
                    attemptStatus: 'not_started' as const,
                    daysRemaining: null,
                    hintsUsedToday: 0,
                    maxHintsPerDay: config.maxHintsPerDay,
                };
            }

            if (attempt.isBlocked) {
                return {
                    ...safeFields,
                    attemptStatus: 'blocked' as const,
                    daysRemaining: null,
                    hintsUsedToday: attempt.hintsUsedToday,
                    maxHintsPerDay: config.maxHintsPerDay,
                };
            }

            const trialExpired = now >= attempt.trialEndsAt;
            const msRemaining = attempt.trialEndsAt.getTime() - now.getTime();
            const daysRemaining = trialExpired
                ? 0
                : Math.max(1, Math.ceil(msRemaining / (1000 * 60 * 60 * 24)));

            let attemptStatus: 'in_trial' | 'trial_expired' | 'solution_viewed';
            if (attempt.solutionViewedAt) {
                attemptStatus = 'solution_viewed';
            } else if (trialExpired) {
                attemptStatus = 'trial_expired';
            } else {
                attemptStatus = 'in_trial';
            }

            // Reset daily hint count if needed
            const hintsUsedToday =
                attempt.lastHintDate === todayString() ? attempt.hintsUsedToday : 0;

            return {
                ...safeFields,
                attemptStatus,
                daysRemaining,
                hintsUsedToday,
                maxHintsPerDay: config.maxHintsPerDay,
            };
        });
    }

    // ────────────────────────────────────────────
    // Attempt Lifecycle
    // ────────────────────────────────────────────

    /**
     * Start a new attempt for a user on a problem.
     * If the user already has a non-blocked active attempt, return it.
     */
    async startAttempt(
        userId: string,
        problemId: string
    ): Promise<{ attempt: DsaAttempt; isNew: boolean }> {
        const existing = await mongoDBService.getActiveAttemptForUser(userId, problemId);
        if (existing) {
            return { attempt: existing, isNew: false };
        }

        const config = await mongoDBService.getDsaAdminConfig();
        const now = new Date();
        const trialEndsAt = new Date(now.getTime() + config.trialDays * 24 * 60 * 60 * 1000);

        const attempt: DsaAttempt = {
            id: crypto.randomUUID(),
            userId,
            problemId,
            status: 'in_trial',
            trialStartedAt: now,
            trialEndsAt,
            isBlocked: false,
            hintsUsedToday: 0,
            lastHintDate: todayString(),
            totalHintsUsed: 0,
            createdAt: now,
            updatedAt: now,
        };

        await mongoDBService.createDsaAttempt(attempt);

        // Create an empty conversation record
        const conversation: DsaConversation = {
            id: crypto.randomUUID(),
            attemptId: attempt.id,
            userId,
            problemId,
            submissions: [],
            createdAt: now,
            updatedAt: now,
        };
        await mongoDBService.createDsaConversation(conversation);

        return { attempt, isNew: true };
    }

    async getAttemptById(attemptId: string, userId: string): Promise<DsaAttempt | null> {
        const attempt = await mongoDBService.getDsaAttemptById(attemptId);
        if (!attempt || attempt.userId !== userId) return null;
        return attempt;
    }

    async getAttemptStatus(userId: string, problemId: string): Promise<{
        attempt: DsaAttempt | null;
        daysRemaining: number | null;
        trialExpired: boolean;
        hintsUsedToday: number;
        hintsRemainingToday: number;
    }> {
        const config = await mongoDBService.getDsaAdminConfig();
        const attempt = await mongoDBService.getLatestAttemptForUser(userId, problemId);

        if (!attempt) {
            return {
                attempt: null,
                daysRemaining: null,
                trialExpired: false,
                hintsUsedToday: 0,
                hintsRemainingToday: config.maxHintsPerDay,
            };
        }

        const now = new Date();
        const trialExpired = now >= attempt.trialEndsAt;
        const msRemaining = attempt.trialEndsAt.getTime() - now.getTime();
        const daysRemaining = trialExpired
            ? 0
            : Math.max(1, Math.ceil(msRemaining / (1000 * 60 * 60 * 24)));
        const hintsUsedToday =
            attempt.lastHintDate === todayString() ? attempt.hintsUsedToday : 0;

        return {
            attempt,
            daysRemaining,
            trialExpired,
            hintsUsedToday,
            hintsRemainingToday: Math.max(0, config.maxHintsPerDay - hintsUsedToday),
        };
    }

    /**
     * Submit pseudo-code for AI feedback.
     * Blocked attempts are rejected.
     */
    async submitPseudoCode(
        userId: string,
        attemptId: string,
        pseudoCode: string
    ): Promise<{ feedback: string; submission: import('./mongodb.service').DsaSubmission }> {
        const attempt = await mongoDBService.getDsaAttemptById(attemptId);
        if (!attempt || attempt.userId !== userId) {
            throw Object.assign(new Error('Attempt not found'), { statusCode: 404 });
        }
        if (attempt.isBlocked) {
            throw Object.assign(
                new Error('Re-attempt required — reset your attempt to try again.'),
                { statusCode: 403 }
            );
        }

        const [problem, config, conversation] = await Promise.all([
            mongoDBService.getDsaProblemById(attempt.problemId),
            mongoDBService.getDsaAdminConfig(),
            mongoDBService.getDsaConversationByAttemptId(attemptId),
        ]);

        if (!problem) {
            throw Object.assign(new Error('Problem not found'), { statusCode: 404 });
        }

        const previousSubmissions = conversation?.submissions ?? [];
        const feedback = await dsaAIService.evaluatePseudoCode(
            problem,
            pseudoCode,
            previousSubmissions,
            config.aiModel,
            config.systemPromptFeedback
        );

        const submission: import('./mongodb.service').DsaSubmission = {
            id: crypto.randomUUID(),
            submittedAt: new Date(),
            pseudoCode,
            aiFeedback: feedback,
            isHintRequest: false,
            aiModel: config.aiModel,
        };

        await mongoDBService.appendDsaSubmission(attemptId, submission);

        return { feedback, submission };
    }

    /**
     * Request a daily hint for an attempt.
     * Enforces the per-day hint cap from admin config.
     */
    async requestHint(
        userId: string,
        attemptId: string,
        latestPseudoCode: string
    ): Promise<{ hint: string; hintsRemainingToday: number }> {
        const attempt = await mongoDBService.getDsaAttemptById(attemptId);
        if (!attempt || attempt.userId !== userId) {
            throw Object.assign(new Error('Attempt not found'), { statusCode: 404 });
        }
        if (attempt.isBlocked) {
            throw Object.assign(
                new Error('Re-attempt required — reset your attempt to try again.'),
                { statusCode: 403 }
            );
        }

        const config = await mongoDBService.getDsaAdminConfig();
        const today = todayString();

        // Reset daily count if it's a new day
        const hintsUsedToday =
            attempt.lastHintDate === today ? attempt.hintsUsedToday : 0;

        if (hintsUsedToday >= config.maxHintsPerDay) {
            throw Object.assign(
                new Error(
                    `Daily hint limit reached (${config.maxHintsPerDay}/${config.maxHintsPerDay}). Try again tomorrow.`
                ),
                { statusCode: 429 }
            );
        }

        const [problem, conversation] = await Promise.all([
            mongoDBService.getDsaProblemById(attempt.problemId),
            mongoDBService.getDsaConversationByAttemptId(attemptId),
        ]);

        if (!problem) {
            throw Object.assign(new Error('Problem not found'), { statusCode: 404 });
        }

        const previousSubmissions = conversation?.submissions ?? [];
        const hint = await dsaAIService.generateHint(
            problem,
            latestPseudoCode,
            previousSubmissions,
            config.aiModel,
            config.systemPromptHint
        );

        const newHintsUsed = hintsUsedToday + 1;
        await mongoDBService.updateDsaAttempt(attemptId, {
            hintsUsedToday: newHintsUsed,
            lastHintDate: today,
            totalHintsUsed: attempt.totalHintsUsed + 1,
        });

        // Record hint in conversation
        const submission: import('./mongodb.service').DsaSubmission = {
            id: crypto.randomUUID(),
            submittedAt: new Date(),
            pseudoCode: latestPseudoCode,
            aiFeedback: hint,
            isHintRequest: true,
            aiModel: config.aiModel,
        };
        await mongoDBService.appendDsaSubmission(attemptId, submission);

        return {
            hint,
            hintsRemainingToday: Math.max(0, config.maxHintsPerDay - newHintsUsed),
        };
    }

    /**
     * View the solution — only allowed after the trial window has expired.
     * Marks the attempt as `solution_viewed`.
     */
    async viewSolution(
        userId: string,
        attemptId: string
    ): Promise<{ solution: string; solutionExplanation: string }> {
        const attempt = await mongoDBService.getDsaAttemptById(attemptId);
        if (!attempt || attempt.userId !== userId) {
            throw Object.assign(new Error('Attempt not found'), { statusCode: 404 });
        }
        if (attempt.isBlocked) {
            throw Object.assign(
                new Error('Re-attempt required — reset your attempt to try again.'),
                { statusCode: 403 }
            );
        }

        const now = new Date();
        if (now < attempt.trialEndsAt) {
            const msRemaining = attempt.trialEndsAt.getTime() - now.getTime();
            const hoursRemaining = Math.ceil(msRemaining / (1000 * 60 * 60));
            throw Object.assign(
                new Error(
                    `Trial period is still active. Solution unlocks in ~${hoursRemaining} hour(s).`
                ),
                { statusCode: 403 }
            );
        }

        const problem = await mongoDBService.getDsaProblemById(attempt.problemId);
        if (!problem) {
            throw Object.assign(new Error('Problem not found'), { statusCode: 404 });
        }

        if (!attempt.solutionViewedAt) {
            await mongoDBService.updateDsaAttempt(attemptId, {
                status: 'solution_viewed',
                solutionViewedAt: now,
            });
        }

        return {
            solution: problem.solution,
            solutionExplanation: problem.solutionExplanation,
        };
    }

    /**
     * Mark an attempt as understood — locks further viewing and forces re-attempt.
     */
    async markUnderstood(userId: string, attemptId: string): Promise<DsaAttempt> {
        const attempt = await mongoDBService.getDsaAttemptById(attemptId);
        if (!attempt || attempt.userId !== userId) {
            throw Object.assign(new Error('Attempt not found'), { statusCode: 404 });
        }
        if (!attempt.solutionViewedAt) {
            throw Object.assign(
                new Error('You must view the solution before marking it as understood.'),
                { statusCode: 400 }
            );
        }
        if (attempt.isBlocked) {
            return attempt; // idempotent
        }

        const updated = await mongoDBService.updateDsaAttempt(attemptId, {
            isBlocked: true,
            markedUnderstoodAt: new Date(),
        });
        return updated!;
    }

    async getConversationHistory(
        userId: string,
        attemptId: string
    ): Promise<DsaConversation | null> {
        const attempt = await mongoDBService.getDsaAttemptById(attemptId);
        if (!attempt || attempt.userId !== userId) return null;
        return mongoDBService.getDsaConversationByAttemptId(attemptId);
    }

    // ────────────────────────────────────────────
    // Admin queries
    // ────────────────────────────────────────────

    async listAllAttempts(
        page: number,
        limit: number,
        filters?: { userId?: string; problemId?: string; status?: string }
    ): Promise<{ attempts: DsaAttempt[]; total: number }> {
        return mongoDBService.listAllDsaAttemptsPaginated(page, limit, filters);
    }

    async getConversationForAdmin(attemptId: string): Promise<DsaConversation | null> {
        return mongoDBService.getDsaConversationByAttemptId(attemptId);
    }

    // ────────────────────────────────────────────
    // Code Judge (Judge0 CE)
    // ────────────────────────────────────────────

    /**
     * Submit real code against test cases via Judge0.
     * runOnly=true → visible test cases only (Run button)
     * runOnly=false → all test cases (Submit button, stores to DB)
     */
    async submitCode(
        userId: string,
        attemptId: string,
        language: string,
        code: string,
        runOnly: boolean
    ): Promise<{ submission?: DsaCodeSubmission; testResults: DsaCodeTestResult[]; verdict: string; passedCount: number; totalCount: number }> {
        const attempt = await mongoDBService.getDsaAttemptById(attemptId);
        if (!attempt || attempt.userId !== userId) {
            throw Object.assign(new Error('Attempt not found'), { statusCode: 404 });
        }
        // Gate: coding only unlocks after trial expires
        if (new Date() < attempt.trialEndsAt) {
            throw Object.assign(
                new Error('Coding phase unlocks after your trial period ends.'),
                { statusCode: 403 }
            );
        }

        const langId = LANGUAGE_MAP[language.toLowerCase()];
        if (!langId) throw Object.assign(new Error(`Unsupported language: ${language}`), { statusCode: 400 });

        const problem = await mongoDBService.getDsaProblemById(attempt.problemId);
        if (!problem) throw Object.assign(new Error('Problem not found'), { statusCode: 404 });

        const testCases = runOnly
            ? (problem.testCases ?? []).filter(tc => !tc.isHidden)
            : (problem.testCases ?? []);

        if (testCases.length === 0) {
            return { testResults: [], verdict: 'no_test_cases', passedCount: 0, totalCount: 0 };
        }

        // Build Judge0 batch submissions
        const submissions = testCases.map(tc => ({
            language_id: langId,
            source_code: Buffer.from(code).toString('base64'),
            stdin: Buffer.from(tc.input).toString('base64'),
            expected_output: Buffer.from(tc.expectedOutput).toString('base64'),
            cpu_time_limit: 10,
            memory_limit: 256000,
        }));

        // POST batch to Judge0
        const batchRes = await fetch(`${JUDGE0_URL}/submissions/batch?base64_encoded=true`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Auth-Token': JUDGE0_TOKEN },
            body: JSON.stringify({ submissions }),
        });
        if (!batchRes.ok) throw new Error(`Judge0 batch error: ${batchRes.status}`);
        const tokens = (await batchRes.json() as { token: string }[]).map(t => t.token);

        // Poll for results (max 30 s)
        let results: any[] = [];
        for (let i = 0; i < 15; i++) {
            await new Promise(r => setTimeout(r, 2000));
            const pollRes = await fetch(
                `${JUDGE0_URL}/submissions/batch?tokens=${tokens.join(',')}&base64_encoded=true&fields=status,stdout,stderr,time,memory,compile_output`,
                { headers: { 'X-Auth-Token': JUDGE0_TOKEN } }
            );
            const pollData = await pollRes.json() as { submissions: any[] };
            results = pollData.submissions;
            const allDone = results.every((r: any) => r.status?.id >= 3);
            if (allDone) break;
        }

        const testResults: DsaCodeTestResult[] = testCases.map((tc, idx) => {
            const r = results[idx] ?? {};
            const stdout = r.stdout ? Buffer.from(r.stdout, 'base64').toString().trim() : '';
            const expected = tc.expectedOutput.trim();
            const passed = stdout === expected && r.status?.id === 3; // 3 = Accepted
            return {
                testCaseId: tc.id,
                input: tc.input,
                expectedOutput: tc.expectedOutput,
                actualOutput: stdout || (r.stderr ? Buffer.from(r.stderr, 'base64').toString().trim() : ''),
                passed,
                time: r.time ? Math.round(r.time * 1000) : undefined,
                memory: r.memory,
                isHidden: tc.isHidden,
            };
        });

        const passedCount = testResults.filter(t => t.passed).length;
        const totalCount  = testResults.length;

        // Determine verdict
        let verdict = passedCount === totalCount ? 'accepted' : 'wrong_answer';
        const hasRte = results.some((r: any) => r.status?.id === 6);
        const hasTle = results.some((r: any) => r.status?.id === 5);
        const hasCe  = results.some((r: any) => r.status?.id === 4);
        if (hasCe)       verdict = 'compile_error';
        else if (hasRte) verdict = 'runtime_error';
        else if (hasTle) verdict = 'time_limit';

        // Only persist on full Submit (not Run)
        let submission: DsaCodeSubmission | undefined;
        if (!runOnly) {
            submission = {
                id:          crypto.randomUUID(),
                attemptId,
                userId,
                problemId:   attempt.problemId,
                language,
                languageId:  langId,
                code,
                testResults,
                passedCount,
                totalCount,
                verdict,
                submittedAt: new Date(),
            };
            await mongoDBService.saveCodeSubmission(submission);
        }

        return { submission, testResults, verdict, passedCount, totalCount };
    }

    async getCodeSubmissions(userId: string, attemptId: string): Promise<DsaCodeSubmission[]> {
        const attempt = await mongoDBService.getDsaAttemptById(attemptId);
        if (!attempt || attempt.userId !== userId) {
            throw Object.assign(new Error('Attempt not found'), { statusCode: 404 });
        }
        return mongoDBService.getCodeSubmissions(attemptId);
    }
}

export const dsaService = new DsaService();

